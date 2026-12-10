cmake_minimum_required(VERSION 3.22)
project(ABDScope VERSION 0.4.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(MSVC)
  add_compile_options(/W4 /wd4324 /permissive- /Zc:__cplusplus /Zc:inline)
else()
  add_compile_options(-Wall -Wextra -Wpedantic -Wconversion -Wshadow)
endif()

add_subdirectory(Source)

# Standalone C++ Smoke Test (MSVC Validation) over the pure DSP/serializer core.
add_executable(ABDScope_CppSmoke Source/tests/StandaloneSmoke.cpp)
target_link_libraries(ABDScope_CppSmoke PRIVATE ABDScopeCoreHeaders)