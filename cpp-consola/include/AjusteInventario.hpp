#pragma once

#include <cstdint>
#include <optional>
#include <string>
#include <vector>

#include "Tipos.hpp"

namespace pos {

// Bitácora de cambios de inventario no originados por una venta:
// entradas de mercancía (compras) y salidas por merma (dañado, robado, caducado).
class AjusteInventario {
public:
    AjusteInventario() = default;
    // costoUnitario: costo de compra en una entrada (0 = no informado). Lanza
    // std::invalid_argument si los datos son inválidos.
    AjusteInventario(std::int64_t id, const std::string& fecha, const std::string& hora,
                     const std::string& usuario, const std::string& codigoProducto,
                     const std::string& nombreProducto, TipoAjuste tipo, int cantidad,
                     const std::string& motivo, Centavos costoUnitario = 0);

    std::int64_t id() const { return id_; }
    const std::string& fecha() const { return fecha_; }
    const std::string& hora() const { return hora_; }
    const std::string& usuario() const { return usuario_; }
    const std::string& codigoProducto() const { return codigoProducto_; }
    const std::string& nombreProducto() const { return nombreProducto_; }
    TipoAjuste tipo() const { return tipo_; }
    int cantidad() const { return cantidad_; }
    const std::string& motivo() const { return motivo_; }
    Centavos costoUnitario() const { return costoUnitario_; }

    // +cantidad en entradas, -cantidad en mermas.
    int deltaStock() const { return tipo_ == TipoAjuste::Entrada ? cantidad_ : -cantidad_; }

    static const std::vector<std::string>& encabezado();
    std::vector<std::string> aCampos() const;
    static std::optional<AjusteInventario> desdeCampos(const std::vector<std::string>& campos);

private:
    std::int64_t id_ = 0;
    std::string fecha_;
    std::string hora_;
    std::string usuario_;
    std::string codigoProducto_;
    std::string nombreProducto_;
    TipoAjuste tipo_ = TipoAjuste::Entrada;
    int cantidad_ = 0;
    std::string motivo_;
    Centavos costoUnitario_ = 0;
};

}  // namespace pos
