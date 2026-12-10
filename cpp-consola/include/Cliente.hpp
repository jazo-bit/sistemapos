#pragma once

#include <cstdint>
#include <optional>
#include <string>
#include <vector>

#include "Tipos.hpp"

namespace pos {

class Cliente {
public:
    Cliente() = default;
    // fechaNacimiento en formato DD/MM/AAAA (puede ir vacía si se desconoce).
    // Lanza std::invalid_argument si algún dato es inválido.
    Cliente(std::int64_t id, const std::string& nombre, const std::string& telefono,
            const std::string& fechaNacimiento, Centavos saldo = 0);

    std::int64_t id() const { return id_; }
    const std::string& nombre() const { return nombre_; }
    const std::string& telefono() const { return telefono_; }
    const std::string& fechaNacimiento() const { return fechaNacimiento_; }
    Centavos saldo() const { return saldo_; }

    void setNombre(const std::string& nombre);
    void setTelefono(const std::string& telefono);
    void setFechaNacimiento(const std::string& fecha);

    // Fiado: suma a la deuda. Abono: la reduce (no puede exceder el saldo).
    void cargarDeuda(Centavos monto);
    void abonar(Centavos monto);

    // hoy en formato DD/MM/AAAA.
    bool cumpleHoy(const std::string& hoy) const;
    bool cumpleEnElMes(const std::string& hoy) const;

    static const std::vector<std::string>& encabezado();
    std::vector<std::string> aCampos() const;
    static std::optional<Cliente> desdeCampos(const std::vector<std::string>& campos);

private:
    std::int64_t id_ = 0;
    std::string nombre_;
    std::string telefono_;
    std::string fechaNacimiento_;
    Centavos saldo_ = 0;
};

}  // namespace pos
