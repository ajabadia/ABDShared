#include "ClapPluginInstance.h"

#include <algorithm>
#include <cstring>

namespace abd::plugin
{
namespace
{
struct ProcessingGuard
{
    explicit ProcessingGuard(std::atomic<bool>& flag) noexcept : flag_(flag) { flag_.store(true, std::memory_order_release); }
    ~ProcessingGuard() { flag_.store(false, std::memory_order_release); }
    ProcessingGuard(const ProcessingGuard&) = delete;
    ProcessingGuard& operator=(const ProcessingGuard&) = delete;
private:
    std::atomic<bool>& flag_;
};

bool isSampleAccurateTrigger(uint16_t type) noexcept
{
    return type == CLAP_EVENT_NOTE_ON || type == CLAP_EVENT_NOTE_OFF
        || type == CLAP_EVENT_NOTE_CHOKE || type == CLAP_EVENT_MIDI
        || type == CLAP_EVENT_MIDI_SYSEX;
}

float clampParam(const ParamDescriptor& d, float v) noexcept
{
    const float lo = (std::min)(d.minValue, d.maxValue);
    const float hi = (std::max)(d.minValue, d.maxValue);
    return std::clamp(v, lo, hi);
}
} // namespace

void ClapPluginInstance::handleClapEvent(const clap_event_header_t* hdr) noexcept
{
    if (!hdr || !engine_ || hdr->space_id != CLAP_CORE_EVENT_SPACE_ID) return;

    switch (hdr->type)
    {
        case CLAP_EVENT_NOTE_ON:
        {
            const auto* ev = reinterpret_cast<const clap_event_note_t*>(hdr);
            engine_->noteOnChannel(ev->key, static_cast<float>(ev->velocity), static_cast<int>(ev->channel) + 1);
            break;
        }
        case CLAP_EVENT_NOTE_OFF:
        case CLAP_EVENT_NOTE_CHOKE:
        {
            const auto* ev = reinterpret_cast<const clap_event_note_t*>(hdr);
            engine_->noteOffChannel(ev->key, static_cast<int>(ev->channel) + 1);
            break;
        }
        case CLAP_EVENT_PARAM_VALUE:
        {
            const auto* ev = reinterpret_cast<const clap_event_param_value_t*>(hdr);
            const auto idx = findParamIndexById(ev->param_id);
            if (idx >= 0)
            {
                const auto uIdx = static_cast<std::uint32_t>(idx);
                const float val = static_cast<float>(ev->value);
                audioParamCache_[uIdx] = val;
                const float effective = (paramDescs_ && !engine_->supportsNativeParamModulation())
                    ? clampParam(paramDescs_[uIdx], val + audioParamMod_[uIdx])
                    : val;
                engine_->setParamByIndex(uIdx, effective);
                audioToGui_.push({ uIdx, val });
            }
            break;
        }
        case CLAP_EVENT_PARAM_MOD:
        {
            const auto* ev = reinterpret_cast<const clap_event_param_mod_t*>(hdr);
            const auto idx = findParamIndexById(ev->param_id);
            if (idx >= 0)
            {
                const auto uIdx = static_cast<std::uint32_t>(idx);
                const float modAmt = static_cast<float>(ev->amount);
                audioParamMod_[uIdx] = modAmt;
                engine_->setParamModulation(uIdx, modAmt);
                if (!engine_->supportsNativeParamModulation() && paramDescs_)
                    engine_->setParamByIndex(uIdx, clampParam(paramDescs_[uIdx], audioParamCache_[uIdx] + modAmt));
            }
            break;
        }
        case CLAP_EVENT_NOTE_EXPRESSION:
        {
            const auto* ev = reinterpret_cast<const clap_event_note_expression_t*>(hdr);
            engine_->handleNoteExpression(ev->note_id, ev->key, ev->channel, ev->expression_id, ev->value);
            break;
        }
        case CLAP_EVENT_MIDI:
        {
            const auto* ev = reinterpret_cast<const clap_event_midi_t*>(hdr);
            const std::uint8_t status = ev->data[0] & 0xF0u;
            if (status == 0x90u && ev->data[2] > 0)
                engine_->noteOnChannel(ev->data[1], static_cast<float>(ev->data[2]) / 127.0f, (ev->data[0] & 0x0Fu) + 1);
            else if (status == 0x80u || (status == 0x90u && ev->data[2] == 0))
                engine_->noteOffChannel(ev->data[1], (ev->data[0] & 0x0Fu) + 1);
            else if (status == 0xB0u && ev->data[1] == 64)
                engine_->setSustainPedal(ev->data[2] >= 64);
            else if (status == 0xB0u && (ev->data[1] == 120 || ev->data[1] == 123))
                engine_->allNotesOff();
            if (status == 0xB0u || status == 0xD0u || status == 0xE0u)
                audioToGui_.push({ 0xFFFFFFFFu, 0.0f, { ev->data[0], ev->data[1], ev->data[2] }, 3 });
            engine_->handleRawMidi(ev->data, 3);
            break;
        }
        case CLAP_EVENT_MIDI_SYSEX:
        {
            const auto* ev = reinterpret_cast<const clap_event_midi_sysex_t*>(hdr);
            if (ev->buffer && ev->size > 0) engine_->handleRawMidi(ev->buffer, ev->size);
            break;
        }
        default:
            break;
    }
}

void ClapPluginInstance::drainGuiToAudioQueue(const clap_output_events_t* outEvents) noexcept
{
    GuiToAudioEvent ev;
    while (guiToAudio_.pop(ev))
    {
        switch (ev.type)
        {
            case GuiToAudioEvent::Type::ParamValue:
                if (ev.index < paramCount_ && engine_)
                {
                    audioParamCache_[ev.index] = ev.value;
                    const float eff = (paramDescs_ && !engine_->supportsNativeParamModulation())
                        ? clampParam(paramDescs_[ev.index], ev.value + audioParamMod_[ev.index])
                        : ev.value;
                    engine_->setParamByIndex(ev.index, eff);
                    if (outEvents && outEvents->try_push)
                    {
                        clap_event_param_value_t cev {};
                        cev.header.size = sizeof(cev);
                        cev.header.space_id = CLAP_CORE_EVENT_SPACE_ID;
                        cev.header.type = CLAP_EVENT_PARAM_VALUE;
                        cev.param_id = paramDescs_[ev.index].id;
                        cev.value = static_cast<double>(ev.value);
                        outEvents->try_push(outEvents, &cev.header);
                    }
                }
                break;
            case GuiToAudioEvent::Type::GestureBegin:
            case GuiToAudioEvent::Type::GestureEnd:
                if (ev.index < paramCount_ && outEvents && outEvents->try_push)
                {
                    clap_event_param_gesture_t gev {};
                    gev.header.size = sizeof(gev);
                    gev.header.space_id = CLAP_CORE_EVENT_SPACE_ID;
                    gev.header.type = static_cast<uint16_t>(
                        ev.type == GuiToAudioEvent::Type::GestureBegin ? CLAP_EVENT_PARAM_GESTURE_BEGIN : CLAP_EVENT_PARAM_GESTURE_END);
                    gev.param_id = paramDescs_[ev.index].id;
                    outEvents->try_push(outEvents, &gev.header);
                }
                break;
            case GuiToAudioEvent::Type::NoteOn: if (engine_) engine_->noteOn(ev.note, ev.value); break;
            case GuiToAudioEvent::Type::NoteOff: if (engine_) engine_->noteOff(ev.note); break;
            case GuiToAudioEvent::Type::Panic: if (engine_) engine_->allNotesOff(); break;
            case GuiToAudioEvent::Type::RawMidi:
                if (engine_ && ev.midiSize > 0) engine_->handleRawMidi(ev.midiBytes, ev.midiSize);
                break;
        }
    }
}

void ClapPluginInstance::drainGuiSysexQueue() noexcept
{
    SysexPacket pkt;
    while (guiSysexQueue_.pop(pkt))
    {
        if (engine_ && pkt.size > 0u)
            engine_->handleRawMidi(pkt.bytes.data(), pkt.size);
    }
}

void ClapPluginInstance::enqueueRawMidi(const std::uint8_t* data, std::size_t size) noexcept
{
    if (!data || size == 0) return;
    if (size <= 16u)
    {
        GuiToAudioEvent ev;
        ev.type = GuiToAudioEvent::Type::RawMidi;
        ev.midiSize = static_cast<std::uint8_t>(size);
        std::memcpy(ev.midiBytes, data, size);
        guiToAudio_.push(ev);
        return;
    }
    if (size <= 1024u)
    {
        SysexPacket pkt;
        pkt.size = static_cast<std::uint16_t>(size);
        std::memcpy(pkt.bytes.data(), data, size);
        (void)guiSysexQueue_.push(pkt);
        return;
    }
    if (engine_ && !isProcessing_.load(std::memory_order_acquire))
        engine_->handleRawMidi(data, size);
}

clap_process_status ClapPluginInstance::process(const clap_process_t* proc) noexcept
{
    if (!proc || !engine_) return CLAP_PROCESS_ERROR;
    const ProcessingGuard processingGuard(isProcessing_);

    if (proc->transport)
    {
        abd::engines::EngineTransportContext ctx;
        if (proc->transport->flags & CLAP_TRANSPORT_HAS_TEMPO) ctx.bpm = proc->transport->tempo;
        engine_->setTransportContext(ctx);
    }

    drainGuiToAudioQueue(proc->out_events);
    drainGuiSysexQueue();

    const uint32_t numEvents = (proc->in_events && proc->in_events->size && proc->in_events->get)
        ? proc->in_events->size(proc->in_events) : 0u;
    const int nFrames = static_cast<int>(proc->frames_count);
    float* outL = (proc->audio_outputs_count > 0 && proc->audio_outputs && proc->audio_outputs[0].data32 && proc->audio_outputs[0].channel_count >= 1)
        ? proc->audio_outputs[0].data32[0] : nullptr;
    float* outR = (outL && proc->audio_outputs[0].channel_count >= 2) ? proc->audio_outputs[0].data32[1] : outL;

    if (nFrames <= 0 || !outL || static_cast<std::size_t>(nFrames) > scratchL_.size())
    {
        for (uint32_t i = 0; i < numEvents; ++i) handleClapEvent(proc->in_events->get(proc->in_events, i));
        if (outL && nFrames > 0) std::fill_n(outL, nFrames, 0.0f);
        if (outR && outR != outL && nFrames > 0) std::fill_n(outR, nFrames, 0.0f);
        return CLAP_PROCESS_CONTINUE;
    }

    uint32_t evIdx = 0u;
    int currentFrame = 0;
    bool anyActive = false;

    while (currentFrame < nFrames)
    {
        while (evIdx < numEvents)
        {
            const auto* hdr = proc->in_events->get(proc->in_events, evIdx);
            const int evTime = hdr ? std::clamp(static_cast<int>(hdr->time), 0, nFrames) : nFrames;
            if (evTime > currentFrame) break;
            handleClapEvent(hdr);
            ++evIdx;
        }

        int nextFrame = nFrames;
        if (evIdx < numEvents)
        {
            const auto* nextHdr = proc->in_events->get(proc->in_events, evIdx);
            if (nextHdr)
            {
                const int rawTime = std::clamp(static_cast<int>(nextHdr->time), currentFrame + 1, nFrames);
                nextFrame = isSampleAccurateTrigger(nextHdr->type)
                    ? rawTime
                    : (std::min)(nFrames, (std::max)(rawTime, currentFrame + 8));
            }
        }

        const int subFrames = nextFrame - currentFrame;
        float* subL = outL + currentFrame;
        float* subR = (outR && outR != outL) ? (outR + currentFrame) : (scratchR_.data() + currentFrame);
        if (engine_->renderBlock(subL, subR, subFrames))
        {
            anyActive = true;
        }
        else
        {
            std::fill_n(subL, subFrames, 0.0f);
            if (outR && outR != outL) std::fill_n(subR, subFrames, 0.0f);
        }
        currentFrame = nextFrame;
    }

    while (evIdx < numEvents)
    {
        handleClapEvent(proc->in_events->get(proc->in_events, evIdx));
        ++evIdx;
    }
    return anyActive ? CLAP_PROCESS_CONTINUE : CLAP_PROCESS_SLEEP;
}

} // namespace abd::plugin
