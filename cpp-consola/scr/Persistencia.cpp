#include "Persistencia.hpp"

#include <algorithm>
#include <stdexcept>
#include <system_error>
#include <unordered_map>

#include "CSV.hpp"
#include "Utils.hpp"

namespace fs = std::filesystem;

namespace pos {

namespace {
fs::path crearCarpeta(const fs::path& carpeta) {
    std::error_code ec;
    fs::create_directories(carpeta, ec);
    if (ec || !fs::is_directory(carpeta)) {
        throw std::runtime_error("No se pudo crear la carpeta: " + carpeta.string());
    }
    return carpeta;
}
}  // namespace

Persistencia::Persistencia(fs::path raiz)
    : data_(crearCarpeta(raiz / "data")),
      tickets_(crearCarpeta(raiz / "tickets")),
      productos_(data_ / "productos.csv", advertencias_),
      clientes_(data_ / "clientes.csv", advertencias_),
      usuarios_(data_ / "usuarios.csv", advertencias_),
      movimientos_(data_ / "movimientos.csv", advertencias_),
      cortes_(data_ / "cortes.csv", advertencias_),
      ajustes_(data_ / "ajustes.csv", advertencias_),
      trabajadores_(data_ / "trabajadores.csv", advertencias_),
      asistencias_(data_ / "asistencias.csv", advertencias_) {
    cargarContadores();
}

// =====================================================================
// Ventas
// =====================================================================

std::vector<Venta> Persistencia::cargarVentas() {
    std::vector<Venta> ventas;
    std::unordered_map<std::int64_t, std::size_t> indice;

    for (const auto& fila : csv::leer(ruta("ventas.csv"))) {
        auto venta = Venta::desdeCamposCabecera(fila.campos);
        if (!venta) {
            advertencias_.push_back("ventas.csv: línea " + std::to_string(fila.numeroLinea) +
                                    " inválida, se omitió.");
            continue;
        }
        indice[venta->folio()] = ventas.size();
        ventas.push_back(std::move(*venta));
    }

    for (const auto& fila : csv::leer(ruta("ventas_lineas.csv"))) {
        const auto par = Venta::lineaDesdeCampos(fila.campos);
        const auto it = par ? indice.find(par->first) : indice.end();
        if (!par || it == indice.end()) {
            advertencias_.push_back("ventas_lineas.csv: línea " + std::to_string(fila.numeroLinea) +
                                    " inválida o sin venta asociada, se omitió.");
            continue;
        }
        ventas[it->second].restaurarLinea(par->second);
    }

    for (const auto& fila : csv::leer(ruta("ventas_pagos.csv"))) {
        const auto par = Venta::pagoDesdeCampos(fila.campos);
        const auto it = par ? indice.find(par->first) : indice.end();
        if (!par || it == indice.end()) {
            advertencias_.push_back("ventas_pagos.csv: línea " + std::to_string(fila.numeroLinea) +
                                    " inválida o sin venta asociada, se omitió.");
            continue;
        }
        ventas[it->second].restaurarPago(par->second);
    }

    return ventas;
}

void Persistencia::guardarVentas(const std::vector<Venta>& ventas) {
    std::vector<std::vector<std::string>> cabeceras, lineas, pagos;
    cabeceras.reserve(ventas.size());
    for (const auto& v : ventas) {
        cabeceras.push_back(v.aCamposCabecera());
        for (auto& l : v.aCamposLineas()) lineas.push_back(std::move(l));
        for (auto& p : v.aCamposPagos()) pagos.push_back(std::move(p));
    }
    // Primero líneas y pagos, al final la cabecera: si algo falla a la mitad
    // quedan filas huérfanas (se ignoran al cargar), nunca ventas sin detalle.
    csv::escribirAtomico(ruta("ventas_lineas.csv"), Venta::encabezadoLineas(), lineas);
    csv::escribirAtomico(ruta("ventas_pagos.csv"), Venta::encabezadoPagos(), pagos);
    csv::escribirAtomico(ruta("ventas.csv"), Venta::encabezadoCabecera(), cabeceras);
}

void Persistencia::anexarVenta(const Venta& venta) {
    for (const auto& l : venta.aCamposLineas()) {
        csv::anexar(ruta("ventas_lineas.csv"), Venta::encabezadoLineas(), l);
    }
    for (const auto& p : venta.aCamposPagos()) {
        csv::anexar(ruta("ventas_pagos.csv"), Venta::encabezadoPagos(), p);
    }
    csv::anexar(ruta("ventas.csv"), Venta::encabezadoCabecera(), venta.aCamposCabecera());
}

// =====================================================================
// Configuración
// =====================================================================

ConfigNegocio Persistencia::cargarConfig() {
    ConfigNegocio config;
    for (const auto& fila : csv::leer(ruta("config.csv"))) config.aplicarFila(fila.campos);
    return config;
}

void Persistencia::guardarConfig(const ConfigNegocio& config) {
    csv::escribirAtomico(ruta("config.csv"), ConfigNegocio::encabezado(), config.aFilas());
}

// =====================================================================
// Contadores
// =====================================================================

void Persistencia::cargarContadores() {
    contadores_.clear();
    for (const auto& fila : csv::leer(ruta("contadores.csv"))) {
        if (fila.campos.size() != 2) continue;
        const auto valor = util::parseEntero(fila.campos[1]);
        if (valor && *valor >= 0 && !fila.campos[0].empty()) contadores_[fila.campos[0]] = *valor;
    }
}

void Persistencia::guardarContadores() const {
    std::vector<std::vector<std::string>> filas;
    for (const auto& [clave, valor] : contadores_) filas.push_back({clave, std::to_string(valor)});
    csv::escribirAtomico(data_ / "contadores.csv", {"clave", "valor"}, filas);
}

std::int64_t Persistencia::siguienteId(const std::string& clave) {
    const std::int64_t nuevo = contadores_[clave] + 1;
    contadores_[clave] = nuevo;
    guardarContadores();
    return nuevo;
}

void Persistencia::asegurarMinimo(const std::string& clave, std::int64_t ultimoUsado) {
    auto& actual = contadores_[clave];
    if (actual < ultimoUsado) {
        actual = ultimoUsado;
        guardarContadores();
    }
}

}  // namespace pos
