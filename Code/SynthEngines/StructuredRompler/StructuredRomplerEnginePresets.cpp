#include "StructuredRomplerEngine.h"
#include "RomplerFactoryPatches.h"
#include "RomplerParamCodec.h"
#include "RomplerPresetSerializer.h"

namespace abd::rompler
{
namespace
{
template <typename TargetT>
void clearExternalSample(TargetT& target) noexcept
{
    target.externalSampleData = nullptr;
    target.externalSampleDataR = nullptr;
    target.externalSampleLength = 0;
    target.externalLoopStart = 0;
    target.externalLoopEnd = 0;
    target.externalSampleRate = 44100.0f;
    target.externalRootKey = 60;
}
} // namespace

void StructuredRomplerEngine::attachWavePool(RomplerWavePool* sharedWavePool) noexcept
{
    waveHandles_.attachPool(sharedWavePool);
    clearWaveHandleBindings();
}

void StructuredRomplerEngine::adoptWaveHandles(std::vector<WaveHandle> handles) noexcept
{
    waveHandles_.adopt(std::move(handles));
}

void StructuredRomplerEngine::releaseActiveWaves() noexcept
{
    waveHandles_.releaseAll();
    clearWaveHandleBindings();
    for (auto& pt : patch_.partials)
        clearExternalSample(pt);
    for (auto& slot : drumKit_.slots)
        clearExternalSample(slot);
}

void StructuredRomplerEngine::setPartialWaveHandle(int partialIndex, WaveHandle handle) noexcept
{
    if (partialIndex >= 0 && partialIndex < 4)
        partialWaveHandles_[static_cast<std::size_t>(partialIndex)] = handle;
}

WaveHandle StructuredRomplerEngine::getPartialWaveHandle(int partialIndex) const noexcept
{
    return (partialIndex >= 0 && partialIndex < 4)
               ? partialWaveHandles_[static_cast<std::size_t>(partialIndex)]
               : kInvalidWaveHandle;
}

void StructuredRomplerEngine::setDrumSlotWaveHandle(int midiNote, WaveHandle handle) noexcept
{
    if (midiNote >= 0 && midiNote < 128)
        drumSlotWaveHandles_[static_cast<std::size_t>(midiNote)] = handle;
}

WaveHandle StructuredRomplerEngine::getDrumSlotWaveHandle(int midiNote) const noexcept
{
    return (midiNote >= 0 && midiNote < 128)
               ? drumSlotWaveHandles_[static_cast<std::size_t>(midiNote)]
               : kInvalidWaveHandle;
}

void StructuredRomplerEngine::assignManagedPartialWaveHandle(int partialIndex, WaveHandle handle) noexcept
{
    if (partialIndex < 0 || partialIndex >= 4) return;
    const WaveHandle oldH = partialWaveHandles_[static_cast<std::size_t>(partialIndex)];
    partialWaveHandles_[static_cast<std::size_t>(partialIndex)] = handle;
    bool oldStillUsed = false;
    for (const WaveHandle h : partialWaveHandles_) if (h == oldH) oldStillUsed = true;
    for (const WaveHandle h : drumSlotWaveHandles_) if (h == oldH) oldStillUsed = true;
    waveHandles_.replaceHandle(oldH, handle, oldStillUsed);
}

void StructuredRomplerEngine::assignManagedDrumSlotWaveHandle(int midiNote, WaveHandle handle) noexcept
{
    if (midiNote < 0 || midiNote >= 128) return;
    const WaveHandle oldH = drumSlotWaveHandles_[static_cast<std::size_t>(midiNote)];
    drumSlotWaveHandles_[static_cast<std::size_t>(midiNote)] = handle;
    bool oldStillUsed = false;
    for (const WaveHandle h : partialWaveHandles_) if (h == oldH) oldStillUsed = true;
    for (const WaveHandle h : drumSlotWaveHandles_) if (h == oldH) oldStillUsed = true;
    waveHandles_.replaceHandle(oldH, handle, oldStillUsed);
}

void StructuredRomplerEngine::clearWaveHandleBindings() noexcept
{
    partialWaveHandles_.fill(kInvalidWaveHandle);
    drumSlotWaveHandles_.fill(kInvalidWaveHandle);
}

abd::engines::EngineDescriptor StructuredRomplerEngine::getDescriptor() const noexcept
{
    // JV-880 disables drum mode, NOT bank archives (supports .syx DT1 / ROM preset banks).
    return { getEngineTypeId(), getEngineDisplayName(), !jv880Mode_, true, 16 };
}

void StructuredRomplerEngine::configureAsJv880() noexcept
{ jv880Mode_ = true; u220Mode_ = false; d70Mode_ = false; isDrumKit_ = false; patch_.filterModel = FilterModel::RolandTvfZdf; (void)loadFactoryPreset(0); }

void StructuredRomplerEngine::configureAsU220() noexcept
{ u220Mode_ = true; jv880Mode_ = false; d70Mode_ = false; isDrumKit_ = false; patch_.filterModel = FilterModel::RolandTvfZdf; (void)loadFactoryPreset(0); }

void StructuredRomplerEngine::configureAsD70() noexcept
{ d70Mode_ = true; u220Mode_ = false; jv880Mode_ = false; isDrumKit_ = false; patch_.filterModel = FilterModel::RolandTvfZdf; (void)loadFactoryPreset(0); }

int StructuredRomplerEngine::getFactoryPresetCount() const noexcept
{
    if (d70Mode_) return RomplerFactoryPatches::kNumD70FactoryTones;
    if (u220Mode_) return RomplerFactoryPatches::kNumU220FactoryTones;
    if (jv880Mode_) return RomplerFactoryPatches::kNumJv880FactoryTones;
    return RomplerFactoryPatches::kNumFactoryTones + RomplerFactoryPatches::kNumFactoryKits;
}

const char* StructuredRomplerEngine::getFactoryPresetName(int index) const noexcept
{
    if (d70Mode_) return (index >= 0 && index < RomplerFactoryPatches::kNumD70FactoryTones) ? RomplerFactoryPatches::getD70ToneName(index) : "";
    if (u220Mode_)
        return (index >= 0 && index < RomplerFactoryPatches::kNumU220FactoryTones)
                   ? RomplerFactoryPatches::getU220ToneName(index) : "";
    if (jv880Mode_)
        return (index >= 0 && index < RomplerFactoryPatches::kNumJv880FactoryTones)
                   ? RomplerFactoryPatches::getJv880ToneName(index) : "";
    if (index >= 0 && index < RomplerFactoryPatches::kNumFactoryTones)
        return RomplerFactoryPatches::getToneName(index);
    if (index >= RomplerFactoryPatches::kNumFactoryTones &&
        index < RomplerFactoryPatches::kNumFactoryTones + RomplerFactoryPatches::kNumFactoryKits)
    {
        return RomplerFactoryPatches::getKitName(index - RomplerFactoryPatches::kNumFactoryTones);
    }
    return "";
}

int StructuredRomplerEngine::getFactoryPresetCategory(int index) const noexcept
{
    if (d70Mode_) return (index >= 0 && index < RomplerFactoryPatches::kNumD70FactoryTones) ? RomplerFactoryPatches::getD70ToneCategory(index) : 0;
    if (u220Mode_)
        return (index >= 0 && index < RomplerFactoryPatches::kNumU220FactoryTones)
                   ? RomplerFactoryPatches::getU220ToneCategory(index) : 0;
    if (jv880Mode_)
        return (index >= 0 && index < RomplerFactoryPatches::kNumJv880FactoryTones)
                   ? RomplerFactoryPatches::getJv880ToneCategory(index) : 0;
    // Hartmann Neuron 0..9 IDs matching kToneNames / kKitNames in RomplerFactoryPatches.cpp
    static constexpr int kToneCats[RomplerFactoryPatches::kNumFactoryTones] = {
        3, 0, 4, 0, 3, 2, 3, 9, 0, 3, 6, 8, 0, 3, 7, 8
    };
    if (index >= 0 && index < RomplerFactoryPatches::kNumFactoryTones)
        return kToneCats[index];
    if (index >= RomplerFactoryPatches::kNumFactoryTones && index < getFactoryPresetCount())
        return 8;
    return 0;
}

bool StructuredRomplerEngine::isFactoryPresetDrumMode(int index) const noexcept
{
    if (jv880Mode_ || u220Mode_ || d70Mode_) return false;
    return index >= RomplerFactoryPatches::kNumFactoryTones && index < getFactoryPresetCount();
}

bool StructuredRomplerEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= getFactoryPresetCount())
        return false;

    releaseActiveWaves();
    clearDrumMetadata();
    if (d70Mode_)
    { RomplerFactoryPatches::applyD70FactoryTone(*this, index); setCurrentPresetName(RomplerFactoryPatches::getD70ToneName(index)); return true; }
    if (u220Mode_)
    {
        RomplerFactoryPatches::applyU220FactoryTone(*this, index);
        setCurrentPresetName(RomplerFactoryPatches::getU220ToneName(index));
        return true;
    }
    if (jv880Mode_)
    {
        RomplerFactoryPatches::applyJv880FactoryTone(*this, index);
        setCurrentPresetName(RomplerFactoryPatches::getJv880ToneName(index));
        return true;
    }
    if (index < RomplerFactoryPatches::kNumFactoryTones)
    {
        RomplerFactoryPatches::applyFactoryTone(*this, index);
        setCurrentPresetName(RomplerFactoryPatches::getToneName(index));
    }
    else
    {
        const int kitIdx = index - RomplerFactoryPatches::kNumFactoryTones;
        RomplerFactoryPatches::applyFactoryDrumKit(*this, kitIdx);
        setCurrentPresetName(RomplerFactoryPatches::getKitName(kitIdx));
    }
    return true;
}

void StructuredRomplerEngine::setDrumKitDefaultSequenceJson(std::string json)
{
    if (json.empty() && !drumMeta_)
        return;
    if (!drumMeta_)
        drumMeta_ = std::make_unique<DrumMetadata>();
    drumMeta_->defaultSequenceJson = std::move(json);
}

const std::string& StructuredRomplerEngine::getDrumKitDefaultSequenceJson() const noexcept
{
    static const std::string kEmpty;
    return drumMeta_ ? drumMeta_->defaultSequenceJson : kEmpty;
}

void StructuredRomplerEngine::setDrumSlotName(int midiNote, std::string name)
{
    if (midiNote < 0 || midiNote >= 128 || (name.empty() && !drumMeta_))
        return;
    if (!drumMeta_)
        drumMeta_ = std::make_unique<DrumMetadata>();
    drumMeta_->slotNames[static_cast<std::size_t>(midiNote)] = std::move(name);
}

const std::string& StructuredRomplerEngine::getDrumSlotName(int midiNote) const noexcept
{
    static const std::string kEmpty;
    if (!drumMeta_ || midiNote < 0 || midiNote >= 128)
        return kEmpty;
    return drumMeta_->slotNames[static_cast<std::size_t>(midiNote)];
}

void StructuredRomplerEngine::clearDrumMetadata() noexcept
{
    if (!drumMeta_)
        return;
    drumMeta_->defaultSequenceJson.clear();
    for (auto& s : drumMeta_->slotNames)
        s.clear();
}

const char* StructuredRomplerEngine::getCurrentPresetName() const noexcept
{
    return currentPresetName_.data();
}

void StructuredRomplerEngine::setCurrentPresetName(const char* name) noexcept
{
    currentPresetName_.fill('\0');
    if (name == nullptr)
        return;
    for (std::size_t i = 0; i + 1 < currentPresetName_.size() && name[i] != '\0'; ++i)
        currentPresetName_[i] = name[i];
}

bool StructuredRomplerEngine::setParamByKey(std::string_view key, float value) noexcept
{
    return RomplerParamCodec::setParam(*this, key, value);
}

bool StructuredRomplerEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    return RomplerParamCodec::getParam(*this, key, outValue);
}

std::string StructuredRomplerEngine::serializeStateJson() const
{
    return RomplerPresetSerializer::serialize(*this);
}

bool StructuredRomplerEngine::deserializeStateJson(std::string_view jsonText)
{
    return RomplerPresetSerializer::deserialize(*this, jsonText);
}

} // namespace abd::rompler
