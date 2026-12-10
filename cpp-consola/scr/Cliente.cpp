#include "Cliente.hpp"

#include <stdexcept>

#include "Utils.hpp"

namespace pos {

Cliente::Cliente(std::int64_t id, const std::string& nombre, const std::string& telefono,
                 const std::string& fechaNacimiento, Centavos saldo)
    : id_(id),
      nombre_(util::trim(nombre)),
      telefono_(util::trim(telefono)),
      fechaNacimiento_(util::trim(fechaNacimiento)),
      saldo_(saldo) {
    if (id_ <= 0) throw std::invalid_argument("El id del cliente debe ser positivo.");
    if (nombre_.empty()) throw std::invalid_argument("El nombre del cliente no puede estar vacío.");
    if (!fechaNacimiento_.empty() && !util::fechaValida(fechaNacimiento_)) {
        throw std::invalid_argument("La fecha de nacimiento debe tener formato DD/MM/AAAA válido.");
    }
    if (saldo_ < 0) throw std::invalid_argument("El saldo no puede ser negativo.");
}

void Cliente::setNombre(const std::string& nombre) {
    const std::string n = util::trim(nombre);
    if (n.empty()) throw std::invalid_argument("El nombre del cliente no puede estar vacío.");
    nombre_ = n;
}

void Cliente::setTelefono(const std::string& telefono) { telefono_ = util::trim(telefono); }

void Cliente::setFechaNacimiento(const std::string& fecha) {
    const std::string f = util::trim(fecha);
    if (!f.empty() && !util::fechaValida(f)) {
        throw std::invalid_argument("La fecha de nacimiento debe tener formato DD/MM/AAAA válido.");
    }
    fechaNacimiento_ = f;
}

void Cliente::cargarDeuda(Centavos monto) {
    if (monto <= 0) throw std::invalid_argument("El monto a cargar debe ser mayor a cero.");
    saldo_ += monto;
}

void Cliente::abonar(Centavos monto) {
    if (monto <= 0) throw std::invalid_argument("El abono debe ser mayor a cero.");
    if (monto > saldo_) throw std::invalid_argument("El abono excede el saldo pendiente.");
    saldo_ -= monto;
}

namespace {

// Compara día/mes de nacimiento con la fecha dada. Quien nació el 29/02
// se festeja el 28/02 en años no bisiestos.
bool coincideDiaMes(const std::string& nacimiento, const std::string& hoy, bool soloMes) {
    if (nacimiento.empty()) return false;
    int dn = 0, mn = 0, an = 0, dh = 0, mh = 0, ah = 0;
    if (!util::parseFecha(nacimiento, dn, mn, an) || !util::parseFecha(hoy, dh, mh, ah)) {
        return false;
    }
    if (dn == 29 && mn == 2 && !util::esBisiesto(ah)) dn = 28;
    if (soloMes) return mn == mh;
    return dn == dh && mn == mh;
}

}  // namespace

bool Cliente::cumpleHoy(const std::string& hoy) const {
    return coincideDiaMes(fechaNacimiento_, hoy, false);
}

bool Cliente::cumpleEnElMes(const std::string& hoy) const {
    return coincideDiaMes(fechaNacimiento_, hoy, true);
}

const std::vector<std::string>& Cliente::encabezado() {
    static const std::vector<std::string> e = {"id", "nombre", "telefono", "fecha_nacimiento",
                                               "saldo"};
    return e;
}

std::vector<std::string> Cliente::aCampos() const {
    return {std::to_string(id_), nombre_, telefono_, fechaNacimiento_, std::to_string(saldo_)};
}

std::optional<Cliente> Cliente::desdeCampos(const std::vector<std::string>& c) {
    if (c.size() != 5) return std::nullopt;
    const auto id = util::parseEntero(c[0]);
    const auto saldo = util::parseEntero(c[4]);
    if (!id || !saldo) return std::nullopt;
    try {
        return Cliente(*id, c[1], c[2], c[3], *saldo);
    } catch (const std::invalid_argument&) {
        return std::nullopt;
    }
}

}  // namespace pos
