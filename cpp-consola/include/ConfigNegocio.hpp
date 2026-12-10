#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace pos {

// Datos del negocio y parámetros editables. Se guardan como pares clave,valor.
struct ConfigNegocio {
    std::string nombre = "Mi Negocio";
    std::string direccion;
    std::string telefono;
    std::string leyendaTicket = "Gracias por su compra";
    std::int64_t descuentoCumpleanosBp = 1000;  // 10.00 % de promoción de cumpleaños

    static const std::vector<std::string>& encabezado();
    std::vector<std::vector<std::string>> aFilas() const;
    // Aplica una fila clave,valor; las claves desconocidas o inválidas se ignoran.
    void aplicarFila(const std::vector<std::string>& fila);
};

}  // namespace pos
