/**
 * @file synth_new_templates_cmake.mjs
 * @brief Plantillas CMake y tests C++20 headless para abd-tools synth:new.
 */

export function renderCmakeAndTests(ctx) {
  const dspSources = `set(${ctx.upperId}_ADAPTER_SOURCES\n    "\${CMAKE_CURRENT_LIST_DIR}/Source/Plugin/${ctx.className}PluginAdapter.cpp"\n)\n`;
  const rootCmake = `cmake_minimum_required(VERSION 3.22)
project(${ctx.repoName}_Headless VERSION 0.1.0 LANGUAGES CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
enable_testing()
if(NOT ABDSHARED_CODE_DIR)
    set(ABDSHARED_CODE_DIR "\${CMAKE_CURRENT_LIST_DIR}/../ABDShared/Code")
endif()
set(ABDSHARED_BUILD_SYNTHCORE_TESTS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_SYNTHENGINES_TESTS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_DSPCORE_TESTS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_DSPEFFECTS_TESTS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_HARDWAREDRIVERS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_HARDWAREMIDIDETECT OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_BANKMANAGER OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_PLUGINWRAPPER OFF CACHE BOOL "" FORCE)
add_subdirectory("\${ABDSHARED_CODE_DIR}" "\${CMAKE_BINARY_DIR}/ABDShared_build")
include("\${ABDSHARED_CODE_DIR}/PluginWrapper/SynthFactory.cmake")
include("\${CMAKE_CURRENT_LIST_DIR}/DspSources.cmake")
set(_libs ABDShared::SynthCore ABDShared::DspCore ABDShared::DiagnosticProbe ABDShared::Testing)
abd_add_synth_headless_test(NAME ${ctx.repoName}_PluginAdapterTests ROOT_DIR "\${CMAKE_CURRENT_LIST_DIR}" SOURCES Tests/${ctx.className}PluginAdapterTests.cpp \${${ctx.upperId}_ADAPTER_SOURCES} LINK_LIBS \${_libs})
abd_add_synth_headless_test(NAME ${ctx.repoName}_AudioThreadSafetyTests ROOT_DIR "\${CMAKE_CURRENT_LIST_DIR}" SOURCES Tests/${ctx.className}AudioThreadSafetyTests.cpp \${${ctx.upperId}_ADAPTER_SOURCES} LINK_LIBS \${_libs})
`;
  const dryCmake = `cmake_minimum_required(VERSION 3.22)
project(${ctx.repoName} VERSION 0.1.0 LANGUAGES C CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
if(MSVC)
    set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()
if(NOT DEFINED ABDSHARED_CODE_DIR)
    set(ABDSHARED_CODE_DIR "\${CMAKE_CURRENT_LIST_DIR}/../../ABDShared/Code")
endif()
include("\${ABDSHARED_CODE_DIR}/PluginWrapper/PluginWrapper.cmake")
abd_init_dry_project()
add_subdirectory("\${ABDSHARED_CODE_DIR}" "\${CMAKE_BINARY_DIR}/ABDShared_build")
include("\${ABDSHARED_CODE_DIR}/PluginWrapper/SynthFactory.cmake")
get_filename_component(_root "\${CMAKE_CURRENT_LIST_DIR}/.." ABSOLUTE)
include("\${_root}/DspSources.cmake")
abd_declare_synth_engine(TARGET ${ctx.productId}_engine ROOT_DIR "\${_root}" SOURCES \${${ctx.upperId}_ADAPTER_SOURCES} LINK_LIBS ABDShared::SynthCore ABDShared::DspCore ABDShared::DiagnosticProbe ABDShared::PluginWrapper)
abd_declare_synth_plugin_from_manifest(TARGET ${ctx.repoName} ROOT_DIR "\${_root}" ENGINE_LIB ${ctx.productId}_engine VERSION "0.1.0")
enable_testing()
abd_add_synth_tier1_gate(TARGET ${ctx.repoName}_Tier1Gate PLUGIN_TARGET ${ctx.repoName} ENGINE_LIB ${ctx.productId}_engine GOLDEN_FILE "\${_root}/Tests/fixtures/golden_audio.json")
`;
  const adapterTest = `#include "Plugin/${ctx.className}PluginAdapter.h"
#include "Testing/RtAllocationGuard.h"
ABD_INSTALL_GLOBAL_RT_NEW_HOOKS()
#include <array>
#include <cmath>
#include <cstdio>
int main()
{
    int failed = 0;
    auto check = [&](bool c, const char* m) { std::printf("  [%s] %s\\n", c ? "PASS" : "FAIL", m); if (!c) ++failed; };
    auto eng = abd::plugin::createPluginEngine();
    eng->prepare(48000.0, 128);
    check(eng->getParamCount() == 8u, "8 SSOT parameters");
    eng->noteOn(60, 0.9f);
    std::array<float, 128> l {}, r {};
    float pk = 0.0f;
    for (int b = 0; b < 4; ++b) {
        (void)eng->renderBlock(l.data(), r.data(), 128);
        for (float s : l) pk = std::max(pk, std::abs(s));
    }
    check(pk > 0.005f && std::isfinite(pk), "noteOn renders audible finite stereo audio");
    check(eng->handleCustomBridgeCall("mountBankFromFile", R"({"filePath":"../evil.txt"})") == R"({"ok":false})", "rejects path traversal");
    abd::testing::RtAllocationGuard g;
    eng->noteOn(64, 0.8f); (void)eng->renderBlock(l.data(), r.data(), 128); eng->allNotesOff();
    check(g.isZeroAlloc(), "0 RT heap allocations");
    return failed == 0 ? 0 : 1;
}
`;
  const safetyTest = `#include "Plugin/${ctx.className}PluginAdapter.h"
#include <array>
#include <atomic>
#include <cmath>
#include <thread>
int main()
{
    auto eng = abd::plugin::createPluginEngine();
    eng->prepare(48000.0, 128);
    std::atomic<bool> stop { false }; std::atomic<int> bad { 0 };
    std::thread ctrl([&]() {
        for (int i = 0; i < 150; ++i) {
            (void)eng->setParamByKey("cutoffHz", 400.0f + i * 20.0f);
            if ((i % 20) == 0) (void)eng->loadFactoryPreset(i % 8);
            (void)eng->getTelemetryJson();
        }
        stop.store(true);
    });
    std::array<float, 128> l {}, r {};
    while (!stop.load()) {
        eng->noteOn(60, 0.8f); (void)eng->renderBlock(l.data(), r.data(), 128);
        for (int i = 0; i < 128; ++i) if (!std::isfinite(l[i]) || !std::isfinite(r[i])) bad.fetch_add(1);
    }
    ctrl.join();
    return bad.load() == 0 ? 0 : 1;
}
`;
  return { dspSources, rootCmake, dryCmake, adapterTest, safetyTest };
}
