#pragma once
// Lectura y escritura de archivos CSV con escritura atómica
// (archivo temporal + renombrado + copia de respaldo .bak).

#include <cstddef>
#include <filesystem>
#include <string>
#include <vector>

namespace pos::csv {

struct Fila {
    std::size_t numeroLinea = 0;  // línea física en el archivo (para diagnósticos)
    std::vector<std::string> campos;
};

// Lee el archivo omitiendo la fila de encabezado y las líneas vacías.
// Si el archivo no existe devuelve un vector vacío (primera ejecución).
std::vector<Fila> leer(const std::filesystem::path& ruta);

// Reescribe el archivo completo de forma atómica. Lanza std::runtime_error
// si no se puede escribir.
void escribirAtomico(const std::filesystem::path& ruta,
                     const std::vector<std::string>& encabezado,
                     const std::vector<std::vector<std::string>>& filas);

// Agrega una fila al final (crea el archivo con su encabezado si no existe).
void anexar(const std::filesystem::path& ruta,
            const std::vector<std::string>& encabezado,
            const std::vector<std::string>& fila);

}  // namespace pos::csv
