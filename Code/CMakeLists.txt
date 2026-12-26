cmake_minimum_required(VERSION 3.22)
project(ABDShared_Code VERSION 1.0.0 LANGUAGES C CXX)

# CTest: include(CTest) define la opcion BUILD_TESTING (ON por defecto) y llama a
# enable_testing(); sin ella los add_test() de los subdirectorios se ignoran y
# `ctest` no ve ningun test, aunque los ejecutables se construyan.
#
# Suites que no entran por defecto, por coste de compilacion o dependencia externa:
#   -DABDSHARED_BUILD_AKAI_S2000_TESTS=ON  -> ABDShared_AkaiS2000Delay_Tests
#   -DABDSHARED_BUILD_DSPEFFECTS_TESTS=ON  -> ABDShared_DspEffects_Tests (6.9k lineas)
#   Scope: Code/Scope/Source/CMakeLists.txt se autoengancha si BUILD_TESTING=ON y
#   find_package(GTest) lo encuentra; sin GTest avisa y no registra ABDScopeUnitTests.
include(CTest)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

# ==============================================================================
# Avisos estrictos para el codigo propio
# ------------------------------------------------------------------------------
# Ahora mismo solo Code/Scope los activaba, asi que DspCore, SynthCore,
# DspEffects y BankManager nunca se compilaban con mas de /W3 y los avisos que
# delatan bugs reales (variable sin inicializar, calculo sin usar) no salian.
#
# Se aplican por ambito de directorio: valen para los targets creados aqui y en
# los subdirectorios, no para los targets del consumidor (ABDAxionikVS crea los
# suyos en su propio CMakeLists). Sin /WX a proposito: los avisos conocidos no
# rompen el build mientras se van cerrando uno a uno.
# ==============================================================================
if(MSVC)
    add_compile_options(/W4 /wd4324 /permissive- /Zc:__cplusplus /Zc:inline)
else()
    add_compile_options(-Wall -Wextra -Wpedantic)
endif()

option(ABDSHARED_ENABLE_SANITIZERS "Enable ASan/UBSan in C++ builds" OFF)
if(ABDSHARED_ENABLE_SANITIZERS)
    if(MSVC)
        add_compile_options(/fsanitize=address)
    else()
        add_compile_options(-fsanitize=address,undefined -fno-omit-frame-pointer)
        add_link_options(-fsanitize=address,undefined)
    endif()
endif()

# ==============================================================================
# nlohmann_json — Detección opcional compartida para HardwareDrivers / MIDI
# ==============================================================================
if(NOT TARGET nlohmann_json::nlohmann_json AND NOT TARGET nlohmann_json)
    find_package(nlohmann_json QUIET)
endif()
if(TARGET nlohmann_json::nlohmann_json)
    set(ABDSHARED_NLOHMANN_TARGET nlohmann_json::nlohmann_json)
elseif(TARGET nlohmann_json)
    set(ABDSHARED_NLOHMANN_TARGET nlohmann_json)
else()
    set(ABDSHARED_NLOHMANN_TARGET "")
endif()

# ==============================================================================
# 1. DspCore Module (Pure C++17/20 Substrate, Header-Only)
# ==============================================================================
add_library(ABDShared_DspCore INTERFACE)
add_library(ABDShared::DspCore ALIAS ABDShared_DspCore)
add_library(abd_dsp_core ALIAS ABDShared_DspCore)

target_include_directories(ABDShared_DspCore INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}
)
target_sources(ABDShared_DspCore INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}/DspCore/DspCem3320Vcf.h
    ${CMAKE_CURRENT_SOURCE_DIR}/DspCore/LatencyCompensator.h
    ${CMAKE_CURRENT_SOURCE_DIR}/DspCore/LegoConcepts.h
    ${CMAKE_CURRENT_SOURCE_DIR}/DspCore/MinimalWavCodec.h
    ${CMAKE_CURRENT_SOURCE_DIR}/DspCore/OversampledOutput2x.h
)
target_compile_features(ABDShared_DspCore INTERFACE cxx_std_17)

option(ABDSHARED_BUILD_DSPCORE_TESTS "Build DspCore standalone tests" OFF)
if(ABDSHARED_BUILD_DSPCORE_TESTS)
    add_executable(ABDShared_DspCore_Tests
        DspCore/DspCoreTests.cpp
    )
    target_link_libraries(ABDShared_DspCore_Tests PRIVATE ABDShared_DspCore)
    target_compile_features(ABDShared_DspCore_Tests PRIVATE cxx_std_17)
endif()

# Audicion offline (WAV) del MoogLadderVCF: barrido de corte y resonancia para
# decidir si la curva de resonancia necesita ajuste. No entra en el build normal.
option(ABDSHARED_BUILD_MOOG_AUDITION "Build offline WAV audition tool for MoogLadderVCF" OFF)
if(ABDSHARED_BUILD_MOOG_AUDITION)
    add_executable(ABDShared_MoogAudition
        DspCore/Tools/MoogAudition.cpp
    )
    target_link_libraries(ABDShared_MoogAudition PRIVATE ABDShared_DspCore)
    target_compile_features(ABDShared_MoogAudition PRIVATE cxx_std_17)
endif()

# ==============================================================================
# 2. SynthCore Module (Pure C++20 Synthesis Primitives, Static Library)
# ==============================================================================
add_library(ABDShared_SynthCore STATIC
    SynthCore/PolyBLEP.cpp
    SynthCore/ADSREnvelope.cpp
    SynthCore/PortamentoGlide.cpp
    SynthCore/LFO.cpp
    SynthCore/OscVcoMinMg.cpp
    SynthCore/OscVcoMinMgTiming.cpp
    SynthCore/OscVcoMinMgShaper.cpp
    SynthCore/OscVcoMinMgRender.cpp
    SynthCore/Arpeggiator.cpp
    SynthCore/GrooveArpeggiator.cpp
    SynthCore/GrooveArpeggiatorInput.cpp
    SynthCore/GrooveArpeggiatorPatterns.cpp
    SynthCore/ControlSequencer.cpp
    SynthCore/ModSequencer.cpp
    SynthCore/MultiStageEnvelope.cpp
    SynthCore/VoxWaveOscillator.cpp
    SynthCore/DwgsOscillator.cpp
    SynthCore/ChordEngine.cpp
    SynthCore/LfoAnalog.cpp
    SynthCore/EnvelopeAnalog.cpp
    SynthCore/DriftEngine.cpp
    SynthCore/HardwareProfileHydrator.cpp
    SynthCore/VirusArpPatterns.cpp
    SynthCore/VirusSpectralWavetables.cpp
)
add_library(ABDShared::SynthCore ALIAS ABDShared_SynthCore)
add_library(abd_synth_core ALIAS ABDShared_SynthCore)

target_include_directories(ABDShared_SynthCore PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}
)
target_compile_features(ABDShared_SynthCore PUBLIC cxx_std_20)

# Cabeceras header-only del modulo: API publica. PUBLIC las registra en el target y
# las propaga a los consumidores (INTERFACE_SOURCES); no compilan nada. El #include
# ya funcionaba por target_include_directories, pero PRIVATE las dejaria fuera del IDE
# de los consumidores.
target_sources(ABDShared_SynthCore PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/EngineTypes.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/FlatParamStore.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/LinearSmoother.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/GrooveArpeggiator.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/ChordEngine.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/JunoLfoProfile.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/JunoDcoLfoDepth.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/StickPlayer.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/VelocitySensitivityCurves.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/Envelope5Stage.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/RolandRomLuts.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/SemanticRoleHash.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/MiniJsonParser.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/HardwareProfileContract.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/HardwareProfileHydrator.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/DiagnosticSignalProbe.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/VirusArpPatterns.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/VirusSpectralWavetables.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/CalibrationParam.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/MidiChannelFilter.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/MidiClockEmitter.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/MidiModDecimator.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/MidiMonitorRingBuffer.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/NrpnCodec.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/ParameterRandomizer.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/PatchController.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/PolyVoiceAssembler.h
    ${CMAKE_CURRENT_SOURCE_DIR}/SynthCore/TuningManager.h
)

# 2b. DiagnosticProbe Module (Aseptic 440 Hz Signal Probe, Pure C++20, Header-Only)
add_library(ABDShared_DiagnosticProbe INTERFACE)
add_library(ABDShared::DiagnosticProbe ALIAS ABDShared_DiagnosticProbe)
target_include_directories(ABDShared_DiagnosticProbe INTERFACE ${CMAKE_CURRENT_SOURCE_DIR})
target_sources(ABDShared_DiagnosticProbe INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}/DiagnosticProbe/DiagnosticSignalProbe.h
)
target_compile_features(ABDShared_DiagnosticProbe INTERFACE cxx_std_20)

option(ABDSHARED_BUILD_SYNTHCORE_TESTS "Build SynthCore standalone tests" OFF)
if(ABDSHARED_BUILD_SYNTHCORE_TESTS)
    add_executable(ABDShared_SynthCore_Tests
        SynthCore/SynthCoreTests.cpp
    )
    target_link_libraries(ABDShared_SynthCore_Tests PRIVATE ABDShared_SynthCore)
    target_compile_features(ABDShared_SynthCore_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_SynthCore_Tests COMMAND ABDShared_SynthCore_Tests)

    add_executable(ABDShared_LegoEmbedded_Tests
        SynthCore/tests/LegoEmbeddedSmoke.cpp
    )
    target_link_libraries(ABDShared_LegoEmbedded_Tests PRIVATE ABDShared::DspCore)
    target_include_directories(ABDShared_LegoEmbedded_Tests PRIVATE ${CMAKE_CURRENT_SOURCE_DIR})
    target_compile_definitions(ABDShared_LegoEmbedded_Tests PRIVATE
        ABD_EMBEDDED_FLOAT32=1
        ABD_EMBEDDED_STATIC=1
    )
    target_compile_options(ABDShared_LegoEmbedded_Tests PRIVATE
        $<$<CXX_COMPILER_ID:MSVC>:/GR- /EHs-c->
        $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-fno-exceptions -fno-rtti>
    )
    target_compile_features(ABDShared_LegoEmbedded_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_LegoEmbedded_Tests COMMAND ABDShared_LegoEmbedded_Tests)
endif()

# ==============================================================================
# 3. DspEffects Module (Pure C++20 Analogue/FX Algorithms, Header-Only)
# ==============================================================================
add_library(ABDShared_DspEffects INTERFACE)
add_library(ABDShared::DspEffects ALIAS ABDShared_DspEffects)
add_library(abd_dsp_effects ALIAS ABDShared_DspEffects)

target_include_directories(ABDShared_DspEffects INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}
)
target_sources(ABDShared_DspEffects INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}/DspEffects/DspVocoder16Band.h
)
target_compile_features(ABDShared_DspEffects INTERFACE cxx_std_20)
target_link_libraries(ABDShared_DspEffects INTERFACE ABDShared::DspCore)

option(ABDSHARED_BUILD_DSPEFFECTS_TESTS "Build DspEffects standalone tests" OFF)
if(ABDSHARED_BUILD_DSPEFFECTS_TESTS)
    add_executable(ABDShared_DspEffects_Tests
        DspEffects/DspEffectsTests.cpp
        DspEffects/PolymorphicFxChassis.cpp
        DspEffects/PolymorphicFxChassisProcess.cpp
        DspEffects/PolymorphicFxChassisParams.cpp
        DspEffects/PolymorphicFxChassisJson.cpp
    )
    target_link_libraries(ABDShared_DspEffects_Tests PRIVATE ABDShared_DspEffects)
    target_compile_features(ABDShared_DspEffects_Tests PRIVATE cxx_std_20)

    if(WIN32)
        if(MSVC)
            target_link_options(ABDShared_DspEffects_Tests PRIVATE /STACK:16777216)
        else()
            target_link_options(ABDShared_DspEffects_Tests PRIVATE "-Wl,--stack,16777216")
        endif()
    endif()

    # Dominio L7A1045 (S2000): suite propia, sin tocar la suite general.
endif()

# Dominio L7A1045 (S2000): suite propia e independiente del coste de compilacion
# de la suite general de DspEffects, con su propia opcion (OFF por defecto, como
# el resto de suites). Entra en ctest con -DABDSHARED_BUILD_AKAI_S2000_TESTS=ON.
option(ABDSHARED_BUILD_AKAI_S2000_TESTS "Build Akai S2000 delay standalone tests" OFF)
if(ABDSHARED_BUILD_AKAI_S2000_TESTS)
    add_executable(ABDShared_AkaiS2000Delay_Tests
        DspEffects/DspAkaiS2000DelayTests.cpp
    )
    target_link_libraries(ABDShared_AkaiS2000Delay_Tests PRIVATE ABDShared::DspEffects)
    target_compile_features(ABDShared_AkaiS2000Delay_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_AkaiS2000Delay_Tests COMMAND ABDShared_AkaiS2000Delay_Tests)
endif()

# ==============================================================================
# 4. LutDSP Module (SIMD Table Evaluator & Analogue Filter Model, Header-Only)
# ==============================================================================
add_library(ABDShared_LutDSP INTERFACE)
add_library(ABDShared::LutDSP ALIAS ABDShared_LutDSP)
add_library(abd_lut_dsp ALIAS ABDShared_LutDSP)

target_include_directories(ABDShared_LutDSP INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}
)
target_link_libraries(ABDShared_LutDSP INTERFACE ABDShared::DspCore)

option(ABDSHARED_BUILD_LUTDSP_TESTS "Build LutDSP standalone tests" OFF)
if(ABDSHARED_BUILD_LUTDSP_TESTS)
    add_executable(ABDShared_LutDSP_Tests
        LutDSP/LutDSPTests.cpp
    )
    target_link_libraries(ABDShared_LutDSP_Tests PRIVATE ABDShared_LutDSP)
    target_compile_features(ABDShared_LutDSP_Tests PRIVATE cxx_std_17)
endif()

# ==============================================================================
# 5. AutoUpdater Module (Pure C++20, JUCE-free, WinHTTP/POSIX + CHOC JSON)
# ==============================================================================
option(ABDSHARED_BUILD_AUTOUPDATER "Build AutoUpdater module (JUCE-free)" ON)
if(ABDSHARED_BUILD_AUTOUPDATER AND NOT EMSCRIPTEN)
    add_library(ABDShared_AutoUpdater STATIC
        AutoUpdater/AutoUpdater.cpp
    )
    add_library(ABDShared::AutoUpdater ALIAS ABDShared_AutoUpdater)
    add_library(abd_autoupdater ALIAS ABDShared_AutoUpdater)

    target_include_directories(ABDShared_AutoUpdater PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}
        ${CMAKE_CURRENT_SOURCE_DIR}/../SDKs/choc
    )
    target_compile_features(ABDShared_AutoUpdater PUBLIC cxx_std_20)
    if(WIN32)
        target_link_libraries(ABDShared_AutoUpdater PUBLIC winhttp shell32)
    elseif(UNIX AND NOT APPLE)
        target_link_libraries(ABDShared_AutoUpdater PUBLIC pthread)
    endif()
endif()

# ==============================================================================
# 6. HardwareDrivers Module (Pure C++20 SysEx / MIDI Learn / Transport)
# ==============================================================================
option(ABDSHARED_BUILD_HARDWAREDRIVERS "Build HardwareDrivers module" ON)
if(ABDSHARED_BUILD_HARDWAREDRIVERS)
    add_library(ABDShared_HardwareDrivers STATIC
        HardwareDrivers/SysExCodec.cpp
        HardwareDrivers/CasioNibbleCodec.cpp
    )
    add_library(ABDShared::HardwareDrivers ALIAS ABDShared_HardwareDrivers)
    add_library(abd_hardware_drivers ALIAS ABDShared_HardwareDrivers)

    target_sources(ABDShared_HardwareDrivers PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/CasioNibbleCodec.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/HardwareMidiTransport.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/MidiLearnCore.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/RoutingValidator.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/SysExCodec.h
    )

    target_include_directories(ABDShared_HardwareDrivers PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}
    )
    target_compile_features(ABDShared_HardwareDrivers PUBLIC cxx_std_20)

    if(ABDSHARED_NLOHMANN_TARGET)
        target_link_libraries(ABDShared_HardwareDrivers PUBLIC ${ABDSHARED_NLOHMANN_TARGET})
    endif()
endif()

# ==============================================================================
# 7. BankManager Module (Pure C++20 Preset Migration & Randomizer)
# ==============================================================================
option(ABDSHARED_BUILD_BANKMANAGER "Build BankManager core module" ON)
if(ABDSHARED_BUILD_BANKMANAGER OR ABDSHAREDCODE_BUILD_BANKMANAGER)
    add_library(ABDShared_BankManagerCore INTERFACE)
    add_library(ABDShared::BankManagerCore ALIAS ABDShared_BankManagerCore)
    add_library(abd_bank_manager_core ALIAS ABDShared_BankManagerCore)

    target_include_directories(ABDShared_BankManagerCore INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}
    )
    target_sources(ABDShared_BankManagerCore INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}/BankManager/PresetMigration.h
        ${CMAKE_CURRENT_SOURCE_DIR}/BankManager/PresetRandomizer.h
    )
    target_compile_features(ABDShared_BankManagerCore INTERFACE cxx_std_20)
endif()

# ==============================================================================
# 8. WebView2Bridge Module (Deprecated JUCE bridge — only ABDAudioLab legacy host)
# ==============================================================================
option(ABDSHARED_ENABLE_LEGACY_WEBVIEW2_BRIDGE "Enable deprecated JUCE WebView2Bridge (ABDAudioLab legacy host only)" OFF)
if(ABDSHARED_ENABLE_LEGACY_WEBVIEW2_BRIDGE AND NOT EMSCRIPTEN)
    add_library(ABDShared_WebView2Bridge INTERFACE)
    add_library(ABDShared::WebView2Bridge ALIAS ABDShared_WebView2Bridge)
    add_library(abd_webview2_bridge ALIAS ABDShared_WebView2Bridge)

    target_include_directories(ABDShared_WebView2Bridge INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}
    )
    # Los cuatro ficheros JUCE son INTERFACE porque el editor de cada sinte los
    # compila en su propio target: el componente base viaja con sus includes.
    # Quitarlos de aqui deja a los plugins sin cabecera y sin
    # WebView2ResourceProvider.cpp, que es un fallo de enlace, no de estilo.
    target_sources(ABDShared_WebView2Bridge INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}/WebView2Bridge/CalibrationBridgeDispatch.h
        ${CMAKE_CURRENT_SOURCE_DIR}/WebView2Bridge/ColdStartWatch.h
        ${CMAKE_CURRENT_SOURCE_DIR}/WebView2Bridge/JuceWebView2Component.h
        ${CMAKE_CURRENT_SOURCE_DIR}/WebView2Bridge/WebView2UserDataFolder.h
        ${CMAKE_CURRENT_SOURCE_DIR}/WebView2Bridge/WebView2ResourceProvider.h
        ${CMAKE_CURRENT_SOURCE_DIR}/WebView2Bridge/WebView2ResourceProvider.cpp
    )
    target_compile_features(ABDShared_WebView2Bridge INTERFACE cxx_std_20)

    if(TARGET juce::juce_core)
        target_link_libraries(ABDShared_WebView2Bridge INTERFACE
            juce::juce_core
            juce::juce_gui_extra
        )
    endif()
endif()

# ==============================================================================
# 9. Scope Module (Real-time telemetry, SpscRingBuffer, WebUI bridge)
# ==============================================================================
if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/Scope/CMakeLists.txt")
    add_subdirectory(Scope)

    add_library(ABDShared::ScopeCoreHeaders ALIAS ABDScopeCoreHeaders)
    add_library(ABDShared::ScopeCore ALIAS ABDScopeCore)
    add_library(abd_scope_core ALIAS ABDScopeCore)
endif()

# ==============================================================================
# 12. HardwareMidiDetect Module (Pure C++20 Hardware Contracts & LibreMIDI Backend)
# ==============================================================================
if(NOT EMSCRIPTEN)
    add_library(ABDShared_HardwareMidiDetect INTERFACE)
    add_library(ABDShared::HardwareMidiDetect ALIAS ABDShared_HardwareMidiDetect)
    add_library(abd_hardware_midi_detect ALIAS ABDShared_HardwareMidiDetect)

    target_include_directories(ABDShared_HardwareMidiDetect INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect
        ${CMAKE_CURRENT_SOURCE_DIR}
    )

    target_sources(ABDShared_HardwareMidiDetect INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/HardwareContract.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/MidiHardwareBackend.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/LibreMidiHardwareBackend.h
    )

    target_compile_features(ABDShared_HardwareMidiDetect INTERFACE cxx_std_20)

    if(ABDSHARED_NLOHMANN_TARGET)
        target_link_libraries(ABDShared_HardwareMidiDetect INTERFACE ${ABDSHARED_NLOHMANN_TARGET})
    endif()
endif()

# ==============================================================================
# 14. SynthEngines Module (ISoundEngine, TrackModRouter & StructuredRompler)
# ==============================================================================
if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/SynthEngines/CMakeLists.txt")
    add_subdirectory(SynthEngines)
endif()

# ==============================================================================
# 15. PluginWrapper Module (CLAP + clap-wrapper + CHOC + miniaudio)
# ==============================================================================
option(ABDSHARED_BUILD_PLUGINWRAPPER "Build PluginWrapper (CLAP + clap-wrapper + CHOC + miniaudio)" OFF)
if(ABDSHARED_BUILD_PLUGINWRAPPER AND NOT EMSCRIPTEN)
    include("${CMAKE_CURRENT_LIST_DIR}/PluginWrapper/PluginWrapper.cmake")
endif()

# ==============================================================================
# 16. Testing Module (RT Allocation Guard, Benchmark & VST3 Contract)
# ==============================================================================
add_library(ABDShared_Testing INTERFACE)
add_library(ABDShared::Testing ALIAS ABDShared_Testing)
add_library(abd_testing ALIAS ABDShared_Testing)

target_include_directories(ABDShared_Testing INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}
)
target_sources(ABDShared_Testing INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}/Testing/ClapComplianceValidator.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Testing/GoldenAudioRegression.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Testing/RtAllocationGuard.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Testing/ProcessBlockBenchmarkRunner.h
    ${CMAKE_CURRENT_SOURCE_DIR}/Testing/Vst3DiskContractTest.h
)
target_compile_features(ABDShared_Testing INTERFACE cxx_std_20)

option(ABDSHARED_BUILD_P4CORE_TESTS "Build Phase 4 core promotion unit tests" OFF)
if(ABDSHARED_BUILD_P4CORE_TESTS)
    add_executable(ABDShared_P4Core_Tests
        tests/P4CoreTests.cpp
        PluginWrapper/WasmPluginBridge.cpp
    )
    target_link_libraries(ABDShared_P4Core_Tests PRIVATE
        ABDShared::DspCore
        ABDShared::DspEffects
        ABDShared::HardwareDrivers
        ABDShared::SynthCore
        ABDShared::Testing
    )
    target_compile_features(ABDShared_P4Core_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_P4Core_Tests COMMAND ABDShared_P4Core_Tests)
endif()

option(ABDSHARED_BUILD_BANKS_WORKSPACE_TESTS "Build BanksWorkspaceService unit tests" OFF)
if(ABDSHARED_BUILD_BANKS_WORKSPACE_TESTS OR ABDSHARED_BUILD_P4CORE_TESTS)
    add_executable(ABDShared_BanksWorkspace_Tests
        tests/BanksWorkspaceServiceTests.cpp
        PluginWrapper/BanksWorkspaceService.cpp
        PluginWrapper/BanksWorkspaceServiceFs.cpp
        PluginWrapper/BanksWorkspaceSeeder.cpp
    )
    target_include_directories(ABDShared_BanksWorkspace_Tests PRIVATE
        ${CMAKE_CURRENT_SOURCE_DIR}
    )
    target_compile_features(ABDShared_BanksWorkspace_Tests PRIVATE cxx_std_20)
    if(WIN32)
        target_link_libraries(ABDShared_BanksWorkspace_Tests PRIVATE ole32 shell32)
    endif()
    add_test(NAME ABDShared_BanksWorkspace_Tests COMMAND ABDShared_BanksWorkspace_Tests)
endif()

option(ABDSHARED_BUILD_PLUGINWRAPPER_TESTS "Build ClapPluginInstance Tier-1 unit tests" OFF)
if(ABDSHARED_BUILD_PLUGINWRAPPER_TESTS AND NOT EMSCRIPTEN)
    set(ABDSHARED_BUILD_PLUGINWRAPPER ON CACHE BOOL "" FORCE)
    include("${CMAKE_CURRENT_LIST_DIR}/PluginWrapper/PluginWrapper.cmake")
    add_executable(ABDShared_PluginWrapper_Tests
        PluginWrapper/tests/ClapPluginInstanceTests.cpp
        $<TARGET_OBJECTS:ABDShared_PluginWrapper>
    )
    target_link_libraries(ABDShared_PluginWrapper_Tests PRIVATE
        clap
        ABDShared_Choc
        ABDShared::SynthCore
    )
    target_include_directories(ABDShared_PluginWrapper_Tests PRIVATE ${CMAKE_CURRENT_SOURCE_DIR})
    target_compile_features(ABDShared_PluginWrapper_Tests PRIVATE cxx_std_20)
    add_test(NAME ABDShared_PluginWrapper_Tests COMMAND ABDShared_PluginWrapper_Tests)
endif()
