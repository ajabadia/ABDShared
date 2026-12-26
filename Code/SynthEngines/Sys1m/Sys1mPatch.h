#pragma once
// Sys1mPatch.h — Pure physical-domain 71-parameter patch state for ABDRSYS1M.
// Pure C++20 header-only (0% JUCE, 0 heap, RT-safe).

#include <cstdint>

namespace abd::sys1m::dsp
{

struct Sys1mPatch
{
    enum class JackSource : std::uint8_t
    {
        Normalled    = 0,
        Osc1Out      = 1,
        Osc2Out      = 2,
        MixOut       = 3,
        LfoOut       = 4,
        PitchEnvOut  = 5,
        FilterEnvOut = 6,
        AmpEnvOut    = 7,
        MainOut      = 8
    };

    // Oscillator 1
    int osc1Wave{0};
    bool osc1Variant{false};
    int osc1Range{3};
    float osc1ColorPct{0.0f};       // 0..100 %
    float osc1CrossModPct{0.0f};    // 0..100 %
    int osc1ColorMod{0};            // 0..5

    // Oscillator 2
    int osc2Wave{0};
    bool osc2Variant{false};
    int osc2Range{3};
    float osc2ColorPct{0.0f};       // 0..100 %
    float osc2FineCents{0.0f};      // -100..+100 cents
    int osc2ColorMod{0};            // 0..5
    bool osc2Ring{false};
    bool osc2Sync{false};
    int osc2CoarseSt{0};            // -24..+24 st

    // Mixer
    float mixOsc1Pct{66.1f};        // 0..100 %
    float mixOsc2Pct{0.0f};         // 0..100 %
    float mixSubPct{0.0f};          // 0..100 %
    float mixNoisePct{0.0f};        // 0..100 %
    bool subOneOct{false};
    bool noiseWhite{true};

    // Filter
    float lpfCutoffHz{21000.0f};    // 21.4375..21000 Hz
    float lpfResPct{0.0f};          // 0..100 %
    float hpfCutoffHz{10.0f};       // 10..8600 Hz
    bool lpf12dB{false};
    float filterEnvDepthPct{0.0f};  // -100..+100 %
    float filterKeyFollowPct{0.0f}; // -100..+100 %

    // Envelopes (seconds / %)
    float filterAttackSec{0.0005f};
    float filterDecaySec{0.76f};
    float filterSustainPct{100.0f};
    float filterReleaseSec{0.20f};
    float pitchEnvDepthSt{0.0f};    // -24..+24 st
    float pitchEnvAttackSec{0.0005f};
    float pitchEnvDecaySec{0.76f};
    float ampAttackSec{0.0005f};
    float ampDecaySec{0.76f};
    float ampSustainPct{100.0f};
    float ampReleaseSec{0.20f};

    // LFO
    int lfoWave{0};
    float lfoRateHz{2.0859375f};    // 0.0498046875..196.0 Hz
    float lfoFadeSec{0.0f};         // 0..3.52 s
    float lfoPitchDepthPct{0.0f};   // -100..+100 %
    float lfoFilterDepthPct{0.0f};  // -100..+100 %
    float lfoAmpDepthPct{0.0f};     // -100..+100 %
    bool lfoKeyTrig{false};

    // Amp & Effects
    float ampTonePct{0.0f};         // -100..+100 %
    float ampCrusherPct{0.0f};      // 0..100 %
    float delayLevelPct{0.0f};      // 0..100 %
    float delayTimeMs{214.0f};      // 15..800 ms
    float reverbLevelPct{0.0f};     // 0..100 %
    float patchLevelDb{0.0f};       // -19.8..+4.8 dB
    int delayType{2};               // 0..2
    float delayLpfHz{2200.0f};      // 400..3000 Hz
    int reverbType{2};              // 0..4
    float reverbPreDelayMs{12.0f};  // 0..100 ms

    // Performance & Live Expression
    float masterVolumePct{78.7f};   // 0..100 %
    float panpotPct{0.0f};          // -100..+100 %
    float portamentoSec{0.0f};      // 0..1.15 s
    bool legato{false};
    bool tempoSync{false};
    int voiceMode{0};               // 0=Poly, 1=Mono, 2=Unison
    int bendRangeSt{2};             // 0..24 st
    int modAssign{0};               // 0..6
    int transposeSemitones{0};      // -24..+24 st
    float tempoBpm{120.0f};
    float modWheel{0.0f};           // 0..1 (CC1)
    float expression{1.0f};         // 0..1 (CC11)

    // Semi-modular 3.5mm patchbay (active in Mono mode voiceMode == 1)
    JackSource osc1SyncIn{JackSource::Normalled};
    JackSource ringIn{JackSource::Normalled};
    JackSource extIn{JackSource::Normalled};
    JackSource filterLfoIn{JackSource::Normalled};
    JackSource filterEnvIn{JackSource::Normalled};
    JackSource ampEnvIn{JackSource::Normalled};
    JackSource lfoSyncIn{JackSource::Normalled};

    [[nodiscard]] static Sys1mPatch initSaw() noexcept { return Sys1mPatch{}; }
};

} // namespace abd::sys1m::dsp
