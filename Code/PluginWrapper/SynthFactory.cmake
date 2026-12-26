# ==============================================================================
# SynthFactory.cmake — Declarative CMake Factory reading synth.manifest.json +
# Contracts/suite_products.json (Synth Factory v3, Fase F4.1 / F4.3).
# ==============================================================================

function(_abd_json_str_or_empty json_text out_var)
    string(JSON _val ERROR_VARIABLE _err GET "${json_text}" ${ARGN})
    if(_err)
        set(${out_var} "" PARENT_SCOPE)
    else()
        set(${out_var} "${_val}" PARENT_SCOPE)
    endif()
endfunction()

function(abd_read_synth_manifest ROOT_DIR OUT_PREFIX)
    set(_manifest_path "${ROOT_DIR}/synth.manifest.json")
    if(NOT EXISTS "${_manifest_path}")
        message(FATAL_ERROR "abd_read_synth_manifest: missing ${_manifest_path}")
    endif()
    file(READ "${_manifest_path}" _man_json)
    _abd_json_str_or_empty("${_man_json}" _product_id "productId")
    _abd_json_str_or_empty("${_man_json}" _title "brand" "title")
    _abd_json_str_or_empty("${_man_json}" _model_folder "banks" "abdModelFolder")
    _abd_json_str_or_empty("${_man_json}" _factory_bank "banks" "factoryBankId")
    _abd_json_str_or_empty("${_man_json}" _fixture_path "banks" "fixturePath")

    set(_suite_path "${ABDSHARED_ROOT_DIR}/Contracts/suite_products.json")
    if(NOT EXISTS "${_suite_path}")
        get_filename_component(_shared_root "${CMAKE_CURRENT_FUNCTION_LIST_DIR}/../.." ABSOLUTE)
        set(_suite_path "${_shared_root}/Contracts/suite_products.json")
    endif()
    file(READ "${_suite_path}" _suite_json)
    string(JSON _count LENGTH "${_suite_json}" "products")
    set(_bundle_id "com.abdsynths.${_product_id}")
    set(_vst3_tuid "")
    set(_au_subtype "Synt")
    set(_display_name "${_title}")

    math(EXPR _last "${_count} - 1")
    foreach(_idx RANGE 0 ${_last})
        string(JSON _cid GET "${_suite_json}" "products" ${_idx} "productId")
        if(_cid STREQUAL "${_product_id}")
            _abd_json_str_or_empty("${_suite_json}" _bundle_id "products" ${_idx} "bundleId")
            _abd_json_str_or_empty("${_suite_json}" _vst3_tuid "products" ${_idx} "vst3Tuid")
            _abd_json_str_or_empty("${_suite_json}" _au_subtype "products" ${_idx} "auSubtype")
            _abd_json_str_or_empty("${_suite_json}" _display_name "products" ${_idx} "displayName")
            break()
        endif()
    endforeach()

    set(${OUT_PREFIX}_PRODUCT_ID "${_product_id}" PARENT_SCOPE)
    set(${OUT_PREFIX}_TITLE "${_title}" PARENT_SCOPE)
    set(${OUT_PREFIX}_DISPLAY_NAME "${_display_name}" PARENT_SCOPE)
    set(${OUT_PREFIX}_MODEL_FOLDER "${_model_folder}" PARENT_SCOPE)
    set(${OUT_PREFIX}_FACTORY_BANK "${_factory_bank}" PARENT_SCOPE)
    set(${OUT_PREFIX}_FIXTURE_PATH "${_fixture_path}" PARENT_SCOPE)
    set(${OUT_PREFIX}_BUNDLE_ID "${_bundle_id}" PARENT_SCOPE)
    set(${OUT_PREFIX}_VST3_TUID "${_vst3_tuid}" PARENT_SCOPE)
    set(${OUT_PREFIX}_AU_SUBTYPE "${_au_subtype}" PARENT_SCOPE)
endfunction()

function(abd_declare_synth_engine)
    cmake_parse_arguments(ENG "" "TARGET;ROOT_DIR" "SOURCES;LINK_LIBS;COMPILE_DEFS" ${ARGN})
    add_library(${ENG_TARGET} STATIC ${ENG_SOURCES})
    set_target_properties(${ENG_TARGET} PROPERTIES POSITION_INDEPENDENT_CODE ON)
    target_include_directories(${ENG_TARGET} PUBLIC
        "${ENG_ROOT_DIR}/Source"
        "${ABDSHARED_CODE_DIR}"
        "${ABDSHARED_CODE_DIR}/../SDKs/choc"
    )
    if(ENG_COMPILE_DEFS)
        target_compile_definitions(${ENG_TARGET} PRIVATE ${ENG_COMPILE_DEFS})
    endif()
    if(MSVC)
        target_compile_options(${ENG_TARGET} PRIVATE /W4 /wd4324 /permissive- /Zc:__cplusplus /Zc:inline)
    else()
        target_compile_options(${ENG_TARGET} PRIVATE -Wall -Wextra -Wpedantic)
    endif()
    target_link_libraries(${ENG_TARGET} PUBLIC ${ENG_LINK_LIBS})
endfunction()

function(abd_declare_synth_plugin_from_manifest)
    cmake_parse_arguments(PLG "" "TARGET;ROOT_DIR;ENGINE_LIB;VERSION;OUTPUT_NAME;WEBUI_DIST_DIR;WEBUI_SOURCE_DIR" "EXTRA_LIBS" ${ARGN})
    abd_read_synth_manifest("${PLG_ROOT_DIR}" _MAN)
    if(NOT PLG_VERSION)
        set(PLG_VERSION "0.1.0")
    endif()
    if(NOT PLG_OUTPUT_NAME)
        set(PLG_OUTPUT_NAME "${_MAN_TITLE}")
    endif()
    if(NOT PLG_WEBUI_DIST_DIR)
        set(PLG_WEBUI_DIST_DIR "${PLG_ROOT_DIR}/WebUI/dist")
    endif()
    if(NOT PLG_WEBUI_SOURCE_DIR)
        set(PLG_WEBUI_SOURCE_DIR "${PLG_ROOT_DIR}/WebUI")
    endif()

    abd_add_synth_plugin(
        TARGET ${PLG_TARGET}
        OUTPUT_NAME "${PLG_OUTPUT_NAME}"
        ENGINE_LIB ${PLG_ENGINE_LIB}
        WEBUI_DIST_DIR "${PLG_WEBUI_DIST_DIR}"
        WEBUI_SOURCE_DIR "${PLG_WEBUI_SOURCE_DIR}"
        BUNDLE_IDENTIFIER "${_MAN_BUNDLE_ID}"
        BUNDLE_VERSION "${PLG_VERSION}"
        VST3_TUID "${_MAN_VST3_TUID}"
        AU_MANUFACTURER_NAME "ABD Synths"
        AU_MANUFACTURER_CODE "ABDS"
        AU_SUBTYPE_CODE "${_MAN_AU_SUBTYPE}"
        EXTRA_LIBS ${PLG_EXTRA_LIBS}
    )

    set(_rc_path "${PLG_ROOT_DIR}/Assets/icons/${_MAN_PRODUCT_ID}.rc")
    set(_icns_path "${PLG_ROOT_DIR}/Assets/icons/${_MAN_PRODUCT_ID}.icns")
    if(WIN32 AND TARGET ${PLG_TARGET}_Standalone AND EXISTS "${_rc_path}")
        target_sources(${PLG_TARGET}_Standalone PRIVATE "${_rc_path}")
    elseif(APPLE AND TARGET ${PLG_TARGET}_Standalone AND EXISTS "${_icns_path}")
        set_source_files_properties("${_icns_path}" PROPERTIES MACOSX_PACKAGE_LOCATION "Resources")
        target_sources(${PLG_TARGET}_Standalone PRIVATE "${_icns_path}")
        set_target_properties(${PLG_TARGET}_Standalone PROPERTIES MACOSX_BUNDLE_ICON_FILE "${_MAN_PRODUCT_ID}.icns")
    endif()

    if(_MAN_FACTORY_BANK)
        set(_bank_src "${PLG_ROOT_DIR}/${_MAN_FACTORY_BANK}")
        if(NOT EXISTS "${_bank_src}" AND _MAN_FIXTURE_PATH)
            set(_bank_src "${PLG_ROOT_DIR}/${_MAN_FIXTURE_PATH}")
        endif()
        if(EXISTS "${_bank_src}")
            foreach(_tgt IN ITEMS ${PLG_TARGET}_Standalone ${PLG_TARGET}_VST3 ${PLG_TARGET}_CLAP)
                if(TARGET ${_tgt})
                    add_custom_command(TARGET ${_tgt} POST_BUILD
                        COMMAND ${CMAKE_COMMAND} -E make_directory "$<TARGET_FILE_DIR:${_tgt}>/FactoryBanks/${_MAN_MODEL_FOLDER}"
                        COMMAND ${CMAKE_COMMAND} -E copy_if_different "${_bank_src}" "$<TARGET_FILE_DIR:${_tgt}>/FactoryBanks/${_MAN_MODEL_FOLDER}/${_MAN_FACTORY_BANK}"
                        COMMENT "Staging ${_MAN_FACTORY_BANK} sidecar seed next to ${_tgt}"
                    )
                endif()
            endforeach()
        endif()
    endif()
endfunction()

function(abd_add_synth_headless_test)
    cmake_parse_arguments(TST "" "NAME;ROOT_DIR" "SOURCES;LINK_LIBS;COMPILE_DEFS" ${ARGN})
    add_executable(${TST_NAME} ${TST_SOURCES})
    target_include_directories(${TST_NAME} PRIVATE
        "${TST_ROOT_DIR}/Source"
        "${ABDSHARED_CODE_DIR}"
        "${ABDSHARED_CODE_DIR}/../SDKs/choc"
    )
    if(TST_COMPILE_DEFS)
        target_compile_definitions(${TST_NAME} PRIVATE ${TST_COMPILE_DEFS})
    endif()
    if(MSVC)
        target_compile_options(${TST_NAME} PRIVATE /W4 /wd4324 /permissive- /Zc:__cplusplus /Zc:inline)
    endif()
    target_link_libraries(${TST_NAME} PRIVATE ${TST_LINK_LIBS})
    add_test(NAME ${TST_NAME} COMMAND ${TST_NAME})
endfunction()

function(abd_add_synth_tier1_gate)
    cmake_parse_arguments(GATE "" "TARGET;PLUGIN_TARGET;ENGINE_LIB;GOLDEN_FILE" "" ${ARGN})
    add_executable(${GATE_TARGET} "${ABDSHARED_CODE_DIR}/Testing/SynthTier1GateMain.cpp")
    target_include_directories(${GATE_TARGET} PRIVATE
        "${ABDSHARED_CODE_DIR}"
        "${ABDSHARED_CODE_DIR}/../SDKs/choc"
    )
    target_link_libraries(${GATE_TARGET} PRIVATE
        ${GATE_ENGINE_LIB}
        ${GATE_PLUGIN_TARGET}_EmbeddedWebUI
        ABDShared::PluginWrapper
        ABDShared::SynthCore
        ABDShared::Testing
    )
    target_compile_features(${GATE_TARGET} PRIVATE cxx_std_20)
    if(MSVC)
        target_compile_options(${GATE_TARGET} PRIVATE /W4 /wd4324 /permissive- /Zc:__cplusplus /Zc:inline)
    endif()
    if(GATE_GOLDEN_FILE)
        add_test(NAME ${GATE_TARGET} COMMAND ${GATE_TARGET} --golden "${GATE_GOLDEN_FILE}")
    else()
        add_test(NAME ${GATE_TARGET} COMMAND ${GATE_TARGET})
    endif()
endfunction()
