#include "Tipos.hpp"

#include <cstddef>

namespace pos {
namespace {

template <typename E>
struct Entrada {
    E valor;
    const char* codigo;
    const char* etiqueta;
};

template <typename E, std::size_t N>
const Entrada<E>& buscar(const Entrada<E> (&tabla)[N], E valor) {
    for (const auto& e : tabla) {
        if (e.valor == valor) return e;
    }
    return tabla[0];
}

template <typename E, std::size_t N>
bool parsear(const Entrada<E> (&tabla)[N], const std::string& texto, E& salida) {
    for (const auto& e : tabla) {
        if (texto == e.codigo) {
            salida = e.valor;
            return true;
        }
    }
    return false;
}

constexpr Entrada<Rol> kRoles[] = {
    {Rol::Administrador, "ADMIN", "Administrador"},
    {Rol::Cajero, "CAJERO", "Cajero"},
};

constexpr Entrada<MetodoPago> kMetodos[] = {
    {MetodoPago::Efectivo, "EFECTIVO", "Efectivo"},
    {MetodoPago::Tarjeta, "TARJETA", "Tarjeta"},
    {MetodoPago::Transferencia, "TRANSFERENCIA", "Transferencia"},
    {MetodoPago::Credito, "CREDITO", "Crédito/Fiado"},
};

constexpr Entrada<TipoDescuento> kDescuentos[] = {
    {TipoDescuento::Ninguno, "NINGUNO", "Sin descuento"},
    {TipoDescuento::Porcentaje, "PORCENTAJE", "Porcentaje"},
    {TipoDescuento::Monto, "MONTO", "Monto fijo"},
};

constexpr Entrada<EstadoVenta> kEstados[] = {
    {EstadoVenta::Completada, "COMPLETADA", "Completada"},
    {EstadoVenta::Cancelada, "CANCELADA", "Cancelada"},
};

constexpr Entrada<TipoMovimiento> kMovimientos[] = {
    {TipoMovimiento::Apertura, "APERTURA", "Apertura de caja"},
    {TipoMovimiento::Gasto, "GASTO", "Gasto"},
    {TipoMovimiento::Retiro, "RETIRO", "Retiro"},
    {TipoMovimiento::PagoNomina, "NOMINA", "Pago de nómina"},
    {TipoMovimiento::AbonoCliente, "ABONO", "Abono de cliente"},
};

constexpr Entrada<TipoAjuste> kAjustes[] = {
    {TipoAjuste::Entrada, "ENTRADA", "Entrada de mercancía"},
    {TipoAjuste::Merma, "MERMA", "Salida por merma"},
};

}  // namespace

std::string codigo(Rol v) { return buscar(kRoles, v).codigo; }
std::string etiqueta(Rol v) { return buscar(kRoles, v).etiqueta; }
bool desdeCodigo(const std::string& t, Rol& s) { return parsear(kRoles, t, s); }

std::string codigo(MetodoPago v) { return buscar(kMetodos, v).codigo; }
std::string etiqueta(MetodoPago v) { return buscar(kMetodos, v).etiqueta; }
bool desdeCodigo(const std::string& t, MetodoPago& s) { return parsear(kMetodos, t, s); }

std::string codigo(TipoDescuento v) { return buscar(kDescuentos, v).codigo; }
std::string etiqueta(TipoDescuento v) { return buscar(kDescuentos, v).etiqueta; }
bool desdeCodigo(const std::string& t, TipoDescuento& s) { return parsear(kDescuentos, t, s); }

std::string codigo(EstadoVenta v) { return buscar(kEstados, v).codigo; }
std::string etiqueta(EstadoVenta v) { return buscar(kEstados, v).etiqueta; }
bool desdeCodigo(const std::string& t, EstadoVenta& s) { return parsear(kEstados, t, s); }

std::string codigo(TipoMovimiento v) { return buscar(kMovimientos, v).codigo; }
std::string etiqueta(TipoMovimiento v) { return buscar(kMovimientos, v).etiqueta; }
bool desdeCodigo(const std::string& t, TipoMovimiento& s) { return parsear(kMovimientos, t, s); }

std::string codigo(TipoAjuste v) { return buscar(kAjustes, v).codigo; }
std::string etiqueta(TipoAjuste v) { return buscar(kAjustes, v).etiqueta; }
bool desdeCodigo(const std::string& t, TipoAjuste& s) { return parsear(kAjustes, t, s); }

}  // namespace pos
