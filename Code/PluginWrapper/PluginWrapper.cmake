# ==============================================================================
# ABDShared PluginWrapper (JUCE-free CLAP + clap-wrapper + CHOC + miniaudio + libremidi + VST2)
# ==============================================================================

set(ABDSHARED_PLUGINWRAPPER_DIR "${CMAKE_CURRENT_LIST_DIR}" CACHE INTERNAL "PluginWrapper directory")
get_filename_component(_abd_root_dir "${CMAKE_CURRENT_LIST_DIR}/../.." ABSOLUTE)
set(ABDSHARED_ROOT_DIR "${_abd_root_dir}" CACHE INTERNAL "ABDShared root directory")
set(ABDSHARED_SDKS_DIR "${_abd_root_dir}/SDKs" CACHE INTERNAL "ABDShared SDKs directory")
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
option(ABDSHARED_ENABLE_SANITIZERS "Enable ASan/UBSan in C++ builds" OFF)
if(APPLE)
    if(NOT DEFINED CMAKE_OSX_DEPLOYMENT_TARGET OR "${CMAKE_OSX_DEPLOYMENT_TARGET}" STREQUAL "")
        set(CMAKE_OSX_DEPLOYMENT_TARGET "13.3" CACHE STRING "Minimum macOS deployment target" FORCE)
    endif()
    enable_language(OBJC OBJCXX)
endif()

# 1. CLAP SDK (vendored)
if(NOT TARGET clap)
    set(CLAP_SDK_ROOT "${ABDSHARED_SDKS_DIR}/clap" CACHE PATH "" FORCE)
    add_subdirectory("${CLAP_SDK_ROOT}" "${CMAKE_BINARY_DIR}/_sdks/clap" EXCLUDE_FROM_ALL)
endif()

# 2. clap-wrapper (vendored; on macOS allow CPM fallback only if AudioUnitSDK is not vendored)
if(NOT COMMAND target_add_vst3_wrapper)
    set(CLAP_SDK_ROOT "${ABDSHARED_SDKS_DIR}/clap" CACHE PATH "" FORCE)
    set(VST3_SDK_ROOT "${ABDSHARED_SDKS_DIR}/vst3sdk" CACHE PATH "" FORCE)
    set(CLAP_WRAPPER_DONT_ADD_TARGETS ON CACHE BOOL "" FORCE)
    if(APPLE AND EXISTS "${ABDSHARED_SDKS_DIR}/AudioUnitSDK/src/AudioUnitSDK")
        set(AUDIOUNIT_SDK_ROOT "${ABDSHARED_SDKS_DIR}/AudioUnitSDK" CACHE PATH "" FORCE)
        set(CLAP_WRAPPER_DOWNLOAD_DEPENDENCIES OFF CACHE BOOL "" FORCE)
    elseif(APPLE)
        set(CLAP_WRAPPER_DOWNLOAD_DEPENDENCIES ON CACHE BOOL "" FORCE)
    else()
        set(CLAP_WRAPPER_DOWNLOAD_DEPENDENCIES OFF CACHE BOOL "" FORCE)
    endif()
    set(CLAP_WRAPPER_CXX_STANDARD 20 CACHE STRING "" FORCE)
    add_subdirectory("${ABDSHARED_SDKS_DIR}/clap-wrapper" "${CMAKE_BINARY_DIR}/_sdks/clap-wrapper" EXCLUDE_FROM_ALL)
    if(TARGET clap-wrapper-compile-options AND CMAKE_CXX_COMPILER_ID MATCHES "Clang|GNU")
        target_compile_options(clap-wrapper-compile-options INTERFACE -Wno-error)
        target_compile_definitions(clap-wrapper-compile-options INTERFACE FMT_CONSTEVAL=)
    endif()
endif()

# 3. libremidi (vendored)
if(NOT TARGET libremidi)
    set(LIBREMIDI_NO_BOOST ON CACHE BOOL "" FORCE)
    set(LIBREMIDI_NO_WINUWP ON CACHE BOOL "" FORCE)
    set(LIBREMIDI_NO_WINMIDI ON CACHE BOOL "" FORCE)
    add_subdirectory("${ABDSHARED_SDKS_DIR}/libremidi" "${CMAKE_BINARY_DIR}/_sdks/libremidi" EXCLUDE_FROM_ALL)
    if(MSVC AND TARGET libremidi)
        target_compile_options(libremidi PRIVATE /W0)
    endif()
endif()

# 4. CHOC (header-only)
if(NOT TARGET ABDShared_Choc)
    add_library(ABDShared_Choc INTERFACE)
    target_include_directories(ABDShared_Choc INTERFACE "${ABDSHARED_SDKS_DIR}/choc")
    target_compile_features(ABDShared_Choc INTERFACE cxx_std_20)
    if(WIN32)
        target_link_libraries(ABDShared_Choc INTERFACE ole32 oleaut32 shell32 user32 gdi32 shlwapi)
    elseif(APPLE)
        target_link_libraries(ABDShared_Choc INTERFACE "-framework Cocoa" "-framework WebKit" "-framework CoreServices" "-framework CoreAudio" "-framework CoreMIDI" "-framework AudioToolbox")
    elseif(UNIX)
        find_package(PkgConfig REQUIRED)
        pkg_check_modules(ABD_CHOC_GTK3 REQUIRED IMPORTED_TARGET gtk+-3.0)
        pkg_check_modules(ABD_CHOC_WEBKIT2 REQUIRED IMPORTED_TARGET webkit2gtk-4.1)
        target_link_libraries(ABDShared_Choc INTERFACE PkgConfig::ABD_CHOC_GTK3 PkgConfig::ABD_CHOC_WEBKIT2 pthread dl)
    endif()
endif()

# 5. miniaudio (header-only)
if(NOT TARGET ABDShared_Miniaudio)
    add_library(ABDShared_Miniaudio INTERFACE)
    target_include_directories(ABDShared_Miniaudio INTERFACE "${ABDSHARED_SDKS_DIR}/miniaudio")
endif()

# 6. VST2 SDK (vendored in ABDShared/SDKs/vst2sdk)
if(NOT TARGET ABDShared_Vst2Sdk)
    add_library(ABDShared_Vst2Sdk INTERFACE)
    target_include_directories(ABDShared_Vst2Sdk INTERFACE "${ABDSHARED_SDKS_DIR}/vst2sdk/vstsdk2.4")
endif()

# 7. Core PluginWrapper library (CLAP + CHOC WebView, JUCE-free)
# Compiled as OBJECT so clap_entry and all symbols are always linked into
# CLAP, VST3 (self-contained clap-wrapper), VST2, and Standalone targets.
if(NOT TARGET ABDShared_PluginWrapper)
    add_library(ABDShared_PluginWrapper OBJECT
        "${ABDSHARED_PLUGINWRAPPER_DIR}/BanksWorkspaceSeeder.cpp"
        "${ABDSHARED_PLUGINWRAPPER_DIR}/BanksWorkspaceService.cpp"
        "${ABDSHARED_PLUGINWRAPPER_DIR}/BanksWorkspaceServiceFs.cpp"
        "${ABDSHARED_PLUGINWRAPPER_DIR}/ChocWebViewHost.cpp"
        "${ABDSHARED_PLUGINWRAPPER_DIR}/ClapPluginInstance.cpp"
        "${ABDSHARED_PLUGINWRAPPER_DIR}/ClapPluginAudio.cpp"
        "${ABDSHARED_PLUGINWRAPPER_DIR}/ClapPluginParamsState.cpp"
        "${ABDSHARED_PLUGINWRAPPER_DIR}/ClapPluginGui.cpp"
    )
    add_library(ABDShared::PluginWrapper ALIAS ABDShared_PluginWrapper)
    target_sources(ABDShared_PluginWrapper PUBLIC
        "${ABDSHARED_PLUGINWRAPPER_DIR}/BanksWorkspaceSeeder.h"
        "${ABDSHARED_PLUGINWRAPPER_DIR}/BanksWorkspaceService.h"
        "${ABDSHARED_PLUGINWRAPPER_DIR}/ParamGrouping.h"
        "${ABDSHARED_PLUGINWRAPPER_DIR}/ParamTextCodec.h"
        "${ABDSHARED_PLUGINWRAPPER_DIR}/SpscQueue.h"
    )

    target_include_directories(ABDShared_PluginWrapper PUBLIC
        "${ABDSHARED_ROOT_DIR}/Code"
        "${ABDSHARED_PLUGINWRAPPER_DIR}"
    )
    target_compile_features(ABDShared_PluginWrapper PUBLIC cxx_std_20)
    target_link_libraries(ABDShared_PluginWrapper PUBLIC
        clap
        ABDShared_Choc
    )
    set_target_properties(ABDShared_PluginWrapper PROPERTIES POSITION_INDEPENDENT_CODE ON)
    if(ABDSHARED_ENABLE_SANITIZERS AND NOT MSVC)
        target_compile_options(ABDShared_PluginWrapper PRIVATE -fsanitize=address,undefined -fno-omit-frame-pointer)
    endif()

    # Win32 (VST2 32 bits / V-Machine): choc_DynamicLibrary.h usa
    # /alternatename:choc_LoadLibraryA=LoadLibraryA, que MSVC x86 no resuelve
    # por decoracion __stdcall (_choc_LoadLibraryA@4). Si <windows.h> ya esta
    # incluido, CHOC llama directamente a ::LoadLibraryA sin tocar el SDK.
    if(MSVC AND CMAKE_SIZEOF_VOID_P EQUAL 4)
        target_compile_options(ABDShared_PluginWrapper PRIVATE /FIwindows.h /DNOMINMAX)
    endif()
endif()

# ==============================================================================
# Helper: abd_add_synth_plugin(...)
# Generates CLAP, VST3, VST2 (x64 & Win32), AUv2 (macOS), and Standalone targets
# from a single agnostic DSP + ParamDescriptor + WebUI dist/ injection.
# ==============================================================================
function(abd_add_synth_plugin)
    set(options "")
    set(oneValueArgs
        TARGET
        OUTPUT_NAME
        ENGINE_LIB
        WEBUI_DIST_DIR
        WEBUI_SOURCE_DIR
        BUNDLE_IDENTIFIER
        BUNDLE_VERSION
        VST3_TUID
        AU_MANUFACTURER_NAME
        AU_MANUFACTURER_CODE
        AU_SUBTYPE_CODE
    )
    set(multiValueArgs EXTRA_LIBS)
    cmake_parse_arguments(ABD "${options}" "${oneValueArgs}" "${multiValueArgs}" ${ARGN})

    if(NOT ABD_TARGET)
        message(FATAL_ERROR "abd_add_synth_plugin: TARGET is required")
    endif()
    if(NOT ABD_OUTPUT_NAME)
        set(ABD_OUTPUT_NAME "${ABD_TARGET}")
    endif()
    if(NOT ABD_BUNDLE_VERSION)
        set(ABD_BUNDLE_VERSION "1.0.0")
    endif()
    if(NOT ABD_BUNDLE_IDENTIFIER)
        set(ABD_BUNDLE_IDENTIFIER "com.abdsynths.${ABD_TARGET}")
    endif()

    find_package(Python3 REQUIRED COMPONENTS Interpreter)

    option(ABD_AUTO_BUILD_WEBUI "Automatically run npm run build in WEBUI_SOURCE_DIR before embedding" OFF)
    set(_webui_build_dep "")
    if(ABD_AUTO_BUILD_WEBUI AND ABD_WEBUI_SOURCE_DIR AND EXISTS "${ABD_WEBUI_SOURCE_DIR}/package.json")
        find_program(_abd_npm NAMES npm npm.cmd)
        if(_abd_npm)
            add_custom_target(${ABD_TARGET}_WebUI_Build
                COMMAND "${_abd_npm}" run build
                WORKING_DIRECTORY "${ABD_WEBUI_SOURCE_DIR}"
                COMMENT "Building WebUI for ${ABD_OUTPUT_NAME} (npm run build)"
            )
            set(_webui_build_dep ${ABD_TARGET}_WebUI_Build)
        endif()
    endif()

    # Embed WebUI dist/ into EmbeddedWebResources.gen.cpp
    set(_gen_dir "${CMAKE_CURRENT_BINARY_DIR}/_abd_gen_${ABD_TARGET}")
    set(_res_cpp "${_gen_dir}/EmbeddedWebResources.gen.cpp")

    set(_embed_extra_args "")
    if(ABD_EMBED_EXCLUDE_WASM)
        list(APPEND _embed_extra_args "--exclude-wasm")
    endif()
    file(GLOB_RECURSE _webui_deps CONFIGURE_DEPENDS "${ABD_WEBUI_DIST_DIR}/*")
    add_custom_command(
        OUTPUT "${_res_cpp}"
        COMMAND "${Python3_EXECUTABLE}" "${ABDSHARED_PLUGINWRAPPER_DIR}/embed_resources.py"
                "${ABD_WEBUI_DIST_DIR}" "${_res_cpp}" ${_embed_extra_args}
        DEPENDS "${ABDSHARED_PLUGINWRAPPER_DIR}/embed_resources.py" ${_webui_deps} ${_webui_build_dep}
        COMMENT "Embedding WebUI resources for ${ABD_OUTPUT_NAME}"
        VERBATIM
    )

    add_library(${ABD_TARGET}_EmbeddedWebUI OBJECT "${_res_cpp}")
    target_include_directories(${ABD_TARGET}_EmbeddedWebUI PRIVATE "${ABDSHARED_ROOT_DIR}/Code")
    target_compile_features(${ABD_TARGET}_EmbeddedWebUI PRIVATE cxx_std_20)
    set_target_properties(${ABD_TARGET}_EmbeddedWebUI PROPERTIES POSITION_INDEPENDENT_CODE ON)

    set(_common_libs
        ${ABD_ENGINE_LIB}
        ${ABD_EXTRA_LIBS}
        ${ABD_TARGET}_EmbeddedWebUI
        ABDShared::PluginWrapper
    )

    # --- 1. CLAP Target (.clap) ---
    add_library(${ABD_TARGET}_CLAP MODULE)
    target_link_libraries(${ABD_TARGET}_CLAP PRIVATE ${_common_libs})
    set_target_properties(${ABD_TARGET}_CLAP PROPERTIES
        OUTPUT_NAME "${ABD_OUTPUT_NAME}"
        PREFIX ""
    )
    if(WIN32)
        set_target_properties(${ABD_TARGET}_CLAP PROPERTIES SUFFIX ".clap")
    elseif(APPLE)
        set_target_properties(${ABD_TARGET}_CLAP PROPERTIES BUNDLE TRUE BUNDLE_EXTENSION "clap")
    else()
        set_target_properties(${ABD_TARGET}_CLAP PROPERTIES SUFFIX ".clap")
    endif()

    # --- 2. VST3 Target (.vst3 via clap-wrapper, self-contained) ---
    add_library(${ABD_TARGET}_VST3 MODULE)
    target_link_libraries(${ABD_TARGET}_VST3 PRIVATE ${_common_libs})
    target_add_vst3_wrapper(
        TARGET ${ABD_TARGET}_VST3
        OUTPUT_NAME "${ABD_OUTPUT_NAME}"
        SUPPORTS_ALL_NOTE_EXPRESSIONS FALSE
        SINGLE_PLUGIN_TUID "${ABD_VST3_TUID}"
        BUNDLE_IDENTIFIER "${ABD_BUNDLE_IDENTIFIER}.vst3"
        BUNDLE_VERSION "${ABD_BUNDLE_VERSION}"
    )

    # --- 3. VST2 Target (.dll / .so / .vst via vst2sdk, x64 & Win32) ---
    add_library(${ABD_TARGET}_VST2 MODULE "${ABDSHARED_PLUGINWRAPPER_DIR}/Vst2Wrapper.cpp")
    target_link_libraries(${ABD_TARGET}_VST2 PRIVATE ${_common_libs} ABDShared_Vst2Sdk)
    set_target_properties(${ABD_TARGET}_VST2 PROPERTIES
        OUTPUT_NAME "${ABD_OUTPUT_NAME}"
        PREFIX ""
    )
    if(WIN32)
        set_target_properties(${ABD_TARGET}_VST2 PROPERTIES SUFFIX ".dll")
    elseif(APPLE)
        set_target_properties(${ABD_TARGET}_VST2 PROPERTIES BUNDLE TRUE BUNDLE_EXTENSION "vst")
    endif()

    # MSVC writes the import library and export file (<name>.lib/.exp) next to
    # the DLL. CLAP, VST3 and VST2 share OUTPUT_NAME, so their .exp/.lib clash
    # when Ninja links them in parallel. Give each target its own archive and
    # PDB directory; the final artefacts (.clap, .vst3, .dll, .exe) stay in the
    # build root.
    if(WIN32)
        foreach(_abd_link_target IN ITEMS
                ${ABD_TARGET}_CLAP ${ABD_TARGET}_VST3 ${ABD_TARGET}_VST2)
            set_target_properties(${_abd_link_target} PROPERTIES
                ARCHIVE_OUTPUT_DIRECTORY "${CMAKE_CURRENT_BINARY_DIR}/archive/${_abd_link_target}"
                PDB_OUTPUT_DIRECTORY "${CMAKE_CURRENT_BINARY_DIR}/pdb/${_abd_link_target}")
        endforeach()
    endif()

    # --- 4. AUv2 Target (macOS only via clap-wrapper) ---
    if(APPLE)
        if(NOT ABD_AU_MANUFACTURER_NAME)
            set(ABD_AU_MANUFACTURER_NAME "ABD Synths")
        endif()
        if(NOT ABD_AU_MANUFACTURER_CODE)
            set(ABD_AU_MANUFACTURER_CODE "ABDS")
        endif()
        if(NOT ABD_AU_SUBTYPE_CODE)
            set(ABD_AU_SUBTYPE_CODE "Synt")
        endif()
        add_library(${ABD_TARGET}_AUv2 MODULE)
        target_link_libraries(${ABD_TARGET}_AUv2 PRIVATE ${_common_libs})
        target_add_auv2_wrapper(
            TARGET ${ABD_TARGET}_AUv2
            OUTPUT_NAME "${ABD_OUTPUT_NAME}"
            BUNDLE_IDENTIFIER "${ABD_BUNDLE_IDENTIFIER}.au"
            BUNDLE_VERSION "${ABD_BUNDLE_VERSION}"
            INSTRUMENT_TYPE "aumu"
            MANUFACTURER_NAME "${ABD_AU_MANUFACTURER_NAME}"
            MANUFACTURER_CODE "${ABD_AU_MANUFACTURER_CODE}"
            SUBTYPE_CODE "${ABD_AU_SUBTYPE_CODE}"
        )
    endif()

    # --- 5. Standalone Target (miniaudio + libremidi + CHOC DesktopWindow) ---
    if(WIN32)
        add_executable(${ABD_TARGET}_Standalone WIN32 "${ABDSHARED_PLUGINWRAPPER_DIR}/StandaloneHost.cpp")
    else()
        add_executable(${ABD_TARGET}_Standalone "${ABDSHARED_PLUGINWRAPPER_DIR}/StandaloneHost.cpp")
    endif()
    target_include_directories(${ABD_TARGET}_Standalone PRIVATE
        "${ABDSHARED_SDKS_DIR}/libremidi/include"
    )
    target_link_libraries(${ABD_TARGET}_Standalone PRIVATE
        ${_common_libs}
        ABDShared_Miniaudio
        libremidi
    )
    if(UNIX AND NOT APPLE)
        find_package(PkgConfig REQUIRED)
        pkg_check_modules(ABD_STANDALONE_ALSA QUIET IMPORTED_TARGET alsa)
        if(ABD_STANDALONE_ALSA_FOUND)
            target_link_libraries(${ABD_TARGET}_Standalone PRIVATE PkgConfig::ABD_STANDALONE_ALSA)
        endif()
        target_link_libraries(${ABD_TARGET}_Standalone PRIVATE pthread dl m)
    endif()
    set_target_properties(${ABD_TARGET}_Standalone PROPERTIES OUTPUT_NAME "${ABD_OUTPUT_NAME}")
endfunction()

# ==============================================================================
# Helper: abd_init_dry_project()
# Sets standard C++20, static MSVC runtime, macOS Universal archs, and disables
# JUCE-coupled ABDShared modules for JUCE-free dry/ plugin builds.
# ==============================================================================
macro(abd_init_dry_project)
    if(APPLE AND NOT DEFINED CMAKE_OSX_ARCHITECTURES)
        set(CMAKE_OSX_ARCHITECTURES "x86_64;arm64" CACHE STRING "Build Universal Binary for macOS" FORCE)
    endif()

    set(CMAKE_CXX_STANDARD 20)
    set(CMAKE_CXX_STANDARD_REQUIRED ON)
    set(CMAKE_CXX_EXTENSIONS OFF)
    set(CMAKE_POSITION_INDEPENDENT_CODE ON)
    if(ABDSHARED_ENABLE_SANITIZERS)
        if(MSVC)
            add_compile_options(/fsanitize=address)
        else()
            add_compile_options(-fsanitize=address,undefined -fno-omit-frame-pointer)
            add_link_options(-fsanitize=address,undefined)
        endif()
    endif()

    if(MSVC)
        set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
        foreach(_flag_var CMAKE_CXX_FLAGS CMAKE_CXX_FLAGS_DEBUG CMAKE_CXX_FLAGS_RELEASE CMAKE_CXX_FLAGS_RELWITHDEBINFO CMAKE_CXX_FLAGS_MINSIZEREL CMAKE_C_FLAGS CMAKE_C_FLAGS_DEBUG CMAKE_C_FLAGS_RELEASE CMAKE_C_FLAGS_RELWITHDEBINFO CMAKE_C_FLAGS_MINSIZEREL)
            if(DEFINED ${_flag_var})
                string(REPLACE "/MDd" "/MTd" ${_flag_var} "${${_flag_var}}")
                string(REPLACE "/MD" "/MT" ${_flag_var} "${${_flag_var}}")
            endif()
        endforeach()
    endif()

    set(ABDSHARED_BUILD_AUTOUPDATER OFF CACHE BOOL "" FORCE)
    set(ABDSHARED_BUILD_HARDWAREDRIVERS OFF CACHE BOOL "" FORCE)
    set(ABDSHARED_BUILD_BANKMANAGER OFF CACHE BOOL "" FORCE)
    set(ABDSHARED_BUILD_AUDIOCOMPARATOR OFF CACHE BOOL "" FORCE)
    set(ABDSHARED_BUILD_PLUGINWRAPPER ON CACHE BOOL "" FORCE)
endmacro()
