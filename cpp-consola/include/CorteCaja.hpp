#pragma once

#include <cstdint>
#include <optional>
#include <string>
#include <vector>

#include "Tipos.hpp"

namespace pos {

// Resultado de un corte de caja (cierre del turno/día). Es una instantánea:
// una vez guardado no se recalcula.
struct CorteCaja {
    std::int64_t id = 0;
    std::int64_t idApertura = 0;  // id del MovimientoCaja de apertura que se cierra
    std::string fecha;
    std::string hora;
    std::string usuario;

    Centavos fondoInicial = 0;
    int numeroTransacciones = 0;
    Centavos totalVendido = 0;
    Centavos ventasEfectivo = 0;
    Centavos ventasTarjeta = 0;
    Centavos ventasTransferencia = 0;
    Centavos ventasCredito = 0;
    Centavos abonosEfectivo = 0;
    Centavos gastos = 0;
    Centavos retiros = 0;
    Centavos nomina = 0;

    Centavos efectivoEsperado = 0;  // fondo + ventas efectivo + abonos efectivo - salidas
    Centavos efectivoContado = 0;   // dinero físico contado por el cajero
    Centavos diferencia = 0;        // contado - esperado (negativo = faltante)

    static const std::vector<std::string>& encabezado();
    std::vector<std::string> aCampos() const;
    static std::optional<CorteCaja> desdeCampos(const std::vector<std::string>& campos);
};

}  // namespace pos
