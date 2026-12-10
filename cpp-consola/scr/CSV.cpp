#include "CSV.hpp"

#include <fstream>
#include <stdexcept>
#include <system_error>

#include "Utils.hpp"

namespace fs = std::filesystem;

namespace pos::csv {

std::vector<Fila> leer(const fs::path& ruta) {
    std::vector<Fila> filas;
    std::ifstream entrada(ruta);
    if (!entrada) return filas;

    std::string linea;
    std::size_t numero = 0;
    bool encabezadoLeido = false;
    while (std::getline(entrada, linea)) {
        ++numero;
        if (!linea.empty() && linea.back() == '\r') linea.pop_back();
        if (numero == 1 && linea.size() >= 3 && linea.compare(0, 3, "\xEF\xBB\xBF") == 0) {
            linea.erase(0, 3);  // BOM UTF-8
        }
        if (util::trim(linea).empty()) continue;
        if (!encabezadoLeido) {
            encabezadoLeido = true;
            continue;
        }
        filas.push_back(Fila{numero, util::csvDividir(linea)});
    }
    return filas;
}

void escribirAtomico(const fs::path& ruta,
                     const std::vector<std::string>& encabezado,
                     const std::vector<std::vector<std::string>>& filas) {
    std::error_code ec;
    if (ruta.has_parent_path()) fs::create_directories(ruta.parent_path(), ec);

    const fs::path temporal = fs::path(ruta).concat(".tmp");
    {
        std::ofstream salida(temporal, std::ios::trunc);
        if (!salida) {
            throw std::runtime_error("No se pudo abrir para escritura: " + temporal.string());
        }
        salida << util::csvUnir(encabezado) << '\n';
        for (const auto& fila : filas) salida << util::csvUnir(fila) << '\n';
        salida.flush();
        if (!salida) {
            throw std::runtime_error("Error al escribir: " + temporal.string());
        }
    }

    if (fs::exists(ruta, ec)) {
        fs::copy_file(ruta, fs::path(ruta).concat(".bak"),
                      fs::copy_options::overwrite_existing, ec);  // respaldo (best-effort)
    }
    fs::rename(temporal, ruta, ec);
    if (ec) {
        // En algunas plataformas rename no sobrescribe: se intenta quitar el destino.
        fs::remove(ruta, ec);
        fs::rename(temporal, ruta, ec);
        if (ec) {
            throw std::runtime_error("No se pudo reemplazar " + ruta.string() + ": " + ec.message());
        }
    }
}

void anexar(const fs::path& ruta,
            const std::vector<std::string>& encabezado,
            const std::vector<std::string>& fila) {
    std::error_code ec;
    if (ruta.has_parent_path()) fs::create_directories(ruta.parent_path(), ec);

    const bool nuevo = !fs::exists(ruta, ec) || fs::file_size(ruta, ec) == 0;
    std::ofstream salida(ruta, std::ios::app);
    if (!salida) throw std::runtime_error("No se pudo abrir para escritura: " + ruta.string());
    if (nuevo) salida << util::csvUnir(encabezado) << '\n';
    salida << util::csvUnir(fila) << '\n';
    salida.flush();
    if (!salida) throw std::runtime_error("Error al escribir: " + ruta.string());
}

}  // namespace pos::csv
