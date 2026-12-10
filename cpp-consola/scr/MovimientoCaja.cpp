#include "MovimientoCaja.hpp"

#include <stdexcept>

#include "Utils.hpp"

namespace pos {

MovimientoCaja::MovimientoCaja(std::int64_t id, const std::string& fecha, const std::string& hora,
                               const std::string& usuario, TipoMovimiento tipo,
                               const std::string& concepto, Centavos monto, MetodoPago metodo,
                               std::int64_t idReferencia)
    : id_(id),
      fecha_(fecha),
      hora_(hora),
      usuario_(util::trim(usuario)),
      tipo_(tipo),
      concepto_(util::trim(concepto)),
      monto_(monto),
      metodo_(metodo),
      idReferencia_(idReferencia) {
    if (id_ <= 0) throw std::invalid_argument("El id del movimiento debe ser positivo.");
    if (usuario_.empty()) throw std::invalid_argument("El movimiento debe tener un usuario.");
    if (monto_ <= 0) throw std::invalid_argument("El monto debe ser mayor a cero.");
    const bool requiereConcepto = tipo_ == TipoMovimiento::Gasto ||
                                  tipo_ == TipoMovimiento::Retiro ||
                                  tipo_ == TipoMovimiento::PagoNomina;
    if (requiereConcepto && concepto_.empty()) {
        throw std::invalid_argument("El concepto no puede estar vacío.");
    }
}

Centavos MovimientoCaja::efectoEnEfectivo() const {
    switch (tipo_) {
        case TipoMovimiento::Apertura:
            return monto_;
        case TipoMovimiento::AbonoCliente:
            return metodo_ == MetodoPago::Efectivo ? monto_ : 0;
        case TipoMovimiento::Gasto:
        case TipoMovimiento::Retiro:
        case TipoMovimiento::PagoNomina:
            return -monto_;
    }
    return 0;
}

const std::vector<std::string>& MovimientoCaja::encabezado() {
    static const std::vector<std::string> e = {"id",    "fecha", "hora",   "usuario", "tipo",
                                               "concepto", "monto", "metodo", "id_referencia"};
    return e;
}

std::vector<std::string> MovimientoCaja::aCampos() const {
    return {std::to_string(id_), fecha_,          hora_,
            usuario_,            codigo(tipo_),   concepto_,
            std::to_string(monto_), codigo(metodo_), std::to_string(idReferencia_)};
}

std::optional<MovimientoCaja> MovimientoCaja::desdeCampos(const std::vector<std::string>& c) {
    if (c.size() != 9) return std::nullopt;
    const auto id = util::parseEntero(c[0]);
    const auto monto = util::parseEntero(c[6]);
    const auto ref = util::parseEntero(c[8]);
    TipoMovimiento tipo;
    MetodoPago metodo;
    if (!id || !monto || !ref || !desdeCodigo(c[4], tipo) || !desdeCodigo(c[7], metodo)) {
        return std::nullopt;
    }
    try {
        return MovimientoCaja(*id, c[1], c[2], c[3], tipo, c[5], *monto, metodo, *ref);
    } catch (const std::invalid_argument&) {
        return std::nullopt;
    }
}

}  // namespace pos
