cmake_minimum_required(VERSION 3.16)
project(SistemaPOS VERSION 0.1.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
  set(CMAKE_BUILD_TYPE Release)
endif()

# ---------------------------------------------------------------------------
# Biblioteca del núcleo (modelos + persistencia + lógica). Se irá ampliando
# en los pasos 2 y 3.
# ---------------------------------------------------------------------------
add_library(sistemapos_core STATIC
  src/Tipos.cpp
  src/Utils.cpp
  src/CSV.cpp
  src/Producto.cpp
  src/Cliente.cpp
  src/Usuario.cpp
  src/Venta.cpp
  src/MovimientoCaja.cpp
  src/CorteCaja.cpp
  src/AjusteInventario.cpp
  src/Nomina.cpp
  src/ConfigNegocio.cpp
  src/Persistencia.cpp
)
target_include_directories(sistemapos_core PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/include)

if(MSVC)
  target_compile_options(sistemapos_core PUBLIC /W4 /utf-8)
else()
  target_compile_options(sistemapos_core PUBLIC -Wall -Wextra -Wpedantic)
endif()

# ---------------------------------------------------------------------------
# Ejecutable principal (se añade en el paso 3 con src/main.cpp)
# ---------------------------------------------------------------------------
if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/src/main.cpp")
  add_executable(sistemapos src/main.cpp)
  target_link_libraries(sistemapos PRIVATE sistemapos_core)
endif()

# ---------------------------------------------------------------------------
# Pruebas
# ---------------------------------------------------------------------------
enable_testing()
add_executable(test_paso1 tests/test_paso1.cpp)
target_link_libraries(test_paso1 PRIVATE sistemapos_core)
add_test(NAME paso1 COMMAND test_paso1)
