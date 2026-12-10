#pragma once
// Repositorio genérico para cualquier modelo T que exponga:
//   static const std::vector<std::string>& T::encabezado();
//   std::vector<std::string> T::aCampos() const;
//   static std::optional<T> T::desdeCampos(const std::vector<std::string>&);
//
// Las filas corruptas no detienen la carga: se omiten y se registra una
// advertencia legible en la lista compartida.

#include <filesystem>
#include <string>
#include <utility>
#include <vector>

#include "CSV.hpp"

namespace pos {

template <typename T>
class RepositorioCSV {
public:
    RepositorioCSV(std::filesystem::path ruta, std::vector<std::string>& advertencias)
        : ruta_(std::move(ruta)), advertencias_(advertencias) {}

    const std::filesystem::path& ruta() const { return ruta_; }

    std::vector<T> cargar() const {
        std::vector<T> resultado;
        for (const auto& fila : csv::leer(ruta_)) {
            if (auto objeto = T::desdeCampos(fila.campos)) {
                resultado.push_back(std::move(*objeto));
            } else {
                advertencias_.push_back(ruta_.filename().string() + ": línea " +
                                        std::to_string(fila.numeroLinea) +
                                        " inválida, se omitió.");
            }
        }
        return resultado;
    }

    // Reescribe todo el archivo (atómico).
    void guardar(const std::vector<T>& elementos) const {
        std::vector<std::vector<std::string>> filas;
        filas.reserve(elementos.size());
        for (const auto& e : elementos) filas.push_back(e.aCampos());
        csv::escribirAtomico(ruta_, T::encabezado(), filas);
    }

    // Agrega un registro al final; ideal para bitácoras que solo crecen.
    void anexar(const T& elemento) const {
        csv::anexar(ruta_, T::encabezado(), elemento.aCampos());
    }

private:
    std::filesystem::path ruta_;
    std::vector<std::string>& advertencias_;
};

}  // namespace pos
