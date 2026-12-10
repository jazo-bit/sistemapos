#pragma once
// Punto único de acceso al almacenamiento en archivos.
//
// Estructura en disco (bajo la carpeta raíz del programa):
//   data/productos.csv        data/clientes.csv       data/usuarios.csv
//   data/ventas.csv           data/ventas_lineas.csv  data/ventas_pagos.csv
//   data/movimientos.csv      data/cortes.csv         data/ajustes.csv
//   data/trabajadores.csv     data/asistencias.csv
//   data/config.csv           data/contadores.csv
//   tickets/                  (tickets .txt, los genera la capa de ventas)

#include <cstdint>
#include <filesystem>
#include <map>
#include <string>
#include <vector>

#include "AjusteInventario.hpp"
#include "Cliente.hpp"
#include "ConfigNegocio.hpp"
#include "CorteCaja.hpp"
#include "MovimientoCaja.hpp"
#include "Nomina.hpp"
#include "Producto.hpp"
#include "RepositorioCSV.hpp"
#include "Usuario.hpp"
#include "Venta.hpp"

namespace pos {

class Persistencia {
public:
    // Crea las carpetas data/ y tickets/ si no existen. Lanza
    // std::runtime_error si no se pueden crear.
    explicit Persistencia(std::filesystem::path raiz = std::filesystem::current_path());

    // Contiene referencias internas: no se copia ni se mueve.
    Persistencia(const Persistencia&) = delete;
    Persistencia& operator=(const Persistencia&) = delete;

    const std::filesystem::path& carpetaData() const { return data_; }
    const std::filesystem::path& carpetaTickets() const { return tickets_; }

    // ----- Repositorios simples -----
    RepositorioCSV<Producto>& productos() { return productos_; }
    RepositorioCSV<Cliente>& clientes() { return clientes_; }
    RepositorioCSV<Usuario>& usuarios() { return usuarios_; }
    RepositorioCSV<MovimientoCaja>& movimientos() { return movimientos_; }
    RepositorioCSV<CorteCaja>& cortes() { return cortes_; }
    RepositorioCSV<AjusteInventario>& ajustes() { return ajustes_; }
    RepositorioCSV<Trabajador>& trabajadores() { return trabajadores_; }
    RepositorioCSV<RegistroAsistencia>& asistencias() { return asistencias_; }

    // ----- Ventas (3 archivos relacionados por folio) -----
    std::vector<Venta> cargarVentas();
    void guardarVentas(const std::vector<Venta>& ventas);  // reescritura completa
    void anexarVenta(const Venta& venta);                  // alta incremental

    // ----- Configuración del negocio -----
    ConfigNegocio cargarConfig();
    void guardarConfig(const ConfigNegocio& config);

    // ----- Contadores autoincrementales (folio, cliente, usuario, ...) -----
    // Devuelve el siguiente valor y lo persiste de inmediato.
    std::int64_t siguienteId(const std::string& clave);
    // Garantiza que el contador sea >= ultimoUsado (útil al detectar datos existentes).
    void asegurarMinimo(const std::string& clave, std::int64_t ultimoUsado);

    // ----- Diagnóstico de carga -----
    const std::vector<std::string>& advertencias() const { return advertencias_; }
    void limpiarAdvertencias() { advertencias_.clear(); }

private:
    void cargarContadores();
    void guardarContadores() const;
    std::filesystem::path ruta(const std::string& archivo) const { return data_ / archivo; }

    std::filesystem::path data_;
    std::filesystem::path tickets_;
    std::vector<std::string> advertencias_;  // declarado antes que los repositorios

    RepositorioCSV<Producto> productos_;
    RepositorioCSV<Cliente> clientes_;
    RepositorioCSV<Usuario> usuarios_;
    RepositorioCSV<MovimientoCaja> movimientos_;
    RepositorioCSV<CorteCaja> cortes_;
    RepositorioCSV<AjusteInventario> ajustes_;
    RepositorioCSV<Trabajador> trabajadores_;
    RepositorioCSV<RegistroAsistencia> asistencias_;

    std::map<std::string, std::int64_t> contadores_;
};

}  // namespace pos
