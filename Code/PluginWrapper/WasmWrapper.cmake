# ==============================================================================
# ABDShared WasmWrapper.cmake — Standard Emscripten AudioWorklet target helper
# ==============================================================================

set(ABDSHARED_WASMWRAPPER_DIR "${CMAKE_CURRENT_LIST_DIR}" CACHE INTERNAL "WasmWrapper directory")

function(abd_add_wasm_plugin)
    set(options "")
    set(oneValueArgs
        TARGET
        OUTPUT_NAME
        ENGINE_LIB
        INITIAL_MEMORY
    )
    set(multiValueArgs
        EXTRA_LIBS
        EXTRA_EXPORTED_FUNCTIONS
    )
    cmake_parse_arguments(ABDW "${options}" "${oneValueArgs}" "${multiValueArgs}" ${ARGN})

    if(NOT ABDW_TARGET)
        message(FATAL_ERROR "abd_add_wasm_plugin: TARGET is required")
    endif()
    if(NOT ABDW_ENGINE_LIB)
        message(FATAL_ERROR "abd_add_wasm_plugin: ENGINE_LIB is required")
    endif()
    if(NOT ABDW_OUTPUT_NAME)
        set(ABDW_OUTPUT_NAME "${ABDW_TARGET}")
    endif()
    if(NOT ABDW_INITIAL_MEMORY)
        set(ABDW_INITIAL_MEMORY "33554432")
    endif()

    set(_base_exports
        "_abd_wasm_create"
        "_abd_wasm_destroy"
        "_abd_wasm_prepare"
        "_abd_wasm_reset"
        "_abd_wasm_process"
        "_abd_wasm_note_on"
        "_abd_wasm_note_off"
        "_abd_wasm_all_notes_off"
        "_abd_wasm_param_count"
        "_abd_wasm_set_param"
        "_abd_wasm_set_param_by_key"
        "_abd_wasm_get_param"
        "_abd_wasm_handle_raw_midi"
        "_abd_wasm_get_state_json"
        "_abd_wasm_get_telemetry_json"
        "_abd_wasm_set_state_json"
        "_abd_wasm_mount_bank"
        "_malloc"
        "_free"
    )
    set(_all_exports ${_base_exports} ${ABDW_EXTRA_EXPORTED_FUNCTIONS})
    list(TRANSFORM _all_exports PREPEND "'")
    list(TRANSFORM _all_exports APPEND "'")
    string(JOIN "," _exports_str ${_all_exports})

    add_executable(${ABDW_TARGET}
        "${ABDSHARED_WASMWRAPPER_DIR}/WasmPluginBridge.cpp"
    )

    target_include_directories(${ABDW_TARGET} PRIVATE
        "${ABDSHARED_WASMWRAPPER_DIR}/.."
        "${ABDSHARED_WASMWRAPPER_DIR}"
    )

    target_link_libraries(${ABDW_TARGET} PRIVATE
        ${ABDW_ENGINE_LIB}
        ${ABDW_EXTRA_LIBS}
    )

    target_compile_definitions(${ABDW_TARGET} PRIVATE
        JUCE_GLOBAL_MODULE_SETTINGS_INCLUDED=1
        JUCE_STANDALONE_APPLICATION=0
        __EMSCRIPTEN__=1
    )

    set_target_properties(${ABDW_TARGET} PROPERTIES
        OUTPUT_NAME "${ABDW_OUTPUT_NAME}"
        SUFFIX ".js"
        LINK_FLAGS "-s WASM=1 -s MALLOC=emmalloc -s ALLOW_MEMORY_GROWTH=1 -s INITIAL_MEMORY=${ABDW_INITIAL_MEMORY} -s FILESYSTEM=0 -s EXPORTED_RUNTIME_METHODS=['ccall','cwrap','getValue','setValue','HEAPF32','HEAPU8'] -s EXPORTED_FUNCTIONS=[${_exports_str}] -O2"
    )
endfunction()
