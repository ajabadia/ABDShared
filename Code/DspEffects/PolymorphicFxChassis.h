#pragma once

#include "PolymorphicFxSlot.h"
#include "DspEffects/DspZitaReverb.h"
#include "DspEffects/DspStereoDelay.h"
#include "DspEffects/DspStereoChorus.h"
#include "DspEffects/DspFlanger.h"
#include "DspEffects/DspSaturation.h"
#include "DspEffects/DspMidasEQ.h"
#include "DspEffects/DspFairComp.h"
#include "DspEffects/DspMoodFilter.h"
#include "DspEffects/DspRolandBossReverb.h"
#include "DspEffects/DspRolandMultiChorus.h"
#include "DspEffects/DspRolandToneEq.h"
#include "DspEffects/DspRolandJvReverb.h"
#include "DspEffects/DspRolandJvChorus.h"
#include "DspEffects/DspRolandGsDelay.h"
#include "DspEffects/DspMS2000ChorusFlanger.h"
#include "DspEffects/DspMS2000Ensemble.h"
#include "DspEffects/DspMS2000Phaser.h"
#include "DspEffects/DspMS2000Delay.h"
#include "DspEffects/DspMS2000VoiceDistortion.h"
#include "DspEffects/DspMS2000ShelfEq.h"
#include "DspEffects/DspNeuronSilverFilter.h"
#include "DspEffects/DspNeuronSilverRack.h"
#include "DspEffects/DspNeuronMasterFX.h"
#include "DspEffects/DspGolanaReverb.h"
#include "DspEffects/DspIterumDelay.h"
#include "DspEffects/DspRe201Wdf.h"
#include "DspEffects/DspKr106Chorus.h"
#include "DspEffects/DspAkaiDerivedChorus.h"
#include "DspEffects/DspAkaiDerivedDelay.h"
#include "DspEffects/DspAkaiDerivedReverb.h"
#include "DspEffects/DspAkaiS2000DelayEngine.h"
#include "DspEffects/DspVirusSaturation.h"
#include "DspCore/Dac32kStage.h"
#include "DspEffects/MasterSafetyLimiter.h"

#include <algorithm>
#include <array>
#include <cstdint>
#include <memory>
#include <string>
#include <string_view>

namespace abd::dsp
{

class PolymorphicFxChassis
{
public:
    static constexpr int kMaxSlots = 8;
    static constexpr int kMaxChunk = 256;

    enum class Topology : int { Parallel = 0, Cascade = 1, Hybrid = 2, Serial = 3, ParallelPairs = 4 };

    struct MultiBusParams
    {
        float dry { 1.0f };
        float send[4] { 1.0f, 1.0f, 1.0f, 1.0f };
        float ret[4] { 1.0f, 1.0f, 1.0f, 1.0f };
    };

    explicit PolymorphicFxChassis(int slotCount = 8);
    ~PolymorphicFxChassis() = default;
    PolymorphicFxChassis(const PolymorphicFxChassis&) = delete;
    PolymorphicFxChassis& operator=(const PolymorphicFxChassis&) = delete;

    [[nodiscard]] int getSlotCount() const noexcept { return slotCount_; }
    [[nodiscard]] int getMaxSlots() const noexcept { return slotCount_; }
    void setTopology(Topology topo) noexcept { topology_ = static_cast<Topology>(std::clamp(static_cast<int>(topo), 0, 4)); }
    [[nodiscard]] Topology getTopology() const noexcept { return topology_; }
    void setTopologyInt(int topo) noexcept { setTopology(static_cast<Topology>(std::clamp(topo, 0, 4))); }
    void setLimiterEnabled(bool enabled) noexcept { limiter_.setEnabled(enabled); }
    [[nodiscard]] bool isLimiterEnabled() const noexcept { return limiter_.isEnabled(); }
    void setLimiterCeilingDb(float db) noexcept { limiter_.setCeilingDb(std::clamp(db, -12.0f, 0.0f)); }
    [[nodiscard]] float getLimiterCeilingDb() const noexcept { return limiter_.getCeilingDb(); }
    [[nodiscard]] float limiterGrDb() const noexcept { return limiter_.getCurrentGainReductionDb(); }
    [[nodiscard]] abd::dsp::MasterSafetyLimiter& getLimiter() noexcept { return limiter_; }
    [[nodiscard]] const abd::dsp::MasterSafetyLimiter& getLimiter() const noexcept { return limiter_; }

    void prepare(double sampleRate) noexcept;
    void reset() noexcept;

    void setSlotEngine(int slotIdx, PolymorphicFxEngine type, const char* customName = nullptr) noexcept;
    void setSlotAlgorithm(int slotIdx, std::string_view algoId, int fxId = 0, const char* customName = nullptr) noexcept;
    void removeSlotEngine(int slotIdx) noexcept;
    void moveSlot(int fromIdx, int toIdx) noexcept;
    void setSlotBypass(int slotIdx, bool bypassed) noexcept;
    void setSlotCustomName(int slotIdx, const char* name) noexcept;
    void setSlotParams(int slotIdx, float p1, float p2, float dryWetMix = 1.0f) noexcept;
    void setSlotInGain(int slotIdx, float gain) noexcept;
    void setSlotParamByKey(int slotIdx, std::string_view key, float value) noexcept;
    void setSlotPreset(int slotIdx, int presetIdx) noexcept;
    void setSlotDucking(int slotIdx, bool enabled, float amount = 0.6f) noexcept;
    void setSlotChainTarget(int slotIdx, int targetSlotIdx) noexcept;
    void setSidechainProfile(float depthDb, float attackMs, float releaseMs) noexcept;
    [[nodiscard]] int getSlotChainTarget(int slotIdx) const noexcept;

    [[nodiscard]] PolymorphicFxSlotTelemetry getSlotTelemetry(int slotIdx) const noexcept;
    [[nodiscard]] const PolymorphicFxSlotState& getSlotState(int slotIdx) const noexcept;
    [[nodiscard]] bool isSlotActive(int slotIdx) const noexcept;
    [[nodiscard]] bool hasSlotActivity(int slotIdx) const noexcept;
    [[nodiscard]] bool hasAnySlotActivity() const noexcept;

    void processSlot(int slotIdx,
                     const float* inL,
                     const float* inR,
                     float* outL,
                     float* outR,
                     int numSamples,
                     bool sidechainDuck = false) noexcept;

    [[nodiscard]] std::string toJsonString() const;
    bool fromJsonString(std::string_view jsonText) noexcept;
    void processBlock(float* outL, float* outR, int numSamples, double bpm = 120.0) noexcept;
    // Single stereo input (synth insert mode). Routes the signal through the selected topology.
    void processStereo(float* dryL, float* dryR, int numSamples) noexcept;
    // Multibus mode: slots 0..3 work as 4 buses. sendIn[b] is mono; retL/retR[b] are scaled by p.ret[b].
    void processMultiBus(const float* inL, const float* inR,
                         const float* const sendIn[4],
                         float* const retL[4], float* const retR[4],
                         float* outL, float* outR,
                         const MultiBusParams& p, int numSamples) noexcept;
    int serializeJson(char* outBuffer, int maxBytes) const noexcept;
    bool deserializeJson(const char* jsonText) noexcept;

private:
    struct SlotDsp
    {
        abd::dsp::DspZitaReverb zita {};
        abd::dsp::DspStereoDelay delay {};
        abd::dsp::DspStereoChorus chorus {};
        abd::dsp::DspFlanger flanger {};
        abd::dsp::DspMidasEQ midasEq {};
        abd::dsp::DspFairComp fairComp {};
        abd::dsp::DspMoodFilter moodFilter {};
        abd::dsp::DspRolandBossReverb bossReverb {};
        abd::dsp::DspRolandMultiChorus rolandChorus {};
        abd::dsp::DspRolandToneEq rolandEq {};
        abd::dsp::DspRolandJvReverb jvReverb {};
        abd::dsp::DspRolandJvChorus jvChorus {};
        abd::dsp::DspRolandGsDelay gsDelay {};
        abd::dsp::DspMS2000ChorusFlanger ms2000ChoFlg {};
        abd::dsp::DspMS2000Ensemble ms2000Ens {};
        abd::dsp::DspMS2000Phaser<4> ms2000Phaser {};
        abd::dsp::DspMS2000Delay ms2000Delay {};
        abd::dsp::DspMS2000VoiceDistortion ms2000DistL {};
        abd::dsp::DspMS2000VoiceDistortion ms2000DistR {};
        abd::dsp::DspMS2000ShelfEq ms2000Eq {};
        abd::dsp::DspNeuronSilverFilter neuronFilter {};
        abd::dsp::DspNeuronSilverFreqFX neuronFreq {};
        abd::dsp::DspNeuronSilverTimeFX neuronTime {};
        abd::dsp::DspNeuronGlobalSlicer neuronSlicer {};
        abd::dsp::DspGolanaReverb golanaReverb {};
        abd::dsp::DspIterumDelay iterumDelay {};
        abd::dsp::DspRe201Wdf re201Wdf {};
        abd::dsp::DspKr106Chorus kr106Chorus {};
        abd::dsp::DspAkaiDerivedReverb akaiReverb {};
        abd::dsp::DspAkaiDerivedChorus akaiChorus {};
        abd::dsp::DspAkaiDerivedDelay akaiDelay {};
        abd::dsp::DspAkaiS2000DelayEngine akaiS2000Delay {};
        abd::dsp::DspVirusSaturation::State virusSat {};
        abd::dsp::Dac32kStage dac32k {};
        int tailSamplesRemaining { 0 };
        float smoothBypassGain { 1.0f };
        float smoothDuckGain { 1.0f };
        float toneStateL { 0.0f };
        float toneStateR { 0.0f };
        std::uint32_t noiseRng { 2463534242u };
        float peakInL { 0.0f }, peakInR { 0.0f };
        float peakOutL { 0.0f }, peakOutR { 0.0f };
        float clipHoldIn { 0.0f }, clipHoldOut { 0.0f };
    };

    int slotCount_ { 8 };
    Topology topology_ { Topology::Serial };
    double sampleRate_ { 44100.0 };
    abd::dsp::MasterSafetyLimiter limiter_ {};
    float scDepthDb_ { -18.0f };
    float scAttackMs_ { 5.0f };
    float scReleaseMs_ { 180.0f };
    std::array<PolymorphicFxSlotState, kMaxSlots> states_ {};
    std::unique_ptr<std::array<SlotDsp, kMaxSlots>> dsp_;
    std::array<float, kMaxChunk> tempL_ {}, tempR_ {};

    void applyPresetToSlot(int slotIdx, int presetIdx) noexcept;
    void applySlotDspParams(int slotIdx) noexcept;
};

} // namespace abd::dsp
