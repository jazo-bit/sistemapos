#pragma once
// Nómina básica: trabajadores con pago diario y registro de asistencia/turnos.

#include <cstdint>
#include <optional>
#include <string>
#include <vector>

#include "Tipos.hpp"

namespace pos {

class Trabajador {
public:
    Trabajador() = default;
    Trabajador(std::int64_t id, const std::string& nombre, Centavos pagoDiario, bool activo = true);

    std::int64_t id() const { return id_; }
    const std::string& nombre() const { return nombre_; }
    Centavos pagoDiario() const { return pagoDiario_; }
    bool activo() const { return activo_; }

    void setNombre(const std::string& nombre);
    void setPagoDiario(Centavos pago);
    void setActivo(bool activo) { activo_ = activo; }

    static const std::vector<std::string>& encabezado();
    std::vector<std::string> aCampos() const;
    static std::optional<Trabajador> desdeCampos(const std::vector<std::string>& campos);

private:
    std::int64_t id_ = 0;
    std::string nombre_;
    Centavos pagoDiario_ = 0;
    bool activo_ = true;
};

// Un día trabajado. `turnos` va en centésimas: 100 = 1 turno completo,
// 50 = medio turno, 150 = turno y medio. El monto se congela al registrar.
class RegistroAsistencia {
public:
    RegistroAsistencia() = default;
    RegistroAsistencia(std::int64_t id, std::int64_t idTrabajador, const std::string& nombreTrabajador,
                       const std::string& fecha, int turnosCentesimas, Centavos monto,
                       const std::string& registradoPor);

    // monto = pagoDiario * turnos / 100 (redondeo half-up)
    static Centavos calcularMonto(Centavos pagoDiario, int turnosCentesimas);

    std::int64_t id() const { return id_; }
    std::int64_t idTrabajador() const { return idTrabajador_; }
    const std::string& nombreTrabajador() const { return nombreTrabajador_; }
    const std::string& fecha() const { return fecha_; }
    int turnosCentesimas() const { return turnosCentesimas_; }
    Centavos monto() const { return monto_; }
    bool pagado() const { return pagado_; }
    // id del MovimientoCaja si el pago se vinculó a la caja; 0 si no.
    std::int64_t idMovimiento() const { return idMovimiento_; }
    const std::string& registradoPor() const { return registradoPor_; }

    void marcarPagado(std::int64_t idMovimiento = 0);

    static const std::vector<std::string>& encabezado();
    std::vector<std::string> aCampos() const;
    static std::optional<RegistroAsistencia> desdeCampos(const std::vector<std::string>& campos);

private:
    std::int64_t id_ = 0;
    std::int64_t idTrabajador_ = 0;
    std::string nombreTrabajador_;
    std::string fecha_;
    int turnosCentesimas_ = 100;
    Centavos monto_ = 0;
    bool pagado_ = false;
    std::int64_t idMovimiento_ = 0;
    std::string registradoPor_;
};

}  // namespace pos
