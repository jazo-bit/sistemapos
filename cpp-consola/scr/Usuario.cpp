#include "Usuario.hpp"

#include <stdexcept>

#include "Utils.hpp"

namespace pos {

namespace {
constexpr std::size_t kLongitudMinimaPassword = 4;

void validarPassword(const std::string& password) {
    if (password.size() < kLongitudMinimaPassword) {
        throw std::invalid_argument("La contraseña debe tener al menos 4 caracteres.");
    }
}
}  // namespace

Usuario Usuario::crear(std::int64_t id, const std::string& nombreUsuario,
                       const std::string& nombreCompleto, Rol rol, const std::string& password) {
    if (id <= 0) throw std::invalid_argument("El id del usuario debe ser positivo.");
    const std::string usuario = util::trim(nombreUsuario);
    const std::string completo = util::trim(nombreCompleto);
    if (usuario.empty()) throw std::invalid_argument("El nombre de usuario no puede estar vacío.");
    if (usuario.find_first_of(" ,\"") != std::string::npos) {
        throw std::invalid_argument("El usuario no puede contener espacios, comas ni comillas.");
    }
    validarPassword(password);

    Usuario u;
    u.id_ = id;
    u.nombreUsuario_ = usuario;
    u.nombreCompleto_ = completo.empty() ? usuario : completo;
    u.rol_ = rol;
    u.sal_ = util::generarSal();
    u.hash_ = util::hashPassword(password, u.sal_);
    u.activo_ = true;
    return u;
}

void Usuario::setNombreCompleto(const std::string& nombre) {
    const std::string n = util::trim(nombre);
    if (n.empty()) throw std::invalid_argument("El nombre no puede estar vacío.");
    nombreCompleto_ = n;
}

void Usuario::cambiarPassword(const std::string& nuevaPassword) {
    validarPassword(nuevaPassword);
    sal_ = util::generarSal();
    hash_ = util::hashPassword(nuevaPassword, sal_);
}

bool Usuario::verificarPassword(const std::string& password) const {
    if (!activo_ || sal_.empty() || hash_.empty()) return false;
    return util::igualesTiempoConstante(util::hashPassword(password, sal_), hash_);
}

const std::vector<std::string>& Usuario::encabezado() {
    static const std::vector<std::string> e = {"id",  "usuario", "nombre_completo",
                                               "rol", "sal",     "hash",
                                               "activo"};
    return e;
}

std::vector<std::string> Usuario::aCampos() const {
    return {std::to_string(id_), nombreUsuario_, nombreCompleto_, codigo(rol_),
            sal_,                hash_,          activo_ ? "1" : "0"};
}

std::optional<Usuario> Usuario::desdeCampos(const std::vector<std::string>& c) {
    if (c.size() != 7) return std::nullopt;
    const auto id = util::parseEntero(c[0]);
    Rol rol;
    if (!id || *id <= 0 || c[1].empty() || !desdeCodigo(c[3], rol)) return std::nullopt;
    if (c[4].empty() || c[5].empty() || (c[6] != "0" && c[6] != "1")) return std::nullopt;

    Usuario u;
    u.id_ = *id;
    u.nombreUsuario_ = c[1];
    u.nombreCompleto_ = c[2].empty() ? c[1] : c[2];
    u.rol_ = rol;
    u.sal_ = c[4];
    u.hash_ = c[5];
    u.activo_ = (c[6] == "1");
    return u;
}

}  // namespace pos
