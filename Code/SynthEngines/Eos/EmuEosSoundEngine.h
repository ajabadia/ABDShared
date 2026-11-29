#pragma once

#include "../ISoundEngine.h"
#include "../StructuredRompler/RomplerVoicePool.h"
#include "../StructuredRompler/RomplerWavePool.h"
#include "EmuEosCordRouter.h"
#include "EmuEosEnvelopeMap.h"
#include "EmuEosRealtimeRouter.h"
#include "EmuEosZoneRules.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

namespace abd::eos
{

/**
 * @brief Clean-room vertical slice of an E-mu EOS / E5B0 (E4/E5) preset player.
 *
 * The public E5P1 voice/zone layout is consumed through decoded fields only: no
 * ROM bytes, curves, coefficient tables, presets or disassembly live here.
 * Timing and conversion laws are our own reformulations and are declared
 * measured=false / "sin medir" in Contracts/emu_eos_parameter_spec.json.
 *
 * Reuses RomplerWavePool for PCM assets, RomplerVoicePool for allocation,
 * envelopes, LFOs and pan, and the derived EmuHChipDerived branch of
 * RomplerFilterBank (backed by DspEmaxHChipFilter).
 */
class EmuEosSoundEngine final : public abd::engines::ISoundEngine
{
public:
    static constexpr int kZoneCount = 64;
    static constexpr int kSampleCount = 1024;
    static constexpr int kCordCount = 24;
    static constexpr int kMaxVoices = 32;
    static constexpr std::size_t kNumControlInputs = 7;

    /** Decoded E5P1 voice/zone fields; offsets stay in the format parser/contract. */
    struct E5P1ZoneFields
    {
        int keyLow { 0 };
        int keyHigh { 127 };
        int velLow { 1 };
        int velHigh { 127 };
        int rootKey { 60 };
        int sampleIndex { 0 };
        int coarseTune { 0 };
        int volumeDb { 0 };
        float fineTuneCents { 0.0f };
        float pan50 { 0.0f };          // -50..50, E5P1 convention
        bool loop { false };
        int loopStart { 0 };
        int loopEnd { 0 };
        // Semántica añadida en el corte: derivada, sin medir.
        std::uint8_t layer { 0 };      // 0 primary, 1 secondary
        std::uint8_t flags { 0 };      // convención propia: mute/solo/switch
        float velToLevel { 0.0f };     // -1..1
        float velToPitchCents { 0.0f };
        float velToCutoff { 0.0f };    // -1..1
    };

    EmuEosSoundEngine() noexcept = default;

    // Non-RT PCM plumbing and E5P1 mapping.
    void attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept;
    void adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles);
    void releaseActiveWaves() noexcept;
    bool setSampleHandle(int sampleIndex, abd::rompler::WaveHandle handle) noexcept;
    bool applyE5P1Zone(int zoneIndex, const E5P1ZoneFields& fields);
    bool setZoneWaveHandle(int zoneIndex, abd::rompler::WaveHandle handle) noexcept;
    [[nodiscard]] abd::rompler::WaveHandle getZoneWaveHandle(int zoneIndex) const noexcept;
    [[nodiscard]] abd::rompler::RomplerWavePool* getWavePool() noexcept { return waveHandles_.pool(); }

    // Matriz derivada de 24 cords. Sólo se interpretan fuentes y destinos
    // declarados; el resto se guarda pero el router lo ignora.
    bool setCord(int slot, int source, int destination, float amount) noexcept;
    [[nodiscard]] float getCordAmount(int slot) const noexcept;
    [[nodiscard]] EosCord getCord(int slot) const noexcept;

    // ISoundEngine -- lifecycle and identity.
    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;
    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "eos_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "E-mu EOS / E4-E5 Player"; }
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return false; }
    [[nodiscard]] abd::engines::EngineDescriptor getDescriptor() const noexcept override;

    // ISoundEngine -- presets and state.
    [[nodiscard]] int getFactoryPresetCount() const noexcept override { return 2; }
    [[nodiscard]] const char* getFactoryPresetName(int index) const noexcept override;
    [[nodiscard]] int getFactoryPresetCategory(int index) const noexcept override;
    [[nodiscard]] bool isFactoryPresetDrumMode(int) const noexcept override { return false; }
    bool loadFactoryPreset(int index) noexcept override;
    [[nodiscard]] const char* getCurrentPresetName() const noexcept override { return currentPresetName_.data(); }
    void setCurrentPresetName(std::string_view name) noexcept;
    bool setParamByKey(std::string_view key, float value) noexcept override;
    [[nodiscard]] bool getParamByKey(std::string_view key, float& outValue) const noexcept override;

    // ISoundEngine -- modulation, transport and events.
    [[nodiscard]] const abd::engines::EngineControlInputDescriptor* getControlInputDescriptors(std::size_t& outCount) const noexcept override;
    void setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept override;
    void clearControlInputs() noexcept override;
    void setTransportContext(const abd::engines::EngineTransportContext& ctx) noexcept override;
    void noteOn(int midiNote, float velocity01, float accent01 = 0.0f) noexcept override;
    void noteOff(int midiNote) noexcept override;
    void allNotesOff() noexcept override;
    void setSustainPedal(bool down) noexcept override;
    [[nodiscard]] bool renderBlock(float* outL, float* outR, int numSamples) noexcept override;

    [[nodiscard]] int getActiveVoiceCount() const noexcept;
    [[nodiscard]] float getLastCutoffHz() const noexcept { return lastCutoffHz_; }

private:
    struct Zone
    {
        int lowNote { 0 };
        int highNote { 127 };
        int lowVel { 1 };
        int highVel { 127 };
        int rootKey { 60 };
        int coarseTune { 0 };
        int volumeDb { 0 };
        float fineTuneCents { 0.0f };
        float pan50 { 0.0f };
        bool loop { false };
        int loopStart { 0 };
        int loopEnd { 0 };
        std::uint8_t layer { 0 };
        std::uint8_t flags { 0 };
        float velToLevel { 0.0f };
        float velToPitchCents { 0.0f };
        float velToCutoff { 0.0f };
        abd::rompler::WaveHandle handle { abd::rompler::kInvalidWaveHandle };
    };

    struct Parameters
    {
        int polyphony { kMaxVoices };
        float levelDb { 0.0f };
        float pan50 { 0.0f };
        float cutoffHz { 8500.0f };
        float resonance { 0.18f };
        float filterEnvDepth { 0.0f };
        float auxEnvDepth { 0.0f };
        float lfoRate { 2.40f };
        float lfoDepth { 0.0f };
        float velToCutoff { 0.0f };
        std::array<std::uint8_t, 6> ampRate { 34, 44, 58, 66, 74, 82 };
        std::array<float, 6> ampLevel { 0.25f, 1.0f, 0.92f, 0.74f, 0.18f, 0.0f };
    };

    using Cord = EosCord;

    int findZone(int note, int velocity) const noexcept;
    void collectZoneHandles();
    void rebuildVoiceConfig(int note, int velocity) noexcept;

    double sampleRate_ { 44100.0 };
    abd::rompler::RomplerWaveHandleSet waveHandles_ {};
    abd::rompler::RomplerVoicePool voicePool_ {};
    std::array<abd::rompler::WaveHandle, kSampleCount> sampleHandles_ {};
    std::array<Zone, kZoneCount> zones_ {};
    std::array<Cord, kCordCount> cords_ {};
    Parameters params_ {};
    abd::rompler::VoiceRenderConfig renderCfg_ {};
    std::array<float, kNumControlInputs> controlInputs_ {};
    abd::engines::EngineTransportContext transport_ {};
    std::array<char, 32> currentPresetName_ {};
    float lastVelocity_ { 1.0f };
    float lastCutoffHz_ { 8500.0f };
    std::array<float, 4> baseCutoffHz_ {};
    std::array<float, 4> baseResonance_ {};
    std::array<float, 4> baseFineCents_ {};
    std::array<float, 4> basePan_ {};
    std::array<float, 4> baseAttackMs_ {};
    bool sustainDown_ { false };
};

} // namespace abd::eos
