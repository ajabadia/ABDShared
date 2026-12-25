/**
 * @file synth_new_templates_extras.mjs
 * @brief Plantillas WASM, CI Multi-OS y 4 documentos raíz obligatorios para synth:new.
 */

export function renderExtras(ctx) {
  const wasmCmake = `cmake_minimum_required(VERSION 3.22)
project(${ctx.repoName}_WASM LANGUAGES CXX)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

set(ABDSHARED_CODE_DIR "\${CMAKE_CURRENT_SOURCE_DIR}/../../ABDShared/Code")
set(ABDSHARED_BUILD_SYNTHCORE_TESTS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_SYNTHENGINES_TESTS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_DSPCORE_TESTS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_DSPEFFECTS_TESTS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_HARDWAREDRIVERS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_HARDWAREMIDIDETECT OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_BANKMANAGER OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_PLUGINWRAPPER OFF CACHE BOOL "" FORCE)

add_subdirectory("\${ABDSHARED_CODE_DIR}" "\${CMAKE_BINARY_DIR}/ABDShared_build")
include("\${ABDSHARED_CODE_DIR}/PluginWrapper/WasmWrapper.cmake")
include("\${CMAKE_CURRENT_SOURCE_DIR}/../DspSources.cmake")

add_library(${ctx.productId}_wasm_engine STATIC \${${ctx.upperId}_ADAPTER_SOURCES})
target_include_directories(${ctx.productId}_wasm_engine PUBLIC
    "\${CMAKE_CURRENT_SOURCE_DIR}/../Source"
    "\${ABDSHARED_CODE_DIR}"
    "\${ABDSHARED_CODE_DIR}/../SDKs/choc"
)
target_compile_definitions(${ctx.productId}_wasm_engine PUBLIC __EMSCRIPTEN__=1)
target_compile_options(${ctx.productId}_wasm_engine PRIVATE -ffp-contract=off)
target_link_libraries(${ctx.productId}_wasm_engine PUBLIC ABDShared::SynthCore ABDShared::DspCore ABDShared::DiagnosticProbe)

abd_add_wasm_plugin(
    TARGET ${ctx.productId}_dsp
    OUTPUT_NAME ${ctx.productId}_dsp
    ENGINE_LIB ${ctx.productId}_wasm_engine
    INITIAL_MEMORY 33554432
)
`;

  const wasmBat = [
    '@echo off',
    'setlocal',
    'if defined EMSDK if exist "%EMSDK%\\emsdk_env.bat" call "%EMSDK%\\emsdk_env.bat"',
    'cd /d "%~dp0"',
    'if not exist build_wasm mkdir build_wasm',
    'call emcmake cmake -G Ninja -S . -B build_wasm -DCMAKE_BUILD_TYPE=Release',
    'if errorlevel 1 exit /b 1',
    `cmake --build build_wasm --target ${ctx.productId}_dsp`,
    'if errorlevel 1 exit /b 1',
    'if not exist "..\\WebUI\\src\\wasm" mkdir "..\\WebUI\\src\\wasm"',
    `copy /Y "build_wasm\\${ctx.productId}_dsp.*" "..\\WebUI\\src\\wasm\\" >nul`,
    'echo [OK] WASM built for ' + ctx.repoName,
    '',
  ].join('\r\n');

  const ciYml = `name: ${ctx.repoName} CI
on:
  push:
    branches: [main, master]
  pull_request:
    branches: [main, master]
  workflow_dispatch:
jobs:
  synth-ci:
    uses: ajabadia/ABDShared/.github/workflows/reusable-synth-ci.yml@main
    with:
      synth_repo: ${ctx.repoName}
`;

  const releaseYml = `name: ${ctx.repoName} Release
on:
  push:
    tags:
      - 'v*'
  workflow_dispatch:
    inputs:
      version:
        description: 'Release SemVer (e.g. 0.1.0)'
        required: true
        default: '0.1.0'
jobs:
  synth-release:
    uses: ajabadia/ABDShared/.github/workflows/reusable-synth-release.yml@main
    with:
      synth_repo: ${ctx.repoName}
      product_id: ${ctx.productId}
      version: \${{ github.event.inputs.version || github.ref_name }}
`;

  const readme = `# ${ctx.title}\n\n${ctx.subtitle} — C++20 Zero-JUCE (` + '`CLAP` / `VST3` / `AUv2` / `Standalone` / `WASM`' + `).\n\n## Build\n\n` + '```bat\nbuild.bat\n```\n';
  const changelog = `# Changelog\n\n## [0.1.0] - 2026-12-25\n- Initial Thin-Shell Gold Tier-1 release generated via \`abd-tools synth:new\`.\n`;
  const handoff = `# Handoff — ${ctx.title}\n\n- **Archetype:** \`dedicated_synth\` (\`SynthFactory.cmake\` + \`AudioPatchMailbox\` + \`Tier1Gate\`)\n- **Contract:** \`ABDShared/Contracts/${ctx.parameterSpecId}.json\`\n`;
  const roadmap = `# Roadmap — ${ctx.title}\n\n- [x] Thin-Shell C++20 + WebUI + WASM + CI scaffold\n- [ ] Tune Voice Blueprint & generate \`Tests/fixtures/golden_audio.json\`\n`;

  return { wasmCmake, wasmBat, ciYml, releaseYml, readme, changelog, handoff, roadmap };
}
