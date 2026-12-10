#pragma once

#include <cstdint>
#include <optional>
#include <string>
#include <vector>

#include "Tipos.hpp"

namespace pos {

// Evento de dinero en la caja: apertura (fondo inicial), gasto, retiro,
// pago de nómina o abono de un cliente.
//
// Efecto sobre el EFECTIVO esperado en caja:
//   Apertura (+), AbonoCliente (+ solo si metodo == Efectivo),
//   Gasto (-), Retiro (-), PagoNomina (-).
class MovimientoCaja {
public:
    MovimientoCaja() = default;
    // Lanza std::invalid_argument si el monto <= 0, el usuario está vacío o,
    // para gastos/retiros/nómina, el concepto está vacío.
    MovimientoCaja(std::int64_t id, const std::string& fecha, const std::string& hora,
                   const std::string& usuario, TipoMovimiento tipo, const std::string& concepto,
                   Centavos monto, MetodoPago metodo = MetodoPago::Efectivo,
                   std::int64_t idReferencia = 0);

    std::int64_t id() const { return id_; }
    const std::string& fecha() const { return fecha_; }
    const std::string& hora() const { return hora_; }
    const std::string& usuario() const { return usuario_; }
    TipoMovimiento tipo() const { return tipo_; }
    const std::string& concepto() const { return concepto_; }
    Centavos monto() const { return monto_; }
    MetodoPago metodo() const { return metodo_; }
    // id del cliente (abono) o del trabajador (nómina); 0 si no aplica.
    std::int64_t idReferencia() const { return idReferencia_; }

    // Monto con signo que aporta al efectivo físico de la caja.
    Centavos efectoEnEfectivo() const;

    static const std::vector<std::string>& encabezado();
    std::vector<std::string> aCampos() const;
    static std::optional<MovimientoCaja> desdeCampos(const std::vector<std::string>& campos);

private:
    std::int64_t id_ = 0;
    std::string fecha_;
    std::string hora_;
    std::string usuario_;
    TipoMovimiento tipo_ = TipoMovimiento::Gasto;
    std::string concepto_;
    Centavos monto_ = 0;
    MetodoPago metodo_ = MetodoPago::Efectivo;
    std::int64_t idReferencia_ = 0;
};

}  // namespace pos
