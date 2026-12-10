cmake_minimum_required(VERSION 3.22)
project(ABDShared VERSION 1.0.0 LANGUAGES C CXX)

# Los tests de SynthEngines se registran con add_test(). Sin esto, al configurar
# ABDShared de forma aislada los targets se construyen pero CTest no los ve.
# Desde ABDMCX0X el padre ya lo habia habilitado; llamarlo aqui es inofensivo.
enable_testing()

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

# Entrada principal al árbol nativo C++ de ABDShared
add_subdirectory(Code)
