#pragma once
// Sys1mFactoryPresets.h — 24 original clean-room factory presets in pure physical units (0% JUCE, 0 heap).

#include "Sys1mPatch.h"

#include <array>

namespace abd::sys1m::dsp
{

struct Sys1mFactoryPreset
{
    const char* name;
    int categoryId;
    Sys1mPatch patch;
};

[[nodiscard]] inline const std::array<Sys1mFactoryPreset, 24>& getSys1mFactoryPresets() noexcept
{
    static const std::array<Sys1mFactoryPreset, 24> kPresets = []() {
        std::array<Sys1mFactoryPreset, 24> list {};
        auto mk = [&](std::size_t idx, const char* name, int cat, auto fn) {
            Sys1mPatch p = Sys1mPatch::initSaw();
            fn(p);
            list[idx] = { name, cat, p };
        };

        mk(0, "Init ACB Saw", 0, [](Sys1mPatch& p) { p.lpfCutoffHz = 21000.0f; });
        mk(1, "SuperSaw Anthem", 1, [](Sys1mPatch& p) {
            p.osc1Wave = 3; p.osc1ColorPct = 72.0f; p.osc2Wave = 3; p.osc2ColorPct = 65.0f;
            p.osc2FineCents = 14.0f; p.mixOsc1Pct = 85.0f; p.mixOsc2Pct = 80.0f;
            p.lpfCutoffHz = 7400.0f; p.lpfResPct = 22.0f; p.filterEnvDepthPct = 35.0f;
            p.filterDecaySec = 0.55f; p.filterSustainPct = 45.0f; p.ampReleaseSec = 0.42f;
            p.delayLevelPct = 28.0f; p.reverbLevelPct = 35.0f;
        });
        mk(2, "SH Sub Bass", 2, [](Sys1mPatch& p) {
            p.voiceMode = 1; p.osc1Wave = 1; p.osc1ColorPct = 25.0f; p.osc1Range = 2;
            p.mixOsc1Pct = 82.0f; p.mixSubPct = 85.0f; p.subOneOct = true;
            p.lpfCutoffHz = 330.0f; p.lpfResPct = 35.0f; p.filterEnvDepthPct = 55.0f;
            p.filterDecaySec = 0.25f; p.filterSustainPct = 15.0f; p.ampReleaseSec = 0.14f;
        });
        mk(3, "Dual Chorus Pad", 3, [](Sys1mPatch& p) {
            p.osc1Wave = 3; p.osc1ColorPct = 55.0f; p.osc2Wave = 2; p.osc2FineCents = -11.0f;
            p.mixOsc1Pct = 72.0f; p.mixOsc2Pct = 70.0f; p.lpfCutoffHz = 1320.0f; p.lpf12dB = true;
            p.filterAttackSec = 0.55f; p.filterDecaySec = 0.85f; p.filterSustainPct = 55.0f;
            p.ampAttackSec = 0.48f; p.ampReleaseSec = 0.95f; p.lfoWave = 0; p.lfoRateHz = 0.42f;
            p.lfoPitchDepthPct = 8.0f; p.reverbLevelPct = 52.0f; p.reverbType = 3;
        });
        mk(4, "Acid 303 Squelch", 2, [](Sys1mPatch& p) {
            p.voiceMode = 1; p.legato = true; p.portamentoSec = 0.12f; p.osc1Range = 2;
            p.lpfCutoffHz = 190.0f; p.lpfResPct = 82.0f; p.filterEnvDepthPct = 78.0f;
            p.filterDecaySec = 0.24f; p.filterSustainPct = 0.0f; p.ampCrusherPct = 18.0f;
            p.ampTonePct = 25.0f;
        });
        mk(5, "Hard Sync Screamer", 1, [](Sys1mPatch& p) {
            p.osc1Wave = 0; p.osc2Wave = 0; p.osc2Range = 4; p.osc2Sync = true;
            p.osc2CoarseSt = 7; p.mixOsc1Pct = 35.0f; p.mixOsc2Pct = 88.0f;
            p.pitchEnvDepthSt = 12.0f; p.pitchEnvDecaySec = 0.35f;
            p.lpfCutoffHz = 5274.0f; p.lpfResPct = 30.0f; p.delayLevelPct = 25.0f;
        });
        mk(6, "Cross-Mod Lead", 1, [](Sys1mPatch& p) {
            p.osc1CrossModPct = 48.0f; p.osc2Range = 4; p.osc2FineCents = 5.0f;
            p.mixOsc1Pct = 85.0f; p.mixOsc2Pct = 35.0f; p.lpfCutoffHz = 3600.0f;
            p.filterEnvDepthPct = 42.0f; p.filterDecaySec = 0.32f; p.ampReleaseSec = 0.28f;
            p.delayLevelPct = 30.0f; p.reverbLevelPct = 24.0f;
        });
        mk(7, "Ring Mod Bell", 4, [](Sys1mPatch& p) {
            p.osc1Wave = 2; p.osc2Wave = 2; p.osc2Range = 4; p.osc2CoarseSt = 7;
            p.osc2Ring = true; p.mixOsc1Pct = 20.0f; p.mixOsc2Pct = 90.0f;
            p.lpfCutoffHz = 5900.0f; p.ampDecaySec = 0.65f; p.ampSustainPct = 0.0f;
            p.ampReleaseSec = 0.60f; p.reverbLevelPct = 48.0f; p.reverbType = 4;
        });
        mk(8, "Logic Op Pluck", 4, [](Sys1mPatch& p) {
            p.osc1Variant = true; p.osc1Wave = 1; p.osc1ColorPct = 62.0f;
            p.osc1ColorMod = 3; p.mixOsc1Pct = 88.0f; p.lpfCutoffHz = 1860.0f;
            p.filterEnvDepthPct = 52.0f; p.filterDecaySec = 0.22f; p.filterSustainPct = 8.0f;
            p.ampDecaySec = 0.32f; p.ampSustainPct = 0.0f; p.ampReleaseSec = 0.25f;
            p.delayLevelPct = 36.0f;
        });
        mk(9, "Vowel Formant Choir", 3, [](Sys1mPatch& p) {
            p.osc1Variant = true; p.osc1Wave = 4; p.osc1ColorPct = 35.0f; p.osc1ColorMod = 1;
            p.lfoWave = 1; p.lfoRateHz = 0.52f; p.mixOsc1Pct = 82.0f;
            p.lpfCutoffHz = 2350.0f; p.lpf12dB = true; p.ampAttackSec = 0.38f;
            p.ampReleaseSec = 0.72f; p.reverbLevelPct = 50.0f;
        });
        mk(10, "FM Keys", 4, [](Sys1mPatch& p) {
            p.osc1Variant = true; p.osc1Wave = 2; p.osc1ColorPct = 58.0f; p.osc1ColorMod = 4;
            p.mixOsc1Pct = 85.0f; p.lpfCutoffHz = 4690.0f; p.ampDecaySec = 0.55f;
            p.ampSustainPct = 18.0f; p.ampReleaseSec = 0.34f; p.reverbLevelPct = 32.0f;
        });
        mk(11, "ACB Cowbell", 5, [](Sys1mPatch& p) {
            p.osc1Variant = true; p.osc1Wave = 5; p.osc1ColorPct = 45.0f;
            p.mixOsc1Pct = 90.0f; p.hpfCutoffHz = 120.0f; p.lpfCutoffHz = 4180.0f;
            p.ampDecaySec = 0.20f; p.ampSustainPct = 0.0f; p.ampReleaseSec = 0.18f;
        });
        mk(12, "Noise Saw Hoover", 1, [](Sys1mPatch& p) {
            p.voiceMode = 2; p.osc1Variant = true; p.osc1Wave = 0; p.osc1ColorPct = 65.0f;
            p.osc2Wave = 3; p.osc2Range = 2; p.mixOsc1Pct = 78.0f; p.mixOsc2Pct = 68.0f;
            p.pitchEnvDepthSt = -5.0f; p.pitchEnvAttackSec = 0.22f; p.pitchEnvDecaySec = 0.45f;
            p.lpfCutoffHz = 2960.0f; p.reverbLevelPct = 40.0f;
        });
        mk(13, "Crusher Industrial", 5, [](Sys1mPatch& p) {
            p.osc1Wave = 1; p.osc2Wave = 0; p.osc2FineCents = 25.0f;
            p.mixOsc1Pct = 80.0f; p.mixOsc2Pct = 75.0f; p.mixNoisePct = 35.0f;
            p.ampCrusherPct = 58.0f; p.ampTonePct = 40.0f; p.lpfCutoffHz = 4180.0f;
            p.lpfResPct = 45.0f;
        });
        mk(14, "Mono Filter FM", 6, [](Sys1mPatch& p) {
            p.voiceMode = 1; p.filterLfoIn = Sys1mPatch::JackSource::Osc2Out;
            p.osc1Wave = 2; p.osc2Wave = 0; p.osc2Range = 2; p.mixOsc1Pct = 86.0f;
            p.lpfCutoffHz = 1320.0f; p.lpfResPct = 52.0f; p.lfoFilterDepthPct = 65.0f;
        });
        mk(15, "Pre-VCF Feedback", 6, [](Sys1mPatch& p) {
            p.voiceMode = 1; p.extIn = Sys1mPatch::JackSource::MixOut;
            p.osc1Wave = 0; p.mixOsc1Pct = 78.0f; p.mixSubPct = 72.0f;
            p.lpfCutoffHz = 740.0f; p.lpfResPct = 62.0f; p.filterEnvDepthPct = 45.0f;
            p.filterDecaySec = 0.30f; p.ampTonePct = -15.0f;
        });
        mk(16, "Post-VCA Overdrive", 6, [](Sys1mPatch& p) {
            p.voiceMode = 1; p.extIn = Sys1mPatch::JackSource::MainOut;
            p.osc1Wave = 1; p.osc1ColorPct = 30.0f; p.mixOsc1Pct = 74.0f; p.mixSubPct = 82.0f;
            p.lpfCutoffHz = 520.0f; p.lpfResPct = 55.0f; p.filterEnvDepthPct = 50.0f;
        });
        mk(17, "Audio-Rate VCA Chop", 6, [](Sys1mPatch& p) {
            p.voiceMode = 1; p.ampEnvIn = Sys1mPatch::JackSource::Osc2Out;
            p.osc1Wave = 0; p.osc2Wave = 1; p.osc2Range = 1; p.mixOsc1Pct = 85.0f;
            p.lpfCutoffHz = 5274.0f;
        });
        mk(18, "Chaos S&H Matrix", 6, [](Sys1mPatch& p) {
            p.voiceMode = 1; p.lfoWave = 5; p.lfoRateHz = 12.0f;
            p.lfoFilterDepthPct = 55.0f; p.lfoPitchDepthPct = 14.0f;
            p.osc1ColorMod = 1; p.osc1Wave = 1; p.mixOsc1Pct = 80.0f;
            p.lpfCutoffHz = 830.28125f; p.lpfResPct = 68.0f; p.delayLevelPct = 45.0f;
        });
        mk(19, "Unison Reese Bass", 2, [](Sys1mPatch& p) {
            p.voiceMode = 2; p.osc1Wave = 0; p.osc2Wave = 0; p.osc1Range = 2;
            p.osc2Range = 2; p.osc2FineCents = 18.0f; p.mixOsc1Pct = 82.0f; p.mixOsc2Pct = 82.0f;
            p.lpfCutoffHz = 415.0f; p.lpfResPct = 28.0f; p.filterEnvDepthPct = 35.0f;
        });
        mk(20, "Warm Analog Brass", 3, [](Sys1mPatch& p) {
            p.osc1Wave = 0; p.osc2Wave = 0; p.osc2FineCents = 7.0f;
            p.mixOsc1Pct = 78.0f; p.mixOsc2Pct = 78.0f; p.lpfCutoffHz = 466.0f;
            p.filterEnvDepthPct = 62.0f; p.filterAttackSec = 0.14f; p.filterDecaySec = 0.45f;
            p.filterSustainPct = 45.0f; p.ampAttackSec = 0.10f; p.ampReleaseSec = 0.34f;
            p.reverbLevelPct = 28.0f;
        });
        mk(21, "Lush Plate Strings", 3, [](Sys1mPatch& p) {
            p.osc1Wave = 3; p.osc1ColorPct = 45.0f; p.osc2Wave = 4; p.osc2ColorPct = 50.0f;
            p.osc2FineCents = -9.0f; p.mixOsc1Pct = 75.0f; p.mixOsc2Pct = 72.0f;
            p.lpfCutoffHz = 2640.0f; p.lpf12dB = true; p.ampAttackSec = 0.58f;
            p.ampReleaseSec = 0.98f; p.reverbType = 4; p.reverbLevelPct = 56.0f;
        });
        mk(22, "Stereo Delay Pluck", 4, [](Sys1mPatch& p) {
            p.osc1Wave = 2; p.osc1ColorPct = 45.0f; p.osc2Wave = 1; p.osc2Range = 4;
            p.mixOsc1Pct = 82.0f; p.mixOsc2Pct = 42.0f; p.lpfCutoffHz = 588.0f;
            p.filterEnvDepthPct = 65.0f; p.filterDecaySec = 0.20f; p.filterSustainPct = 0.0f;
            p.ampDecaySec = 0.25f; p.ampSustainPct = 0.0f; p.ampReleaseSec = 0.22f;
            p.delayType = 2; p.delayTimeMs = 180.0f; p.delayLevelPct = 48.0f;
        });
        mk(23, "Sub-2 Oct Dub", 2, [](Sys1mPatch& p) {
            p.voiceMode = 1; p.osc1Wave = 2; p.mixOsc1Pct = 55.0f; p.mixSubPct = 95.0f;
            p.subOneOct = false; p.lpfCutoffHz = 233.0f; p.lpfResPct = 18.0f;
            p.delayType = 1; p.delayTimeMs = 250.0f; p.delayLevelPct = 42.0f; p.reverbLevelPct = 30.0f;
        });
        return list;
    }();
    return kPresets;
}

} // namespace abd::sys1m::dsp
