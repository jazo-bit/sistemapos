#include "CorteCaja.hpp"

#include "Utils.hpp"

namespace pos {

const std::vector<std::string>& CorteCaja::encabezado() {
    static const std::vector<std::string> e = {
        "id",           "id_apertura",     "fecha",          "hora",
        "usuario",      "fondo_inicial",   "transacciones",  "total_vendido",
        "v_efectivo",   "v_tarjeta",       "v_transferencia", "v_credito",
        "abonos_efectivo", "gastos",       "retiros",        "nomina",
        "esperado",     "contado",         "diferencia"};
    return e;
}

std::vector<std::string> CorteCaja::aCampos() const {
    return {std::to_string(id),
            std::to_string(idApertura),
            fecha,
            hora,
            usuario,
            std::to_string(fondoInicial),
            std::to_string(numeroTransacciones),
            std::to_string(totalVendido),
            std::to_string(ventasEfectivo),
            std::to_string(ventasTarjeta),
            std::to_string(ventasTransferencia),
            std::to_string(ventasCredito),
            std::to_string(abonosEfectivo),
            std::to_string(gastos),
            std::to_string(retiros),
            std::to_string(nomina),
            std::to_string(efectivoEsperado),
            std::to_string(efectivoContado),
            std::to_string(diferencia)};
}

std::optional<CorteCaja> CorteCaja::desdeCampos(const std::vector<std::string>& c) {
    if (c.size() != 19) return std::nullopt;

    std::int64_t n[19] = {};
    for (int i = 0; i < 19; ++i) {
        if (i == 2 || i == 3 || i == 4) continue;  // fecha, hora, usuario son texto
        const auto v = util::parseEntero(c[i]);
        if (!v) return std::nullopt;
        n[i] = *v;
    }
    if (n[0] <= 0) return std::nullopt;

    CorteCaja k;
    k.id = n[0];
    k.idApertura = n[1];
    k.fecha = c[2];
    k.hora = c[3];
    k.usuario = c[4];
    k.fondoInicial = n[5];
    k.numeroTransacciones = static_cast<int>(n[6]);
    k.totalVendido = n[7];
    k.ventasEfectivo = n[8];
    k.ventasTarjeta = n[9];
    k.ventasTransferencia = n[10];
    k.ventasCredito = n[11];
    k.abonosEfectivo = n[12];
    k.gastos = n[13];
    k.retiros = n[14];
    k.nomina = n[15];
    k.efectivoEsperado = n[16];
    k.efectivoContado = n[17];
    k.diferencia = n[18];
    return k;
}

}  // namespace pos
