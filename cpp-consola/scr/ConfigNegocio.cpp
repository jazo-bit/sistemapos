#include "ConfigNegocio.hpp"

#include "Utils.hpp"

namespace pos {

const std::vector<std::string>& ConfigNegocio::encabezado() {
    static const std::vector<std::string> e = {"clave", "valor"};
    return e;
}

std::vector<std::vector<std::string>> ConfigNegocio::aFilas() const {
    return {{"nombre", nombre},
            {"direccion", direccion},
            {"telefono", telefono},
            {"leyenda_ticket", leyendaTicket},
            {"descuento_cumpleanos_bp", std::to_string(descuentoCumpleanosBp)}};
}

void ConfigNegocio::aplicarFila(const std::vector<std::string>& fila) {
    if (fila.size() != 2) return;
    const std::string& clave = fila[0];
    const std::string& valor = fila[1];
    if (clave == "nombre") {
        if (!util::trim(valor).empty()) nombre = util::trim(valor);
    } else if (clave == "direccion") {
        direccion = valor;
    } else if (clave == "telefono") {
        telefono = valor;
    } else if (clave == "leyenda_ticket") {
        leyendaTicket = valor;
    } else if (clave == "descuento_cumpleanos_bp") {
        const auto v = util::parseEntero(valor);
        if (v && *v >= 0 && *v <= 10000) descuentoCumpleanosBp = *v;
    }
}

}  // namespace pos
