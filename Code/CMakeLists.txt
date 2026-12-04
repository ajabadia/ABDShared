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
# 1. DspCore Module (JUCE-free Substrate, C++17/20, Header-Only)
# ==============================================================================
add_library(ABDShared_DspCore INTERFACE)
add_library(ABDShared::DspCore ALIAS ABDShared_DspCore)
add_library(abd_dsp_core ALIAS ABDShared_DspCore)

target_include_directories(ABDShared_DspCore INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}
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
# 2. SynthCore Module (JUCE-free Synthesis Primitives, C++20, Static Library)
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
)

# 2b. DiagnosticProbe Module (Aseptic 440 Hz Signal Probe, JUCE-free, Header-Only)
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
endif()

# ==============================================================================
# 3. DspEffects Module (JUCE-free 56 Analogue/FX Algorithms, C++20, Header-Only)
# ==============================================================================
add_library(ABDShared_DspEffects INTERFACE)
add_library(ABDShared::DspEffects ALIAS ABDShared_DspEffects)
add_library(abd_dsp_effects ALIAS ABDShared_DspEffects)

target_include_directories(ABDShared_DspEffects INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}
)
target_compile_features(ABDShared_DspEffects INTERFACE cxx_std_20)
target_link_libraries(ABDShared_DspEffects INTERFACE ABDShared::DspCore)

option(ABDSHARED_BUILD_DSPEFFECTS_TESTS "Build DspEffects standalone tests" OFF)
if(ABDSHARED_BUILD_DSPEFFECTS_TESTS)
    add_executable(ABDShared_DspEffects_Tests
        DspEffects/DspEffectsTests.cpp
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
# 5. AutoUpdater Module (JUCE-dependent, Background Releases Checker)
# ==============================================================================
option(ABDSHARED_BUILD_AUTOUPDATER "Build AutoUpdater module" ON)
if(ABDSHARED_BUILD_AUTOUPDATER AND NOT EMSCRIPTEN)
    add_library(ABDShared_AutoUpdater STATIC
        AutoUpdater/AutoUpdater.cpp
    )
    add_library(ABDShared::AutoUpdater ALIAS ABDShared_AutoUpdater)
    add_library(abd_autoupdater ALIAS ABDShared_AutoUpdater)

    target_include_directories(ABDShared_AutoUpdater PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}
    )
    target_compile_features(ABDShared_AutoUpdater PUBLIC cxx_std_20)

    if(TARGET juce::juce_core)
        target_link_libraries(ABDShared_AutoUpdater PUBLIC
            juce::juce_core
            juce::juce_events
        )
    elseif(TARGET juce_core)
        target_link_libraries(ABDShared_AutoUpdater PUBLIC
            juce_core
            juce_events
        )
    endif()
endif()

# ==============================================================================
# 6. HardwareDrivers Module (SysEx / NRPN / Hardware Codecs)
# ==============================================================================
option(ABDSHARED_BUILD_HARDWAREDRIVERS "Build HardwareDrivers module" ON)
if(ABDSHARED_BUILD_HARDWAREDRIVERS)
    add_library(ABDShared_HardwareDrivers STATIC
        HardwareDrivers/SysExCodec.cpp
        HardwareDrivers/NRPNParser.cpp
        HardwareDrivers/CasioNibbleCodec.cpp
        HardwareDrivers/FskAudioModem.cpp
        HardwareDrivers/JunoTapeModem.cpp
    )
    add_library(ABDShared::HardwareDrivers ALIAS ABDShared_HardwareDrivers)
    add_library(abd_hardware_drivers ALIAS ABDShared_HardwareDrivers)

    target_sources(ABDShared_HardwareDrivers PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/AiraSysExController.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/CasioCzVirtualController.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/CasioNibbleCodec.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/FskAudioModem.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/HardwareController.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/JunoTapeModem.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/MidiCcController.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/MidiLearnManager.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/NRPNParser.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/RoutingValidator.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/SysexPresetGenerator.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareDrivers/SysExCodec.h
    )

    target_include_directories(ABDShared_HardwareDrivers PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}
    )
    target_compile_features(ABDShared_HardwareDrivers PUBLIC cxx_std_20)

    if(TARGET juce::juce_core)
        target_link_libraries(ABDShared_HardwareDrivers PUBLIC
            juce::juce_core
            juce::juce_audio_basics
            juce::juce_audio_devices
        )
    elseif(TARGET juce_core)
        target_link_libraries(ABDShared_HardwareDrivers PUBLIC
            juce_core
            juce_audio_basics
            juce_audio_devices
        )
    endif()

    if(ABDSHARED_NLOHMANN_TARGET)
        target_link_libraries(ABDShared_HardwareDrivers PUBLIC ${ABDSHARED_NLOHMANN_TARGET})
    endif()
endif()

# ==============================================================================
# 7. BankManager Module (ValueTree v1, Persistence & Pro800 SysEx Adapter)
# ==============================================================================
option(ABDSHARED_BUILD_BANKMANAGER "Build BankManager embeddable module" OFF)
if(ABDSHARED_BUILD_BANKMANAGER OR ABDSHAREDCODE_BUILD_BANKMANAGER)
    add_library(ABDShared_BankManagerCore INTERFACE)
    add_library(ABDShared::BankManagerCore ALIAS ABDShared_BankManagerCore)
    add_library(abd_bank_manager_core ALIAS ABDShared_BankManagerCore)

    target_include_directories(ABDShared_BankManagerCore INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}
    )

    target_sources(ABDShared_BankManagerCore INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}/BankManager/ABDBankManagerCore.h
        ${CMAKE_CURRENT_SOURCE_DIR}/BankManager/ABDBankManagerCore.cpp
        ${CMAKE_CURRENT_SOURCE_DIR}/BankManager/BankManagerWebViewAdapter.h
        ${CMAKE_CURRENT_SOURCE_DIR}/BankManager/BankManagerWebViewAdapter.cpp
        ${CMAKE_CURRENT_SOURCE_DIR}/BankManager/FactoryContentLoader.h
        ${CMAKE_CURRENT_SOURCE_DIR}/BankManager/FactoryContentLoader.cpp
        ${CMAKE_CURRENT_SOURCE_DIR}/BankManager/Pro800Midi.h
        ${CMAKE_CURRENT_SOURCE_DIR}/BankManager/Pro800Midi.cpp
        ${CMAKE_CURRENT_SOURCE_DIR}/BankManager/HardwareMidiPipe.h
    )

    target_compile_features(ABDShared_BankManagerCore INTERFACE cxx_std_20)

    target_link_libraries(ABDShared_BankManagerCore INTERFACE
        ABDShared::HardwareDrivers
    )

    if(TARGET juce::juce_core)
        target_link_libraries(ABDShared_BankManagerCore INTERFACE
            juce::juce_core
            juce::juce_data_structures
            juce::juce_cryptography
            juce::juce_audio_devices
        )
    elseif(TARGET juce_core)
        target_link_libraries(ABDShared_BankManagerCore INTERFACE
            juce_core
            juce_data_structures
            juce_cryptography
            juce_audio_devices
        )
    endif()
endif()

# ==============================================================================
# 8. WebView2Bridge Module (JuceWebView2Component & ResourceProvider)
# ==============================================================================
if(NOT EMSCRIPTEN)
    add_library(ABDShared_WebView2Bridge INTERFACE)
    add_library(ABDShared::WebView2Bridge ALIAS ABDShared_WebView2Bridge)
    add_library(abd_webview2_bridge ALIAS ABDShared_WebView2Bridge)

    target_include_directories(ABDShared_WebView2Bridge INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}
    )

    target_sources(ABDShared_WebView2Bridge INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}/WebView2Bridge/JuceWebView2Component.h
        ${CMAKE_CURRENT_SOURCE_DIR}/WebView2Bridge/WebView2UserDataFolder.h
        ${CMAKE_CURRENT_SOURCE_DIR}/WebView2Bridge/WebView2ResourceProvider.h
        ${CMAKE_CURRENT_SOURCE_DIR}/WebView2Bridge/WebView2ResourceProvider.cpp
    )

    if(TARGET juce::juce_core)
        target_link_libraries(ABDShared_WebView2Bridge INTERFACE
            juce::juce_core
            juce::juce_gui_extra
        )
    elseif(TARGET juce_core)
        target_link_libraries(ABDShared_WebView2Bridge INTERFACE
            juce_core
            juce_gui_extra
        )
    endif()
endif()

# ==============================================================================
# 9. Scope Module (Real-time telemetry, SpscRingBuffer, WebUI bridge)
# ==============================================================================
if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/Scope/CMakeLists.txt")
    add_subdirectory(Scope)

    # Los targets reales conservan su nombre ABDScope* (Scope/Source/CMakeLists.txt).
    # Estos alias son la superficie publica del modulo: ABDMS2000 y ABDAudioLab
    # enlazan ABDShared::Scope*, nunca los ABDScope*. Sin guardas if(TARGET):
    # Source/CMakeLists.txt crea ambos targets siempre, y un alias sobre un target
    # ausente debe fallar aqui, no degradar a un consumidor sin scope.
    add_library(ABDShared::ScopeCoreHeaders ALIAS ABDScopeCoreHeaders)
    add_library(ABDShared::ScopeCore ALIAS ABDScopeCore)
    add_library(abd_scope_core ALIAS ABDScopeCore)

    # La WebUI embebida solo existe cuando hay JUCE (juce_add_binary_data).
    if(TARGET ABDScopeWebAssets)
        add_library(ABDShared::ScopeWebAssets ALIAS ABDScopeWebAssets)
    endif()
endif()

# ==============================================================================
# 10. AudioComparator Module (Time Alignment & Spectral Cross-Correlation)
# ==============================================================================
option(ABDSHARED_BUILD_AUDIOCOMPARATOR "Build AudioComparator module" ON)
if(ABDSHARED_BUILD_AUDIOCOMPARATOR AND NOT EMSCRIPTEN)
    add_library(ABDShared_AudioComparator STATIC
        AudioComparator/AudioABComparator.cpp
        AudioComparator/AudioABComparator_Alignment.cpp
        AudioComparator/AudioABComparator_Spectral.cpp
        AudioComparator/AudioABVerdictEngine.cpp
    )
    add_library(ABDShared::AudioComparator ALIAS ABDShared_AudioComparator)
    add_library(abd_audio_comparator ALIAS ABDShared_AudioComparator)

    target_sources(ABDShared_AudioComparator PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}/AudioComparator/AudioABComparator.h
        ${CMAKE_CURRENT_SOURCE_DIR}/AudioComparator/AudioABVerdictEngine.h
    )

    target_include_directories(ABDShared_AudioComparator PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}
    )
    target_compile_features(ABDShared_AudioComparator PUBLIC cxx_std_20)

    if(TARGET juce::juce_core)
        target_link_libraries(ABDShared_AudioComparator PUBLIC
            juce::juce_core
            juce::juce_audio_basics
            juce::juce_dsp
        )
    elseif(TARGET juce_core)
        target_link_libraries(ABDShared_AudioComparator PUBLIC
            juce_core
            juce_audio_basics
            juce_dsp
        )
    endif()
endif()

# ==============================================================================
# 11. MidiKeyboard Module (Virtual WebUI Keyboard Bridge)
# ==============================================================================
if(NOT EMSCRIPTEN)
    add_library(ABDShared_MidiKeyboardCpp INTERFACE)
    add_library(ABDShared::MidiKeyboardCpp ALIAS ABDShared_MidiKeyboardCpp)
    add_library(abd_midikeyboard_cpp ALIAS ABDShared_MidiKeyboardCpp)

    target_sources(ABDShared_MidiKeyboardCpp INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}/MidiKeyboard/JuceMidiKeyboardComponent.h
        ${CMAKE_CURRENT_SOURCE_DIR}/MidiKeyboard/MidiKeyboardFloatingWindow.h
        ${CMAKE_CURRENT_SOURCE_DIR}/MidiKeyboard/MidiKeyboardResourceProvider.h
        ${CMAKE_CURRENT_SOURCE_DIR}/MidiKeyboard/MidiKeyboardResourceProvider.cpp
    )

    target_include_directories(ABDShared_MidiKeyboardCpp INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}
    )

    target_link_libraries(ABDShared_MidiKeyboardCpp INTERFACE
        ABDShared::WebView2Bridge
    )

    if(TARGET juce::juce_core)
        target_link_libraries(ABDShared_MidiKeyboardCpp INTERFACE
            juce::juce_core
            juce::juce_audio_basics
            juce::juce_gui_extra
        )
    elseif(TARGET juce_core)
        target_link_libraries(ABDShared_MidiKeyboardCpp INTERFACE
            juce_core
            juce_audio_basics
            juce_gui_extra
        )
    endif()
endif()

# ==============================================================================
# 11b. LcdDisplay Module (Universal Character LCD & Menu State Machine)
# ==============================================================================
if(NOT EMSCRIPTEN)
    add_library(ABDShared_LcdDisplay INTERFACE)
    add_library(ABDShared::LcdDisplay ALIAS ABDShared_LcdDisplay)
    add_library(abd_lcd_display ALIAS ABDShared_LcdDisplay)

    target_include_directories(ABDShared_LcdDisplay INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}
    )

    target_sources(ABDShared_LcdDisplay INTERFACE
        ${CMAKE_CURRENT_SOURCE_DIR}/LcdDisplay/LcdDisplay.h
        ${CMAKE_CURRENT_SOURCE_DIR}/LcdDisplay/LcdMenuManager.h
    )

    if(TARGET juce::juce_gui_basics)
        target_link_libraries(ABDShared_LcdDisplay INTERFACE
            juce::juce_gui_basics
        )
    elseif(TARGET juce_gui_basics)
        target_link_libraries(ABDShared_LcdDisplay INTERFACE
            juce_gui_basics
        )
    endif()
endif()

# ==============================================================================
# 12. HardwareMidiDetect & StudioTopology Modules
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
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/HardwareContractRegistry.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/HardwareContractRegistry.cpp
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/HardwareMidiDetector.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/HardwareMidiDetector.cpp
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/MidiHardwareBackend.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/JuceHardwareMidiPicker.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/HardwareMidiPickerResourceProvider.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/HardwareMidiPickerResourceProvider.cpp
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/MidiEndpointSafetyPolicy.h
        ${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/MidiEndpointSafetyPolicy.cpp
    )

    if(TARGET juce::juce_core)
        target_link_libraries(ABDShared_HardwareMidiDetect INTERFACE
            juce::juce_audio_devices
            juce::juce_gui_extra
            juce::juce_core
        )
    elseif(TARGET juce_core)
        target_link_libraries(ABDShared_HardwareMidiDetect INTERFACE
            juce_audio_devices
            juce_gui_extra
            juce_core
        )
    endif()

    if(ABDSHARED_NLOHMANN_TARGET)
        target_link_libraries(ABDShared_HardwareMidiDetect INTERFACE ${ABDSHARED_NLOHMANN_TARGET})
    endif()

    if(COMMAND juce_add_binary_data)
        file(GLOB HWD_WEB_ASSETS
            "${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/WebUI/index.html"
            "${CMAKE_CURRENT_SOURCE_DIR}/HardwareMidiDetect/WebUI/*.js"
        )
        list(FILTER HWD_WEB_ASSETS EXCLUDE REGEX "/node_modules/")
        if(HWD_WEB_ASSETS)
            juce_add_binary_data(HardwareMidiPickerAssets
                HEADER_NAME "HardwareMidiPickerAssets.h"
                NAMESPACE "HardwareMidiPickerAssets"
                SOURCES ${HWD_WEB_ASSETS}
            )

            target_include_directories(HardwareMidiPickerAssets INTERFACE
                "$<BUILD_INTERFACE:${CMAKE_CURRENT_BINARY_DIR}/juce_binarydata_HardwareMidiPickerAssets/JuceLibraryCode>"
            )
            target_link_libraries(ABDShared_HardwareMidiDetect INTERFACE HardwareMidiPickerAssets)
            add_library(ABDShared::HardwareMidiPickerAssets ALIAS HardwareMidiPickerAssets)
        endif()

        # StudioTopology WebUI Binary Assets
        file(GLOB TOPOLOGY_WEB_ASSETS
            "${CMAKE_CURRENT_SOURCE_DIR}/StudioTopology/resources/index.html"
            "${CMAKE_CURRENT_SOURCE_DIR}/StudioTopology/resources/*.js"
            "${CMAKE_CURRENT_SOURCE_DIR}/StudioTopology/resources/*.css"
        )
        if(TOPOLOGY_WEB_ASSETS)
            juce_add_binary_data(StudioTopologyAssets
                HEADER_NAME "StudioTopologyAssets.h"
                NAMESPACE "StudioTopologyAssets"
                SOURCES ${TOPOLOGY_WEB_ASSETS}
            )

            target_include_directories(StudioTopologyAssets INTERFACE
                "$<BUILD_INTERFACE:${CMAKE_CURRENT_BINARY_DIR}/juce_binarydata_StudioTopologyAssets/JuceLibraryCode>"
            )
            add_library(ABDShared::StudioTopologyAssets ALIAS StudioTopologyAssets)
        endif()
    endif()
endif()


# ==============================================================================
# 13. AudioSecurity Module (SafeSampleLoader, DoS Bomb Defense, C++20)
# ==============================================================================
add_library(ABDShared_AudioSecurity INTERFACE)
add_library(ABDShared::AudioSecurity ALIAS ABDShared_AudioSecurity)
add_library(abd_audio_security ALIAS ABDShared_AudioSecurity)

target_include_directories(ABDShared_AudioSecurity INTERFACE
    ${CMAKE_CURRENT_SOURCE_DIR}
)
target_compile_features(ABDShared_AudioSecurity INTERFACE cxx_std_20)

if(TARGET juce::juce_audio_formats)
    target_link_libraries(ABDShared_AudioSecurity INTERFACE
        juce::juce_audio_formats
        juce::juce_audio_basics
        juce::juce_core
    )
elseif(TARGET juce_audio_formats)
    target_link_libraries(ABDShared_AudioSecurity INTERFACE
        juce_audio_formats
        juce_audio_basics
        juce_core
    )
endif()

option(ABDSHARED_BUILD_AUDIOSECURITY_TESTS "Build AudioSecurity standalone tests" OFF)
if(ABDSHARED_BUILD_AUDIOSECURITY_TESTS)
    add_executable(ABDShared_AudioSecurity_Tests
        AudioSecurity/SafeSampleLoaderTests.cpp
    )
    target_link_libraries(ABDShared_AudioSecurity_Tests PRIVATE ABDShared::AudioSecurity)
    target_compile_features(ABDShared_AudioSecurity_Tests PRIVATE cxx_std_20)
    if(TARGET juce::juce_audio_formats)
        target_link_libraries(ABDShared_AudioSecurity_Tests PRIVATE
            juce::juce_audio_formats
            juce::juce_audio_basics
            juce::juce_core
        )
    elseif(TARGET juce_audio_formats)
        target_link_libraries(ABDShared_AudioSecurity_Tests PRIVATE
            juce_audio_formats
            juce_audio_basics
            juce_core
        )
    endif()
endif()

# ==============================================================================
# 14. SynthEngines Module (ISoundEngine, TrackModRouter & StructuredRompler)
# ==============================================================================
if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/SynthEngines/CMakeLists.txt")
    add_subdirectory(SynthEngines)
endif()
