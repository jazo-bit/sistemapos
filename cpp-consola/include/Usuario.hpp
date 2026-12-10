#pragma once

#include <cstdint>
#include <optional>
#include <string>
#include <vector>

#include "Tipos.hpp"

namespace pos {

class Usuario {
public:
    Usuario() = default;

    // Crea un usuario nuevo generando sal y hash. Lanza std::invalid_argument
    // si el nombre de usuario está vacío o la contraseña tiene menos de 4 caracteres.
    static Usuario crear(std::int64_t id, const std::string& nombreUsuario,
                         const std::string& nombreCompleto, Rol rol, const std::string& password);

    std::int64_t id() const { return id_; }
    const std::string& nombreUsuario() const { return nombreUsuario_; }
    const std::string& nombreCompleto() const { return nombreCompleto_; }
    Rol rol() const { return rol_; }
    bool activo() const { return activo_; }
    bool esAdministrador() const { return rol_ == Rol::Administrador; }

    void setNombreCompleto(const std::string& nombre);
    void setRol(Rol rol) { rol_ = rol; }
    void setActivo(bool activo) { activo_ = activo; }
    void cambiarPassword(const std::string& nuevaPassword);

    // Un usuario inactivo nunca autentica.
    bool verificarPassword(const std::string& password) const;

    static const std::vector<std::string>& encabezado();
    std::vector<std::string> aCampos() const;
    static std::optional<Usuario> desdeCampos(const std::vector<std::string>& campos);

private:
    std::int64_t id_ = 0;
    std::string nombreUsuario_;
    std::string nombreCompleto_;
    Rol rol_ = Rol::Cajero;
    std::string sal_;
    std::string hash_;
    bool activo_ = true;
};

}  // namespace pos
