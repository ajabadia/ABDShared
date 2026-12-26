# ==============================================================================
# SynthEngines Module (ISoundEngine, TrackModRouter & Suite Sound Engines)
# 100% JUCE-free C++20 for Native, Standalone, VST3, and Emscripten WASM
# ==============================================================================

add_library(ABDShared_SynthEngines INTERFACE)
add_library(ABDShared::SynthEngines ALIAS ABDShared_SynthEngines)
add_library(abd_synth_engines ALIAS ABDShared_SynthEngines)

target_include_directories(ABDShared_SynthEngines INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}
    ${CMAKE_CURRENT_SOURCE_DIR}/..
)
target_sources(ABDShared_SynthEngines INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}/ISoundEngine.h
    ${CMAKE_CURRENT_SOURCE_DIR}/TrackModRouter.h
)
target_compile_features(ABDShared_SynthEngines INTERFACE cxx_std_20)
target_link_libraries(ABDShared_SynthEngines INTERFACE ABDShared::SynthCore)

# ==============================================================================
# StructuredRompler Engine (4-Partial Stereo Rompler & Drum Kit Engine)
# ==============================================================================
add_library(ABDShared_StructuredRompler STATIC
    StructuredRompler/RomplerEnvelope5Stage.cpp
    StructuredRompler/RomplerFilterBank.cpp
    StructuredRompler/RomplerPartialExciter.cpp
    StructuredRompler/RomplerVoice.cpp
    StructuredRompler/RomplerVoiceDrum.cpp
    StructuredRompler/RomplerVoicePool.cpp
    StructuredRompler/RomplerWavePool.cpp
    StructuredRompler/StructuredRomplerEngine.cpp
    StructuredRompler/StructuredRomplerEnginePresets.cpp
    StructuredRompler/RomplerParamCodec.cpp
    StructuredRompler/RomplerPresetSerializer.cpp
    StructuredRompler/RomplerPresetDeserialize.cpp
    StructuredRompler/RomplerBankIndex.cpp
    StructuredRompler/RomplerBankIndexLoader.cpp
    StructuredRompler/RomplerBankPacker.cpp
    StructuredRompler/RomplerBankLoader.cpp
    StructuredRompler/RomplerFactoryPatches.cpp
    StructuredRompler/RomplerD70Presets.cpp
)
add_library(ABDShared::StructuredRompler ALIAS ABDShared_StructuredRompler)
add_library(abd_structured_rompler ALIAS ABDShared_StructuredRompler)

target_sources(ABDShared_StructuredRompler PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerTypes.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerLutTables.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerEnvelope5Stage.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerFilterBank.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerPartialExciter.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerVoice.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerVoicePool.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerWavePool.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/StructuredRomplerEngine.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerParamCodec.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerPresetSerializer.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerBankIndex.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerBankPacker.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerBankLoader.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerBankParsers.h
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler/RomplerFactoryPatches.h
)

target_include_directories(ABDShared_StructuredRompler PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}
    ${CMAKE_CURRENT_SOURCE_DIR}/StructuredRompler
    ${CMAKE_CURRENT_SOURCE_DIR}/..
)
target_compile_features(ABDShared_StructuredRompler PUBLIC cxx_std_20)
target_link_libraries(ABDShared_StructuredRompler PUBLIC
    ABDShared::SynthEngines
    ABDShared::SynthCore
    ABDShared::DspCore
    ABDShared::DspEffects
)

# ==============================================================================
# MCS-48 Micro-Synth Engine (100% self-contained in ABDShared/Code/SynthEngines/Mcs48)
# ==============================================================================
add_library(ABDShared_Mcs48Synth STATIC
    Mcs48/Mcs48SoundEngine.cpp
    Mcs48/core/ProgramMemory.cpp
    Mcs48/core/Mcs48Cpu.cpp
    Mcs48/core/Mcs48CpuState.cpp
    Mcs48/core/Mcs48CpuExecShared.cpp
    Mcs48/core/Mcs48CpuExecLow.cpp
    Mcs48/core/Mcs48CpuExecHigh.cpp
    Mcs48/core/CoreClock.cpp
    Mcs48/core/Mcs48Timer.cpp
    Mcs48/core/MachineExchange.cpp
    Mcs48/core/Diagnostics.cpp
    Mcs48/core/OpcodeNames.cpp
    Mcs48/core/MachineProfile.cpp
    Mcs48/firmware/Json.cpp
    Mcs48/firmware/JsonParser.cpp
    Mcs48/firmware/JsonScanner.cpp
    Mcs48/firmware/Sha256.cpp
    Mcs48/firmware/FirmwarePackage.cpp
    Mcs48/firmware/FirmwareValidation.cpp
    Mcs48/firmware/PackageLoader.cpp
    Mcs48/firmware/demo/MonoVoiceFirmware.cpp
    Mcs48/firmware/demo/EnhancedMonoVoiceFirmware.cpp
    Mcs48/machines/GenericMcs48Machine.cpp
    Mcs48/machines/MachineFactory.cpp
    Mcs48/instrument/CommandMatrix.cpp
    Mcs48/instrument/MonoVoice.cpp
    Mcs48/instrument/MonoVoiceExpression.cpp
)
add_library(ABDShared::Mcs48Synth ALIAS ABDShared_Mcs48Synth)
add_library(abd_mcs48_synth ALIAS ABDShared_Mcs48Synth)

target_sources(ABDShared_Mcs48Synth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/Mcs48/Mcs48SoundEngine.h
)
target_include_directories(ABDShared_Mcs48Synth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}
    ${CMAKE_CURRENT_SOURCE_DIR}/Mcs48
    ${CMAKE_CURRENT_SOURCE_DIR}/..
)
target_compile_features(ABDShared_Mcs48Synth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_Mcs48Synth PUBLIC
    ABDShared::SynthEngines
    ABDShared::SynthCore
)

# ==============================================================================
# AbyssMind Analog Poly Engine (Direct link to ABDEep pure C++20 core - 100% DRY)
# ==============================================================================
set(ABDEEP_ROOT_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../../../ABDEep" CACHE PATH "Root path to ABDEep repository")
if(EXISTS "${ABDEEP_ROOT_DIR}/Source/DSP/SynthVoice.cpp")
    add_library(ABDShared_AbyssMindSynth STATIC
        AbyssMind/AbyssMindSoundEngine.cpp
        AbyssMind/AbyssMindSoundEngineParams.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/SynthVoice.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/SynthVoice_Process.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/SynthVoice_Filter.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/SynthVoice_Filter_Models.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/SynthVoice_Pitch.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/SynthVoice_Pitch_Mod.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/SynthVoice_Lifecycle.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/SynthVoice_VCA.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/SynthVoice_Diagnostics.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/SynthVoice_Process_Mod.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/OSC1.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/OSC2.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/Filter.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/JunoVCF_ZDF.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/JunoVCF_ZDF_Process.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/KorgMS20VCF.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/MoogLadderVCF.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/Envelope.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/LFO.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/DriftEngine.cpp
        ${ABDEEP_ROOT_DIR}/Source/DSP/ModulationMatrix.cpp
    )
    add_library(ABDShared::AbyssMindSynth ALIAS ABDShared_AbyssMindSynth)
    add_library(abd_abyssmind_synth ALIAS ABDShared_AbyssMindSynth)

    target_sources(ABDShared_AbyssMindSynth PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}/AbyssMind/AbyssMindSoundEngine.h
        ${CMAKE_CURRENT_SOURCE_DIR}/AbyssMind/AbyssMindFxRack.h
    )
    target_compile_definitions(ABDShared_AbyssMindSynth PUBLIC
        ABDEEP_CORE_PURE_CPP=1
        DEEP_TARGET_MODEL=2
    )
    target_include_directories(ABDShared_AbyssMindSynth PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}
        ${CMAKE_CURRENT_SOURCE_DIR}/AbyssMind
        ${CMAKE_CURRENT_SOURCE_DIR}/..
        ${ABDEEP_ROOT_DIR}/Source
        ${ABDEEP_ROOT_DIR}/Source/DSP
    )
    target_compile_features(ABDShared_AbyssMindSynth PUBLIC cxx_std_20)
    target_link_libraries(ABDShared_AbyssMindSynth PUBLIC
        ABDShared::SynthEngines
        ABDShared::SynthCore
        ABDShared::DspCore
        ABDShared::DspEffects
    )
endif()

# ==============================================================================
# Linear Arithmetic (D-50 / D-550 / MT-32 / CM-32L / D-110 LA32 Engine)
# ==============================================================================
add_library(ABDShared_LinearArithmetic STATIC
    LinearArithmetic/La50Envelope.cpp
    LinearArithmetic/La50LfoAndPitchEnv.cpp
    LinearArithmetic/La50Partials.cpp
    LinearArithmetic/La50PcmPartial.cpp
    LinearArithmetic/La50Voice.cpp
    LinearArithmetic/La50Tone.cpp
    LinearArithmetic/La50SysexCodec.cpp
    LinearArithmetic/La50ParamCodec.cpp
    LinearArithmetic/La50FactoryPresets.cpp
    LinearArithmetic/La50FactoryPresetsBankB.cpp
    LinearArithmetic/La50SoundEngine.cpp
)
add_library(ABDShared::LinearArithmetic ALIAS ABDShared_LinearArithmetic)
target_include_directories(ABDShared_LinearArithmetic PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_LinearArithmetic PUBLIC cxx_std_20)
target_link_libraries(ABDShared_LinearArithmetic PUBLIC
    ABDShared::SynthEngines
    ABDShared::StructuredRompler
    ABDShared::SynthCore
    ABDShared::DspCore
    ABDShared::DspEffects
)

# ==============================================================================
# TB-303 Acid Bassline Engine (Open303 + TeeBee Diode Ladder + Soft/RAT Drive)
# ==============================================================================
add_library(ABDShared_Tb303Synth STATIC
    Tb303/Tb303SoundEngine.cpp
)
add_library(ABDShared::Tb303Synth ALIAS ABDShared_Tb303Synth)
add_library(abd_tb303_synth ALIAS ABDShared_Tb303Synth)

target_sources(ABDShared_Tb303Synth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/Tb303/Tb303DriveStage.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Tb303/Tb303DspCore.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Tb303/Tb303SoundEngine.h
)
target_include_directories(ABDShared_Tb303Synth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/Tb303"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_Tb303Synth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_Tb303Synth PUBLIC
    ABDShared::SynthEngines
    ABDShared::SynthCore
    ABDShared::DspCore
)

# ==============================================================================
# E-mu Emax II Player Engine (G-Chip resampling + H-Chip biquad filter model)
# ==============================================================================
add_library(ABDShared_EmaxSynth STATIC
    Emax/EmaxSoundEngine.cpp
    Emax/EmaxSoundEngineParams.cpp
    Emax/EmaxSoundEngineRender.cpp
)
add_library(ABDShared::EmaxSynth ALIAS ABDShared_EmaxSynth)
add_library(abd_emax_synth ALIAS ABDShared_EmaxSynth)

target_sources(ABDShared_EmaxSynth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/Emax/EmaxSoundEngine.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Emax/EmaxWaveSincReader.h
)
target_include_directories(ABDShared_EmaxSynth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/Emax"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_EmaxSynth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_EmaxSynth PUBLIC
    ABDShared::SynthEngines
    ABDShared::StructuredRompler
    ABDShared::SynthCore
    ABDShared::DspCore
)

# ==============================================================================
# E-mu EOS / E5B0 Player Engine (clean-room vertical slice, E5P1 mapping)
# ==============================================================================
add_library(ABDShared_EosSynth STATIC
    Eos/EmuEosSoundEngine.cpp
    Eos/EmuEosSoundEngineParams.cpp
    Eos/EmuEosBankLoader.cpp
    Eos/EmuEosZoneRules.cpp
    Eos/EmuEosEnvelopeMap.cpp
    Eos/EmuEosCordRouter.cpp
    Eos/EmuEosRealtimeRouter.cpp
)
add_library(ABDShared::EosSynth ALIAS ABDShared_EosSynth)
add_library(abd_eos_synth ALIAS ABDShared_EosSynth)

target_sources(ABDShared_EosSynth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/Eos/EmuEosSoundEngine.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Eos/EmuEosBankLoader.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Eos/EmuEosZoneRules.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Eos/EmuEosEnvelopeMap.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Eos/EmuEosCordRouter.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Eos/EmuEosRealtimeRouter.h
)
target_include_directories(ABDShared_EosSynth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/Eos"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_EosSynth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_EosSynth PUBLIC
    ABDShared::SynthEngines
    ABDShared::StructuredRompler
    ABDShared::SynthCore
    ABDShared::DspCore
)

# ==============================================================================
# E-mu Emulator I (1981) Player Engine (clean-room DAC-76 + 4-pole LPF)
# ==============================================================================
add_library(ABDShared_Emulator1Synth STATIC
    Emulator1/Emulator1SoundEngine.cpp
    Emulator1/Emulator1SoundEngineRender.cpp
    Emulator1/Emulator1SoundEngineParams.cpp
    Emulator1/Emulator1BankLoader.cpp
)
add_library(ABDShared::Emulator1Synth ALIAS ABDShared_Emulator1Synth)
add_library(abd_emulator1_synth ALIAS ABDShared_Emulator1Synth)

target_sources(ABDShared_Emulator1Synth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/Emulator1/Emulator1SoundEngine.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Emulator1/Emulator1BankLoader.h
)
target_include_directories(ABDShared_Emulator1Synth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/Emulator1"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_Emulator1Synth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_Emulator1Synth PUBLIC
    ABDShared::SynthEngines
    ABDShared::StructuredRompler
    ABDShared::SynthCore
    ABDShared::DspCore
)

# ==============================================================================
# Akai S5000/S6000 Curves (Fase 0.5: unico punto de calibracion derivada)
# ==============================================================================
add_library(ABDShared_AkaiS56Curves STATIC
    AkaiS56/AkaiS56Curves.cpp
)
add_library(ABDShared::AkaiS56Curves ALIAS ABDShared_AkaiS56Curves)
add_library(abd_akai_s56_curves ALIAS ABDShared_AkaiS56Curves)

target_sources(ABDShared_AkaiS56Curves PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS56/AkaiS56Curves.h
)
target_include_directories(ABDShared_AkaiS56Curves PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/AkaiS56"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_AkaiS56Curves PUBLIC cxx_std_20)
target_link_libraries(ABDShared_AkaiS56Curves PUBLIC
    ABDShared::DspCore
)

# ==============================================================================
# Akai S5000/S6000 Sampler Engine (Fase 1: DSP propio, sin WebUI dedicada)
# ==============================================================================
add_library(ABDShared_AkaiS56Synth STATIC
    AkaiS56/AkaiS56Core.cpp
    AkaiS56/AkaiS56SoundEngine.cpp
    AkaiS56/AkaiS56SoundEngineParams.cpp
    AkaiS56/AkaiS56SoundEngineRt.cpp
    AkaiS56/AkaiS56BankLoader.cpp
)
add_library(ABDShared::AkaiS56Synth ALIAS ABDShared_AkaiS56Synth)
add_library(abd_akai_s56_synth ALIAS ABDShared_AkaiS56Synth)

target_sources(ABDShared_AkaiS56Synth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS56/AkaiS56Core.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS56/AkaiS56Filter.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS56/AkaiS56SoundEngine.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS56/AkaiS56BankLoader.h
)
target_include_directories(ABDShared_AkaiS56Synth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/AkaiS56"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_AkaiS56Synth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_AkaiS56Synth PUBLIC
    ABDShared::SynthEngines
    ABDShared::StructuredRompler
    ABDShared::SynthCore
    ABDShared::DspCore
    ABDShared::AkaiS56Curves
)

# ==============================================================================
# Akai S900/S950 Curves + Sampler Engine (familia S950, curvas propias sin medir)
# ==============================================================================
add_library(ABDShared_AkaiS950Curves STATIC
    AkaiS950/AkaiS950Curves.cpp
)
add_library(ABDShared::AkaiS950Curves ALIAS ABDShared_AkaiS950Curves)
add_library(abd_akai_s950_curves ALIAS ABDShared_AkaiS950Curves)
target_sources(ABDShared_AkaiS950Curves PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS950/AkaiS950Curves.h
)
target_include_directories(ABDShared_AkaiS950Curves PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/AkaiS950"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_AkaiS950Curves PUBLIC cxx_std_20)

add_library(ABDShared_AkaiS950Synth STATIC
    AkaiS950/AkaiS950Curves.cpp
    AkaiS950/AkaiS950Core.cpp
    AkaiS950/AkaiS950SoundEngine.cpp
    AkaiS950/AkaiS950SoundEngineParams.cpp
    AkaiS950/AkaiS950SoundEngineRt.cpp
    AkaiS950/AkaiS950SoundEngineVoice.cpp
    AkaiS950/AkaiS950ProgramLoader.cpp
    AkaiS950/AkaiS950BankLoader.cpp
)
add_library(ABDShared::AkaiS950Synth ALIAS ABDShared_AkaiS950Synth)
add_library(abd_akai_s950_synth ALIAS ABDShared_AkaiS950Synth)
target_sources(ABDShared_AkaiS950Synth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS950/AkaiS950Core.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS950/AkaiS950Filter.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS950/AkaiS950SoundEngine.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS950/AkaiS950RtHelpers.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS950/AkaiS950ProgramLoader.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS950/AkaiS950BankLoader.h
)
target_include_directories(ABDShared_AkaiS950Synth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/AkaiS950"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_AkaiS950Synth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_AkaiS950Synth PUBLIC
    ABDShared::SynthEngines
    ABDShared::StructuredRompler
    ABDShared::SynthCore
    ABDShared::DspCore
    ABDShared::AkaiS950Curves
)

# ==============================================================================
# Akai S2000/S3000/S3000XL Curves + Sampler Engine (motor propio, sin WebUI)
# ==============================================================================
add_library(ABDShared_AkaiS3KCurves STATIC
    AkaiS3K/AkaiS3KCurves.cpp
    AkaiS3K/AkaiS3KDerivedLaws.cpp
)
add_library(ABDShared::AkaiS3KCurves ALIAS ABDShared_AkaiS3KCurves)
add_library(abd_akai_s3k_curves ALIAS ABDShared_AkaiS3KCurves)
target_sources(ABDShared_AkaiS3KCurves PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS3K/AkaiS3KCurves.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS3K/AkaiS3KDerivedLaws.h
)
target_include_directories(ABDShared_AkaiS3KCurves PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/AkaiS3K"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_AkaiS3KCurves PUBLIC cxx_std_20)

add_library(ABDShared_AkaiS3KSynth STATIC
    AkaiS3K/AkaiS3KCore.cpp
    AkaiS3K/AkaiS3KBankLoader.cpp
    AkaiS3K/AkaiS3KSoundEngine.cpp
    AkaiS3K/AkaiS3KSoundEngineParams.cpp
    AkaiS3K/AkaiS3KSoundEngineRt.cpp
    AkaiS3K/AkaiS3KSoundEngineState.cpp
)
add_library(ABDShared::AkaiS3KSynth ALIAS ABDShared_AkaiS3KSynth)
add_library(abd_akai_s3k_synth ALIAS ABDShared_AkaiS3KSynth)
target_sources(ABDShared_AkaiS3KSynth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS3K/AkaiS3KCore.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS3K/AkaiS3KBankLoader.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS3K/AkaiS3KFilter2.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiS3K/AkaiS3KSoundEngine.h
)
target_include_directories(ABDShared_AkaiS3KSynth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/AkaiS3K"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_AkaiS3KSynth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_AkaiS3KSynth PUBLIC
    ABDShared::SynthEngines
    ABDShared::StructuredRompler
    ABDShared::SynthCore
    ABDShared::DspCore
    ABDShared::AkaiS3KCurves
)

# ==============================================================================
# Akai Z4/Z8/MPC4000 — motor propio con estiramiento temporal (sin WebUI v1)
# ==============================================================================
add_library(ABDShared_AkaiZ48Curves STATIC
    AkaiZ48/AkaiZ48Curves.cpp
    AkaiZ48/AkaiZ48TimeStretch.cpp
)
add_library(ABDShared::AkaiZ48Curves ALIAS ABDShared_AkaiZ48Curves)
add_library(abd_akai_z48_curves ALIAS ABDShared_AkaiZ48Curves)
target_sources(ABDShared_AkaiZ48Curves PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiZ48/AkaiZ48Curves.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiZ48/AkaiZ48TimeStretch.h
)
target_include_directories(ABDShared_AkaiZ48Curves PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/AkaiZ48"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_AkaiZ48Curves PUBLIC cxx_std_20)

add_library(ABDShared_AkaiZ48Synth STATIC
    AkaiZ48/AkaiZ48Core.cpp
    AkaiZ48/AkaiZ48BankLoader.cpp
    AkaiZ48/AkaiZ48SoundEngine.cpp
    AkaiZ48/AkaiZ48SoundEngineParams.cpp
    AkaiZ48/AkaiZ48SoundEngineParamsExtended.cpp
    AkaiZ48/AkaiZ48SoundEngineRt.cpp
    AkaiZ48/AkaiZ48SoundEngineState.cpp
)
add_library(ABDShared::AkaiZ48Synth ALIAS ABDShared_AkaiZ48Synth)
add_library(abd_akai_z48_synth ALIAS ABDShared_AkaiZ48Synth)
target_sources(ABDShared_AkaiZ48Synth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiZ48/AkaiZ48Core.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiZ48/AkaiZ48BankLoader.h
    ${CMAKE_CURRENT_SOURCE_DIR}/AkaiZ48/AkaiZ48SoundEngine.h
)
target_include_directories(ABDShared_AkaiZ48Synth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/AkaiZ48"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_AkaiZ48Synth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_AkaiZ48Synth PUBLIC
    ABDShared::SynthEngines
    ABDShared::StructuredRompler
    ABDShared::SynthCore
    ABDShared::DspCore
    ABDShared::AkaiZ48Curves
)

# ==============================================================================
# Roland S-7xx / S-5xx Clean-Room Sampler Engine
# ==============================================================================
add_library(ABDShared_RolandS7xxSynth STATIC
    RolandS7xx/RolandS7xxCore.cpp
    RolandS7xx/RolandS7xxSoundEngine.cpp
    RolandS7xx/RolandS7xxSoundEngineParams.cpp
    RolandS7xx/RolandS7xxSoundEngineState.cpp
    RolandS7xx/RolandS7xxBankLoader.cpp
)
add_library(ABDShared::RolandS7xxSynth ALIAS ABDShared_RolandS7xxSynth)
add_library(abd_roland_s7xx_synth ALIAS ABDShared_RolandS7xxSynth)
target_sources(ABDShared_RolandS7xxSynth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/RolandS7xx/RolandS7xxCore.h
    ${CMAKE_CURRENT_SOURCE_DIR}/RolandS7xx/RolandS7xxFilter.h
    ${CMAKE_CURRENT_SOURCE_DIR}/RolandS7xx/RolandS7xxSoundEngine.h
    ${CMAKE_CURRENT_SOURCE_DIR}/RolandS7xx/RolandS7xxBankLoader.h
)
target_include_directories(ABDShared_RolandS7xxSynth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/RolandS7xx"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_RolandS7xxSynth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_RolandS7xxSynth PUBLIC
    ABDShared::SynthEngines
    ABDShared::StructuredRompler
    ABDShared::SynthCore
    ABDShared::DspCore
)

# ==============================================================================
# MinMg — Moog Model D-style analog mono engine (minimoog_synth)
# ==============================================================================
add_library(ABDShared_MinMgSynth STATIC
    MinMg/MinMgCore.cpp
    MinMg/MinMgSoundEngine.cpp
    MinMg/MinMgSoundEngineRt.cpp
)
add_library(ABDShared::MinMgSynth ALIAS ABDShared_MinMgSynth)
add_library(abd_minmg_synth ALIAS ABDShared_MinMgSynth)

target_sources(ABDShared_MinMgSynth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/MinMg/MinMgCore.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MinMg/MinMgSoundEngine.h
)
target_include_directories(ABDShared_MinMgSynth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/MinMg"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_MinMgSynth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_MinMgSynth PUBLIC
    ABDShared::SynthEngines
    ABDShared::SynthCore
    ABDShared::DspCore
)

# ==============================================================================
# ABDMikroVius — Polyphonic VA & Wavetable Engine (mikrovius_synth)
# ==============================================================================
add_library(ABDShared_MikroViusSynth STATIC
    MikroVius/MikroViusPatch.cpp
    MikroVius/MikroViusFactoryPresets.cpp
    MikroVius/MikroViusPatchJson.cpp
    MikroVius/MikroViusSysEx.cpp
    MikroVius/MikroViusTables.cpp
    MikroVius/MikroViusTablesWaves.cpp
    MikroVius/MikroViusVoice.cpp
    MikroVius/MikroViusVoiceMod.cpp
    MikroVius/MikroViusVoiceRender.cpp
    MikroVius/MikroViusVoiceRenderSetup.cpp
    MikroVius/MikroViusVoiceFilterSetup.cpp
    MikroVius/MikroViusFx.cpp
    MikroVius/MikroViusFxLifecycle.cpp
    MikroVius/MikroViusFxSpace.cpp
    MikroVius/MikroViusFxPhaser.cpp
    MikroVius/MikroViusReverb.cpp
    MikroVius/MikroViusCore.cpp
    MikroVius/MikroViusCoreNotes.cpp
    MikroVius/MikroViusSoundEngine.cpp
)
add_library(ABDShared::MikroViusSynth ALIAS ABDShared_MikroViusSynth)
add_library(abd_mikrovius_synth ALIAS ABDShared_MikroViusSynth)

target_sources(ABDShared_MikroViusSynth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusPatch.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusParamMapper.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusSysEx.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusTables.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusVoice.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusVoiceRenderSetup.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusVoiceInternal.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusDistCorr.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusTuning.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusFx.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusFxInternal.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusCore.h
    ${CMAKE_CURRENT_SOURCE_DIR}/MikroVius/MikroViusSoundEngine.h
)
target_include_directories(ABDShared_MikroViusSynth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/MikroVius"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_MikroViusSynth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_MikroViusSynth PUBLIC
    ABDShared::SynthEngines
    ABDShared::SynthCore
    ABDShared::DspCore
    ABDShared::DspEffects
)

# ==============================================================================
# TrDrums — TR-808 / TR-909 / TR Digital drum machines
#   tr808_synth, tr909_synth, tr_digital_synth en una sola libreria
# ==============================================================================
add_library(ABDShared_TrDrumsSynth STATIC
    TrDrums/TrDrumsCore.cpp
    TrDrums/Tr808DspCore.cpp
    TrDrums/Tr808SoundEngine.cpp
    TrDrums/Tr909DspCore.cpp
    TrDrums/Tr909SoundEngine.cpp
    TrDrums/TrDigitalPcmBanks.cpp
    TrDrums/TrDigitalSoundEngine.cpp
    TrDrums/TrP4PcmGenerators.cpp
    TrDrums/TrDrumsRomSampleLoader.cpp
)
add_library(ABDShared::TrDrumsSynth ALIAS ABDShared_TrDrumsSynth)
add_library(abd_trdrums_synth ALIAS ABDShared_TrDrumsSynth)

target_sources(ABDShared_TrDrumsSynth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/TrDrums/TrDrumsCore.h
    ${CMAKE_CURRENT_SOURCE_DIR}/TrDrums/Tr808DspCore.h
    ${CMAKE_CURRENT_SOURCE_DIR}/TrDrums/Tr808SoundEngine.h
    ${CMAKE_CURRENT_SOURCE_DIR}/TrDrums/Tr909DspCore.h
    ${CMAKE_CURRENT_SOURCE_DIR}/TrDrums/Tr909SoundEngine.h
    ${CMAKE_CURRENT_SOURCE_DIR}/TrDrums/TrDigitalP4Policy.h
    ${CMAKE_CURRENT_SOURCE_DIR}/TrDrums/TrDigitalParamKeys.h
    ${CMAKE_CURRENT_SOURCE_DIR}/TrDrums/TrDigitalPcmBanks.h
    ${CMAKE_CURRENT_SOURCE_DIR}/TrDrums/TrDigitalSoundEngine.h
    ${CMAKE_CURRENT_SOURCE_DIR}/TrDrums/TrDrumsRomSampleLoader.h
    ${CMAKE_CURRENT_SOURCE_DIR}/TrDrums/TrDrumsRomSamples.h
    ${CMAKE_CURRENT_SOURCE_DIR}/TrDrums/TrP4PcmGenerators.h
)
target_include_directories(ABDShared_TrDrumsSynth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/TrDrums"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_TrDrumsSynth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_TrDrumsSynth PUBLIC
    ABDShared::SynthEngines
    ABDShared::SynthCore
)

# ==============================================================================
# MC-303 — Roland MC-303 Groovebox Sound Module Engine (mc303_synth)
# ==============================================================================
add_library(ABDShared_Mc303Synth STATIC
    Mc303/Mc303SoundEngine.cpp
    Mc303/Mc303SoundEngineBankPresets.cpp
    Mc303/Mc303SoundEngineParams.cpp
    Mc303/Mc303SoundEngineRender.cpp
    Mc303/Mc303SoundEngineState.cpp
    Mc303/Mc303SoundEngineVoices.cpp
)
add_library(ABDShared::Mc303Synth ALIAS ABDShared_Mc303Synth)
add_library(abd_mc303_synth ALIAS ABDShared_Mc303Synth)

target_sources(ABDShared_Mc303Synth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/Mc303/Mc303Types.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Mc303/Mc303Voice.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Mc303/Mc303SoundEngine.h
)
target_include_directories(ABDShared_Mc303Synth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/Mc303"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_Mc303Synth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_Mc303Synth PUBLIC
    ABDShared::SynthEngines
    ABDShared::StructuredRompler
    ABDShared::SynthCore
    ABDShared::DspCore
    ABDShared::DspEffects
)

# ==============================================================================
# Pro-800 — Behringer Pro-800 / Prophet-600 8-Voice Analog Polysynth (pro800_synth)
# Direct link to ABDPro008/Source/Dsp (Model A - 100% DRY)
# ==============================================================================
set(ABDPRO008_ROOT_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../../../ABDPro008" CACHE PATH "Root path to ABDPro008 repository")
if(EXISTS "${ABDPRO008_ROOT_DIR}/Source/Dsp/Pro008Engine.cpp")
    add_library(ABDShared_Pro008Synth STATIC
        Pro008/Pro008SoundEngine.cpp
        Pro008/Pro008SoundEngineParams.cpp
        ${ABDPRO008_ROOT_DIR}/Source/Dsp/Pro008Voice.cpp
        ${ABDPRO008_ROOT_DIR}/Source/Dsp/Pro008Engine.cpp
        ${ABDPRO008_ROOT_DIR}/Source/Dsp/Pro008EngineMidi.cpp
        ${ABDPRO008_ROOT_DIR}/Source/Dsp/Pro008SysExCodec.cpp
    )
    add_library(ABDShared::Pro008Synth ALIAS ABDShared_Pro008Synth)
    add_library(abd_pro008_synth ALIAS ABDShared_Pro008Synth)

    target_sources(ABDShared_Pro008Synth PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}/Pro008/Pro008SoundEngine.h
    )
    target_include_directories(ABDShared_Pro008Synth PUBLIC
        "${CMAKE_CURRENT_SOURCE_DIR}"
        "${CMAKE_CURRENT_SOURCE_DIR}/Pro008"
        "${CMAKE_CURRENT_SOURCE_DIR}/.."
        "${ABDPRO008_ROOT_DIR}/Source"
        "${ABDPRO008_ROOT_DIR}/Source/Dsp"
    )
    target_compile_features(ABDShared_Pro008Synth PUBLIC cxx_std_20)
    target_link_libraries(ABDShared_Pro008Synth PUBLIC
        ABDShared::SynthEngines
        ABDShared::SynthCore
        ABDShared::DspCore
    )
endif()

# ==============================================================================
# SYSTEM-1m — Roland SYSTEM-1m 4-Voice ACB Semi-Modular Synth (sys1m_synth)
# ==============================================================================
add_library(ABDShared_Sys1mSynth STATIC
    Sys1m/Sys1mVoice.cpp
    Sys1m/Sys1mEngine.cpp
    Sys1m/Sys1mSoundEngine.cpp
    Sys1m/Sys1mSoundEngineParams.cpp
)
add_library(ABDShared::Sys1mSynth ALIAS ABDShared_Sys1mSynth)
add_library(abd_sys1m_synth ALIAS ABDShared_Sys1mSynth)

target_sources(ABDShared_Sys1mSynth PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/Sys1m/Sys1mSoundEngine.h
)
target_include_directories(ABDShared_Sys1mSynth PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${CMAKE_CURRENT_SOURCE_DIR}/Sys1m"
    "${CMAKE_CURRENT_SOURCE_DIR}/.."
)
target_compile_features(ABDShared_Sys1mSynth PUBLIC cxx_std_20)
target_link_libraries(ABDShared_Sys1mSynth PUBLIC
    ABDShared::SynthEngines
    ABDShared::SynthCore
    ABDShared::DspCore
)

# ==============================================================================
# Standalone Tests
# ==============================================================================
option(ABDSHARED_BUILD_SYNTHENGINES_TESTS "Build SynthEngines standalone tests" OFF)
if(ABDSHARED_BUILD_SYNTHENGINES_TESTS)
    add_executable(ABDShared_StructuredRompler_Tests
        Tests/StructuredRomplerTests.cpp
    )
    target_link_libraries(ABDShared_StructuredRompler_Tests PRIVATE ABDShared::StructuredRompler)
    target_compile_features(ABDShared_StructuredRompler_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_StructuredRompler_Tests COMMAND ABDShared_StructuredRompler_Tests)

    add_executable(ABDShared_RomplerWavePool_Tests
        Tests/RomplerWavePoolTests.cpp
    )
    target_link_libraries(ABDShared_RomplerWavePool_Tests PRIVATE ABDShared::StructuredRompler)
    target_compile_features(ABDShared_RomplerWavePool_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_RomplerWavePool_Tests COMMAND ABDShared_RomplerWavePool_Tests)

    add_executable(ABDShared_RomplerRefinement_Tests
        Tests/RomplerRefinementTests.cpp
    )
    target_link_libraries(ABDShared_RomplerRefinement_Tests PRIVATE ABDShared::StructuredRompler)
    target_compile_features(ABDShared_RomplerRefinement_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_RomplerRefinement_Tests COMMAND ABDShared_RomplerRefinement_Tests)

    add_executable(ABDShared_RomplerDspQuality_Tests
        Tests/RomplerDspQualityTests.cpp
    )
    target_link_libraries(ABDShared_RomplerDspQuality_Tests PRIVATE ABDShared::StructuredRompler)
    target_compile_features(ABDShared_RomplerDspQuality_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_RomplerDspQuality_Tests COMMAND ABDShared_RomplerDspQuality_Tests)

    if(TARGET ABDShared_Mcs48Synth)
        add_executable(ABDShared_Mcs48Engine_Tests
            Tests/Mcs48EngineTests.cpp
        )
        target_link_libraries(ABDShared_Mcs48Engine_Tests PRIVATE ABDShared::Mcs48Synth)
        target_compile_features(ABDShared_Mcs48Engine_Tests PRIVATE cxx_std_20)
        add_test(NAME ABDShared_Mcs48Engine_Tests COMMAND ABDShared_Mcs48Engine_Tests)
    endif()

    if(TARGET ABDShared_LinearArithmetic)
        add_executable(ABDShared_La50Engine_Tests
            Tests/La50EngineTests.cpp
        )
        target_link_libraries(ABDShared_La50Engine_Tests PRIVATE ABDShared::LinearArithmetic)
        target_compile_features(ABDShared_La50Engine_Tests PRIVATE cxx_std_20)
        add_test(NAME ABDShared_La50Engine_Tests COMMAND ABDShared_La50Engine_Tests)
    endif()

    if(TARGET ABDShared_Tb303Synth)
        add_executable(ABDShared_Tb303Engine_Tests
            Tests/Tb303SoundEngineTests.cpp
        )
        target_link_libraries(ABDShared_Tb303Engine_Tests PRIVATE ABDShared::Tb303Synth)
        target_compile_features(ABDShared_Tb303Engine_Tests PRIVATE cxx_std_20)
        add_test(NAME ABDShared_Tb303Engine_Tests COMMAND ABDShared_Tb303Engine_Tests)
    endif()

    add_executable(ABDShared_MinMgEngine_Tests
        Tests/MinMgSoundEngineTests.cpp
    )
    target_link_libraries(ABDShared_MinMgEngine_Tests PRIVATE ABDShared::MinMgSynth)
    target_compile_features(ABDShared_MinMgEngine_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_MinMgEngine_Tests COMMAND ABDShared_MinMgEngine_Tests)

    # Benchmark manual (no registrado en ctest): coste por bloque en reposo.
    add_executable(ABDShared_MinMgIdle_Bench
        Tests/MinMgIdleBench.cpp
    )
    target_link_libraries(ABDShared_MinMgIdle_Bench PRIVATE ABDShared::MinMgSynth)
    target_compile_features(ABDShared_MinMgIdle_Bench PRIVATE cxx_std_20)

    add_executable(ABDShared_Tr808Engine_Tests
        Tests/Tr808SoundEngineTests.cpp
    )
    target_link_libraries(ABDShared_Tr808Engine_Tests PRIVATE ABDShared::TrDrumsSynth)
    target_compile_features(ABDShared_Tr808Engine_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_Tr808Engine_Tests COMMAND ABDShared_Tr808Engine_Tests)

    add_executable(ABDShared_Tr909Engine_Tests
        Tests/Tr909SoundEngineTests.cpp
    )
    target_link_libraries(ABDShared_Tr909Engine_Tests PRIVATE ABDShared::TrDrumsSynth)
    target_compile_features(ABDShared_Tr909Engine_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_Tr909Engine_Tests COMMAND ABDShared_Tr909Engine_Tests)

    add_executable(ABDShared_TrDigitalEngine_Tests
        Tests/TrDigitalSoundEngineTests.cpp
    )
    target_link_libraries(ABDShared_TrDigitalEngine_Tests PRIVATE ABDShared::TrDrumsSynth)
    target_compile_features(ABDShared_TrDigitalEngine_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_TrDigitalEngine_Tests COMMAND ABDShared_TrDigitalEngine_Tests)

    add_executable(ABDShared_Mc303Engine_Tests
        Tests/Mc303SoundEngineTests.cpp
    )
    target_link_libraries(ABDShared_Mc303Engine_Tests PRIVATE ABDShared::Mc303Synth ABDShared::Testing)
    target_compile_features(ABDShared_Mc303Engine_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_Mc303Engine_Tests COMMAND ABDShared_Mc303Engine_Tests)

    # Benchmark manual (no registrado en ctest): arranque y memoria a 64 instancias.
    add_executable(ABDShared_TrDigitalBanks_Bench
        Tests/TrDigitalBanksBench.cpp
    )
    target_link_libraries(ABDShared_TrDigitalBanks_Bench PRIVATE ABDShared::TrDrumsSynth)
    target_compile_features(ABDShared_TrDigitalBanks_Bench PRIVATE cxx_std_20)

    # Benchmark manual (no registrado en ctest): coste por bloque en reposo de los
    # tres motores TR, con bloque idle puro y caso mixto de 16 instancias.
    add_executable(ABDShared_TrIdle_Bench
        Tests/TrIdleBench.cpp
    )
    target_link_libraries(ABDShared_TrIdle_Bench PRIVATE ABDShared::TrDrumsSynth)
    target_compile_features(ABDShared_TrIdle_Bench PRIVATE cxx_std_20)

    add_executable(ABDShared_EmaxEngine_Tests
        Tests/EmaxSoundEngineTests.cpp
    )
    target_link_libraries(ABDShared_EmaxEngine_Tests PRIVATE ABDShared::EmaxSynth)
    target_compile_features(ABDShared_EmaxEngine_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_EmaxEngine_Tests COMMAND ABDShared_EmaxEngine_Tests)

    add_executable(ABDShared_EosEngine_Tests
        Tests/EmuEosSoundEngineTests.cpp
    )
    target_link_libraries(ABDShared_EosEngine_Tests PRIVATE ABDShared::EosSynth)
    target_compile_features(ABDShared_EosEngine_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_EosEngine_Tests COMMAND ABDShared_EosEngine_Tests)

    add_executable(ABDShared_EosBankLoader_Tests
        Tests/EmuEosBankLoaderTests.cpp
    )
    target_link_libraries(ABDShared_EosBankLoader_Tests PRIVATE ABDShared::EosSynth)
    target_compile_features(ABDShared_EosBankLoader_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_EosBankLoader_Tests COMMAND ABDShared_EosBankLoader_Tests)

    add_executable(ABDShared_EosFidelity_Tests
        Tests/EmuEosFidelityTests.cpp
    )
    target_link_libraries(ABDShared_EosFidelity_Tests PRIVATE ABDShared::EosSynth)
    target_compile_features(ABDShared_EosFidelity_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_EosFidelity_Tests COMMAND ABDShared_EosFidelity_Tests)

    add_executable(ABDShared_Emulator1Engine_Tests
        Tests/Emulator1SoundEngineTests.cpp
    )
    target_link_libraries(ABDShared_Emulator1Engine_Tests PRIVATE ABDShared::Emulator1Synth)
    target_compile_features(ABDShared_Emulator1Engine_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_Emulator1Engine_Tests COMMAND ABDShared_Emulator1Engine_Tests)

    add_executable(ABDShared_Emulator1BankLoader_Tests
        Tests/Emulator1BankLoaderTests.cpp
    )
    target_link_libraries(ABDShared_Emulator1BankLoader_Tests PRIVATE ABDShared::Emulator1Synth)
    target_compile_features(ABDShared_Emulator1BankLoader_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_Emulator1BankLoader_Tests COMMAND ABDShared_Emulator1BankLoader_Tests)

    add_executable(ABDShared_AkaiS56Equivalence_Tests
        Tests/AkaiS56EquivalenceTests.cpp
    )
    target_link_libraries(ABDShared_AkaiS56Equivalence_Tests PRIVATE ABDShared::AkaiS56Curves)
    target_compile_features(ABDShared_AkaiS56Equivalence_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_AkaiS56Equivalence_Tests COMMAND ABDShared_AkaiS56Equivalence_Tests)

    add_executable(ABDShared_AkaiS56SoundEngine_Tests
        Tests/AkaiS56SoundEngineTests.cpp
    )
    target_link_libraries(ABDShared_AkaiS56SoundEngine_Tests PRIVATE ABDShared::AkaiS56Synth)
    target_compile_features(ABDShared_AkaiS56SoundEngine_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_AkaiS56SoundEngine_Tests COMMAND ABDShared_AkaiS56SoundEngine_Tests)

    add_executable(ABDShared_AkaiS56BankLoader_Tests
        Tests/AkaiS56BankLoaderTests.cpp
    )
    target_link_libraries(ABDShared_AkaiS56BankLoader_Tests PRIVATE ABDShared::AkaiS56Synth)
    target_compile_features(ABDShared_AkaiS56BankLoader_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_AkaiS56BankLoader_Tests COMMAND ABDShared_AkaiS56BankLoader_Tests)

    add_executable(ABDShared_AkaiS56FxProfile_Tests
        Tests/AkaiS56FxProfileTests.cpp
    )
    target_link_libraries(ABDShared_AkaiS56FxProfile_Tests PRIVATE ABDShared::SynthEngines)
    target_compile_features(ABDShared_AkaiS56FxProfile_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_AkaiS56FxProfile_Tests COMMAND ABDShared_AkaiS56FxProfile_Tests)

    add_executable(ABDShared_AkaiS950Curves_Tests
        Tests/AkaiS950CurvesTests.cpp
    )
    target_link_libraries(ABDShared_AkaiS950Curves_Tests PRIVATE ABDShared::AkaiS950Curves)
    target_compile_features(ABDShared_AkaiS950Curves_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_AkaiS950Curves_Tests COMMAND ABDShared_AkaiS950Curves_Tests)

    add_executable(ABDShared_AkaiS950SoundEngine_Tests
        Tests/AkaiS950SoundEngineTests.cpp
    )
    target_link_libraries(ABDShared_AkaiS950SoundEngine_Tests PRIVATE ABDShared::AkaiS950Synth)
    target_compile_features(ABDShared_AkaiS950SoundEngine_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_AkaiS950SoundEngine_Tests COMMAND ABDShared_AkaiS950SoundEngine_Tests)

    add_executable(ABDShared_AkaiS950BankLoader_Tests
        Tests/AkaiS950BankLoaderTests.cpp
    )
    target_link_libraries(ABDShared_AkaiS950BankLoader_Tests PRIVATE ABDShared::AkaiS950Synth)
    target_compile_features(ABDShared_AkaiS950BankLoader_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_AkaiS950BankLoader_Tests COMMAND ABDShared_AkaiS950BankLoader_Tests)

    if(TARGET ABDShared_AkaiS3KSynth)
        add_executable(ABDShared_AkaiS3KEngine_Tests
            Tests/AkaiS3KEngineTests.cpp
        )
        target_link_libraries(ABDShared_AkaiS3KEngine_Tests PRIVATE ABDShared::AkaiS3KSynth)
        target_compile_features(ABDShared_AkaiS3KEngine_Tests PRIVATE cxx_std_20)
        add_test(NAME ABDShared_AkaiS3KEngine_Tests COMMAND ABDShared_AkaiS3KEngine_Tests)

        add_executable(ABDShared_AkaiS3KBankLoader_Tests
            Tests/AkaiS3KBankLoaderTests.cpp
        )
        target_link_libraries(ABDShared_AkaiS3KBankLoader_Tests PRIVATE ABDShared::AkaiS3KSynth)
        target_compile_features(ABDShared_AkaiS3KBankLoader_Tests PRIVATE cxx_std_20)
        add_test(NAME ABDShared_AkaiS3KBankLoader_Tests COMMAND ABDShared_AkaiS3KBankLoader_Tests)

        if(TARGET ABDShared_AkaiZ48Synth)
            add_executable(ABDShared_AkaiZ48Engine_Tests
                Tests/AkaiZ48EngineTests.cpp
            )
            target_link_libraries(ABDShared_AkaiZ48Engine_Tests PRIVATE ABDShared::AkaiZ48Synth)
            target_compile_features(ABDShared_AkaiZ48Engine_Tests PRIVATE cxx_std_20)
            add_test(NAME ABDShared_AkaiZ48Engine_Tests COMMAND ABDShared_AkaiZ48Engine_Tests)

            add_executable(ABDShared_AkaiZ48BankLoader_Tests
                Tests/AkaiZ48BankLoaderTests.cpp
            )
            target_link_libraries(ABDShared_AkaiZ48BankLoader_Tests PRIVATE ABDShared::AkaiZ48Synth)
            target_compile_features(ABDShared_AkaiZ48BankLoader_Tests PRIVATE cxx_std_20)
            add_test(NAME ABDShared_AkaiZ48BankLoader_Tests COMMAND ABDShared_AkaiZ48BankLoader_Tests)
        endif()

        if(TARGET ABDShared_RolandS7xxSynth)
            add_executable(ABDShared_RolandS7xxSoundEngine_Tests
                Tests/RolandS7xxSoundEngineTests.cpp
            )
            target_link_libraries(ABDShared_RolandS7xxSoundEngine_Tests PRIVATE ABDShared::RolandS7xxSynth)
            target_compile_features(ABDShared_RolandS7xxSoundEngine_Tests PRIVATE cxx_std_20)
            add_test(NAME ABDShared_RolandS7xxSoundEngine_Tests COMMAND ABDShared_RolandS7xxSoundEngine_Tests)
        endif()
    endif()
endif()
