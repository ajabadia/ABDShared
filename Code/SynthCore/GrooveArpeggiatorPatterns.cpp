#include "GrooveArpeggiator.h"
#include "VirusArpPatterns.h"

namespace abd::synth
{

void GrooveArpeggiator::setPatternLength(int steps1to32) noexcept
{
    patternLength_ = std::clamp(steps1to32, 1, kMaxPatternSteps);
}

void GrooveArpeggiator::setStep(int stepIdx, const GrooveBeatStep& step) noexcept
{
    if (stepIdx >= 0 && stepIdx < kMaxPatternSteps)
        steps_[stepIdx] = step;
}

GrooveBeatStep GrooveArpeggiator::getStep(int stepIdx) const noexcept
{
    return (stepIdx >= 0 && stepIdx < kMaxPatternSteps) ? steps_[stepIdx] : GrooveBeatStep {};
}

void GrooveArpeggiator::setStepActive(int stepIdx, bool active) noexcept
{
    if (stepIdx >= 0 && stepIdx < kMaxPatternSteps)
        steps_[stepIdx].active = active;
}

bool GrooveArpeggiator::isStepActive(int stepIdx) const noexcept
{
    return (stepIdx >= 0 && stepIdx < kMaxPatternSteps) ? steps_[stepIdx].active : true;
}

void GrooveArpeggiator::resetPatternSteps() noexcept
{
    for (int i = 0; i < kMaxPatternSteps; ++i)
        steps_[i] = GrooveBeatStep {};
}

void GrooveArpeggiator::loadFactoryBeatPattern(int presetIdx0to7) noexcept
{
    resetPatternSteps();
    const int p = std::clamp(presetIdx0to7, 0, 7);
    if (p == 0)
    {
        patternLength_ = 8;
        return;
    }

    patternLength_ = 16;
    static constexpr std::uint16_t kMasks[7] = {
        0xFFFFu, // 1: straight 16ths with downbeat accents
        0x7777u, // 2: offbeat skip (every 4th rest)
        0x5555u, // 3: 8th pulse
        0xEEEEu, // 4: push-skip house
        0x9249u, // 5: 3-over-16 euclidean acid
        0xB6B6u, // 6: breakbeat syncopated
        0xD5D5u  // 7: techno rolling gallop
    };

    const std::uint16_t mask = kMasks[p - 1];
    for (int i = 0; i < 16; ++i)
    {
        steps_[i].active = ((mask >> i) & 1u) != 0;
        steps_[i].velocityScale = (i % 4 == 0) ? 1.2f : ((i % 2 == 0) ? 0.95f : 0.78f);
        steps_[i].tie = (p == 4 && (i % 4 == 1));
    }
}

void GrooveArpeggiator::loadVirusPattern(int patternIdx0to63) noexcept
{
    resetPatternSteps();
    const VirusArpPatternView pat = VirusArpPatterns::getPattern(patternIdx0to63);
    if (pat.steps == nullptr || pat.stepCount <= 0)
    {
        patternLength_ = 8;
        return;
    }

    int cursor = 0;
    for (int s = 0; s < pat.stepCount && cursor < kMaxPatternSteps; ++s)
    {
        const VirusArpStep& vs = pat.steps[s];
        const int dur = std::max(1, static_cast<int>(vs.duration16ths));
        const float velScale = std::clamp(static_cast<float>(vs.velocity) / 100.0f, 0.2f, 1.5f);
        const float firstGate = std::clamp(static_cast<float>(vs.gateQ4) / 16.0f, 0.1f, 1.0f);

        steps_[cursor].active = true;
        steps_[cursor].tie = false;
        steps_[cursor].velocityScale = velScale;
        steps_[cursor].gateScale = firstGate;
        steps_[cursor].transposeSt = 0;
        ++cursor;

        for (int k = 1; k < dur && cursor < kMaxPatternSteps; ++k)
        {
            const int remQ4 = static_cast<int>(vs.gateQ4) - k * 16;
            const bool held = remQ4 > 0;
            steps_[cursor].active = held;
            steps_[cursor].tie = held;
            steps_[cursor].velocityScale = velScale;
            steps_[cursor].gateScale = held ? std::clamp(static_cast<float>(remQ4) / 16.0f, 0.1f, 1.0f) : 1.0f;
            steps_[cursor].transposeSt = 0;
            ++cursor;
        }
    }

    patternLength_ = std::clamp(cursor, 1, kMaxPatternSteps);
    stepMaskEnabled_ = true;
}

int GrooveArpeggiator::selectStepNotes(int* outNotes, int maxNotes) noexcept
{
    if (poolCount_ <= 0 || maxNotes <= 0)
        return 0;

    if (motif_ == GrooveArpMotif::ChordTrigger
        || motif_ == GrooveArpMotif::StrumUp
        || motif_ == GrooveArpMotif::StrumDown)
    {
        const int count = std::min(poolCount_, maxNotes);
        for (int i = 0; i < count; ++i)
        {
            const int idx = (motif_ == GrooveArpMotif::StrumDown) ? (poolCount_ - 1 - i) : i;
            outNotes[i] = pool_[idx].note;
        }
        return count;
    }

    if (poolCount_ == 1)
    {
        outNotes[0] = pool_[0].note;
        return 1;
    }

    poolCursor_ = std::clamp(poolCursor_, 0, poolCount_ - 1);
    const int step = motifStep_++;
    int chosen = pool_[0].note;

    switch (motif_)
    {
        case GrooveArpMotif::Up:
        case GrooveArpMotif::Down:
            chosen = pool_[poolCursor_ % poolCount_].note;
            poolCursor_ = (poolCursor_ + 1) % poolCount_;
            break;

        case GrooveArpMotif::Alt1Inclusive:
        case GrooveArpMotif::Alt2Exclusive:
        {
            chosen = pool_[poolCursor_ % poolCount_].note;
            if (pingPongForward_)
            {
                ++poolCursor_;
                if (poolCursor_ >= poolCount_)
                {
                    poolCursor_ = (motif_ == GrooveArpMotif::Alt1Inclusive)
                        ? (poolCount_ - 1)
                        : std::max(0, poolCount_ - 2);
                    pingPongForward_ = false;
                }
            }
            else if (poolCursor_ <= 0)
            {
                poolCursor_ = (motif_ == GrooveArpMotif::Alt1Inclusive) ? 0 : std::min(1, poolCount_ - 1);
                pingPongForward_ = true;
            }
            else
            {
                --poolCursor_;
            }
            break;
        }

        case GrooveArpMotif::Random:
            chosen = pool_[rng_.nextInt(poolCount_)].note;
            break;

        case GrooveArpMotif::AsPlayed:
        {
            if (playCount_ > 0)
            {
                int playPool[kMaxPool];
                int nPlay = 0;
                for (int oct = 0; oct < octaveRange_; ++oct)
                {
                    for (int i = 0; i < playCount_ && nPlay < kMaxPool; ++i)
                    {
                        const int n = playOrder_[i].note + oct * 12;
                        if (n <= 127)
                            playPool[nPlay++] = n;
                    }
                }
                chosen = (nPlay > 0) ? playPool[step % nPlay] : pool_[step % poolCount_].note;
            }
            else
            {
                chosen = pool_[step % poolCount_].note;
            }
            break;
        }

        case GrooveArpMotif::UpDownInv:
        {
            const int period = std::max(1, 2 * poolCount_ - 2);
            const int p = step % period;
            chosen = pool_[p < poolCount_ ? p : period - p].note;
            break;
        }

        case GrooveArpMotif::BassPlusChord:
            if ((step % 2) == 0)
            {
                chosen = pool_[0].note;
            }
            else
            {
                const int count = std::min(poolCount_ - 1, maxNotes);
                for (int i = 0; i < count; ++i)
                    outNotes[i] = pool_[i + 1].note;
                return count;
            }
            break;

        case GrooveArpMotif::OctaveJump:
        {
            const int base = pool_[(step / 2) % poolCount_].note;
            chosen = (step % 2 == 0) ? base : std::min(127, base + 12);
            break;
        }

        case GrooveArpMotif::UpInv:
        {
            const int period = std::max(1, 2 * poolCount_ - 2);
            const int idx = ((step / period) % 2) % poolCount_;
            chosen = pool_[idx].note;
            break;
        }

        case GrooveArpMotif::DownInv:
        {
            const int period = std::max(1, 2 * poolCount_ - 2);
            const int p = step % period;
            const int base = (p < poolCount_) ? (poolCount_ - 1 - p) : (p - poolCount_ + 1);
            chosen = pool_[base % poolCount_].note;
            break;
        }

        case GrooveArpMotif::UpAlt:
        {
            const int idx = ((step % 2) == 0)
                ? ((step / 2) % poolCount_)
                : (poolCount_ - 1 - ((step / 2) % poolCount_));
            chosen = pool_[idx].note;
            break;
        }

        case GrooveArpMotif::DownAlt:
        {
            const int idx = ((step % 2) == 0)
                ? (poolCount_ - 1 - ((step / 2) % poolCount_))
                : ((step / 2) % poolCount_);
            chosen = pool_[idx].note;
            break;
        }

        default:
            chosen = pool_[0].note;
            break;
    }

    outNotes[0] = chosen;
    return 1;
}

} // namespace abd::synth
