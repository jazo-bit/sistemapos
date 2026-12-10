#include "Nomina.hpp"

#include <stdexcept>

#include "Utils.hpp"

namespace pos {

// =====================================================================
// Trabajador
// =====================================================================

Trabajador::Trabajador(std::int64_t id, const std::string& nombre, Centavos pagoDiario,
                       bool activo)
    : id_(id), nombre_(util::trim(nombre)), pagoDiario_(pagoDiario), activo_(activo) {
    if (id_ <= 0) throw std::invalid_argument("El id del trabajador debe ser positivo.");
    if (nombre_.empty()) throw std::invalid_argument("El nombre del trabajador no puede estar vacío.");
    if (pagoDiario_ < 0) throw std::invalid_argument("El pago diario no puede ser negativo.");
}

void Trabajador::setNombre(const std::string& nombre) {
    const std::string n = util::trim(nombre);
    if (n.empty()) throw std::invalid_argument("El nombre del trabajador no puede estar vacío.");
    nombre_ = n;
}

void Trabajador::setPagoDiario(Centavos pago) {
    if (pago < 0) throw std::invalid_argument("El pago diario no puede ser negativo.");
    pagoDiario_ = pago;
}

const std::vector<std::string>& Trabajador::encabezado() {
    static const std::vector<std::string> e = {"id", "nombre", "pago_diario", "activo"};
    return e;
}

std::vector<std::string> Trabajador::aCampos() const {
    return {std::to_string(id_), nombre_, std::to_string(pagoDiario_), activo_ ? "1" : "0"};
}

std::optional<Trabajador> Trabajador::desdeCampos(const std::vector<std::string>& c) {
    if (c.size() != 4) return std::nullopt;
    const auto id = util::parseEntero(c[0]);
    const auto pago = util::parseEntero(c[2]);
    if (!id || !pago || (c[3] != "0" && c[3] != "1")) return std::nullopt;
    try {
        return Trabajador(*id, c[1], *pago, c[3] == "1");
    } catch (const std::invalid_argument&) {
        return std::nullopt;
    }
}

// =====================================================================
// RegistroAsistencia
// =====================================================================

RegistroAsistencia::RegistroAsistencia(std::int64_t id, std::int64_t idTrabajador,
                                       const std::string& nombreTrabajador,
                                       const std::string& fecha, int turnosCentesimas,
                                       Centavos monto, const std::string& registradoPor)
    : id_(id),
      idTrabajador_(idTrabajador),
      nombreTrabajador_(util::trim(nombreTrabajador)),
      fecha_(util::trim(fecha)),
      turnosCentesimas_(turnosCentesimas),
      monto_(monto),
      registradoPor_(util::trim(registradoPor)) {
    if (id_ <= 0 || idTrabajador_ <= 0) {
        throw std::invalid_argument("Identificadores de asistencia inválidos.");
    }
    if (!util::fechaValida(fecha_)) throw std::invalid_argument("Fecha inválida (DD/MM/AAAA).");
    if (turnosCentesimas_ <= 0 || turnosCentesimas_ > 1000) {
        throw std::invalid_argument("Los turnos deben estar entre 0.01 y 10.00.");
    }
    if (monto_ < 0) throw std::invalid_argument("El monto no puede ser negativo.");
}

Centavos RegistroAsistencia::calcularMonto(Centavos pagoDiario, int turnosCentesimas) {
    return (pagoDiario * turnosCentesimas + 50) / 100;
}

void RegistroAsistencia::marcarPagado(std::int64_t idMovimiento) {
    pagado_ = true;
    idMovimiento_ = idMovimiento;
}

const std::vector<std::string>& RegistroAsistencia::encabezado() {
    static const std::vector<std::string> e = {"id",    "id_trabajador", "trabajador",    "fecha",
                                               "turnos", "monto",         "pagado",        "id_movimiento",
                                               "registrado_por"};
    return e;
}

std::vector<std::string> RegistroAsistencia::aCampos() const {
    return {std::to_string(id_),
            std::to_string(idTrabajador_),
            nombreTrabajador_,
            fecha_,
            std::to_string(turnosCentesimas_),
            std::to_string(monto_),
            pagado_ ? "1" : "0",
            std::to_string(idMovimiento_),
            registradoPor_};
}

std::optional<RegistroAsistencia> RegistroAsistencia::desdeCampos(
    const std::vector<std::string>& c) {
    if (c.size() != 9) return std::nullopt;
    const auto id = util::parseEntero(c[0]);
    const auto idTrab = util::parseEntero(c[1]);
    const auto turnos = util::parseEntero(c[4]);
    const auto monto = util::parseEntero(c[5]);
    const auto idMov = util::parseEntero(c[7]);
    if (!id || !idTrab || !turnos || !monto || !idMov || (c[6] != "0" && c[6] != "1")) {
        return std::nullopt;
    }
    try {
        RegistroAsistencia r(*id, *idTrab, c[2], c[3], static_cast<int>(*turnos), *monto, c[8]);
        if (c[6] == "1") r.marcarPagado(*idMov);
        return r;
    } catch (const std::invalid_argument&) {
        return std::nullopt;
    }
}

}  // namespace pos
