#include "AjusteInventario.hpp"

#include <stdexcept>

#include "Utils.hpp"

namespace pos {

AjusteInventario::AjusteInventario(std::int64_t id, const std::string& fecha,
                                   const std::string& hora, const std::string& usuario,
                                   const std::string& codigoProducto,
                                   const std::string& nombreProducto, TipoAjuste tipo,
                                   int cantidad, const std::string& motivo,
                                   Centavos costoUnitario)
    : id_(id),
      fecha_(fecha),
      hora_(hora),
      usuario_(util::trim(usuario)),
      codigoProducto_(util::trim(codigoProducto)),
      nombreProducto_(util::trim(nombreProducto)),
      tipo_(tipo),
      cantidad_(cantidad),
      motivo_(util::trim(motivo)),
      costoUnitario_(costoUnitario) {
    if (id_ <= 0) throw std::invalid_argument("El id del ajuste debe ser positivo.");
    if (usuario_.empty()) throw std::invalid_argument("El ajuste debe tener un usuario.");
    if (codigoProducto_.empty()) throw std::invalid_argument("El ajuste requiere un producto.");
    if (cantidad_ <= 0) throw std::invalid_argument("La cantidad debe ser mayor a cero.");
    if (costoUnitario_ < 0) throw std::invalid_argument("El costo no puede ser negativo.");
    if (motivo_.empty()) {
        throw std::invalid_argument("Indique el motivo del ajuste (compra, dañado, robado, caducado...).");
    }
}

const std::vector<std::string>& AjusteInventario::encabezado() {
    static const std::vector<std::string> e = {"id",     "fecha", "hora",     "usuario", "codigo",
                                               "nombre", "tipo",  "cantidad", "motivo",  "costo_unitario"};
    return e;
}

std::vector<std::string> AjusteInventario::aCampos() const {
    return {std::to_string(id_), fecha_,          hora_,
            usuario_,            codigoProducto_, nombreProducto_,
            codigo(tipo_),       std::to_string(cantidad_), motivo_,
            std::to_string(costoUnitario_)};
}

std::optional<AjusteInventario> AjusteInventario::desdeCampos(const std::vector<std::string>& c) {
    if (c.size() != 10) return std::nullopt;
    const auto id = util::parseEntero(c[0]);
    const auto cantidad = util::parseEntero(c[7]);
    const auto costo = util::parseEntero(c[9]);
    TipoAjuste tipo;
    if (!id || !cantidad || !costo || !desdeCodigo(c[6], tipo)) return std::nullopt;
    try {
        return AjusteInventario(*id, c[1], c[2], c[3], c[4], c[5], tipo,
                                static_cast<int>(*cantidad), c[8], *costo);
    } catch (const std::invalid_argument&) {
        return std::nullopt;
    }
}

}  // namespace pos
