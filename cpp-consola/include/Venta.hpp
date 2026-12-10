#pragma once
// Modelo de venta: descuento, líneas, pagos y la venta completa.
// La misma clase representa el carrito (borrador) y la venta ya confirmada.

#include <cstdint>
#include <optional>
#include <string>
#include <utility>
#include <vector>

#include "Tipos.hpp"

namespace pos {

// Descuento por porcentaje (valor en puntos base: 1050 = 10.50 %) o por
// monto fijo (valor en centavos).
struct Descuento {
    TipoDescuento tipo = TipoDescuento::Ninguno;
    std::int64_t valor = 0;

    // Valida el rango: porcentaje 0..10000 pb; monto >= 0.
    static std::optional<Descuento> crear(TipoDescuento tipo, std::int64_t valor);

    bool activo() const { return tipo != TipoDescuento::Ninguno && valor > 0; }
    // Monto descontado sobre una base; nunca excede la base ni es negativo.
    Centavos calcular(Centavos base) const;
    std::string descripcion() const;  // "10.50%" | "$25.00" | "Sin descuento"
};

struct LineaVenta {
    std::string codigo;
    std::string nombre;           // instantánea del nombre al momento de la venta
    int cantidad = 0;
    Centavos precioUnitario = 0;  // instantánea del precio
    Centavos costoUnitario = 0;   // instantánea del costo (para calcular utilidad)
    Descuento descuento;

    Centavos bruto() const { return precioUnitario * cantidad; }
    Centavos descuentoMonto() const { return descuento.calcular(bruto()); }
    Centavos subtotal() const { return bruto() - descuentoMonto(); }
    Centavos costoTotal() const { return costoUnitario * cantidad; }
};

struct PagoVenta {
    MetodoPago metodo = MetodoPago::Efectivo;
    Centavos monto = 0;  // monto APLICADO a la venta (en efectivo excluye el cambio)
};

class Venta {
public:
    Venta() = default;
    Venta(std::int64_t folio, const std::string& fecha, const std::string& hora,
          const std::string& usuario);

    // ----- Metadatos -----
    std::int64_t folio() const { return folio_; }
    const std::string& fecha() const { return fecha_; }
    const std::string& hora() const { return hora_; }
    const std::string& usuario() const { return usuario_; }
    std::int64_t idCliente() const { return idCliente_; }  // 0 = sin cliente
    const std::string& nombreCliente() const { return nombreCliente_; }
    EstadoVenta estado() const { return estado_; }
    bool cancelada() const { return estado_ == EstadoVenta::Cancelada; }

    void asignarFolio(std::int64_t folio) { folio_ = folio; }
    void fijarFechaHora(const std::string& fecha, const std::string& hora);
    void asignarCliente(std::int64_t id, const std::string& nombre);
    void quitarCliente();

    // ----- Carrito -----
    const std::vector<LineaVenta>& lineas() const { return lineas_; }
    bool vacia() const { return lineas_.empty(); }
    // Si ya existe una línea con ese código suma la cantidad.
    void agregarLinea(const LineaVenta& linea);
    bool quitarLinea(const std::string& codigo);
    bool fijarCantidad(const std::string& codigo, int cantidad);  // cantidad > 0
    bool fijarDescuentoLinea(const std::string& codigo, const Descuento& descuento);
    const LineaVenta* buscarLinea(const std::string& codigo) const;
    void fijarDescuentoGeneral(const Descuento& descuento) { descuentoGeneral_ = descuento; }
    const Descuento& descuentoGeneral() const { return descuentoGeneral_; }
    void vaciar();

    // ----- Totales (todos en centavos) -----
    Centavos subtotalBruto() const;       // suma de precio*cantidad sin descuentos
    Centavos descuentosLineas() const;    // suma de descuentos por línea
    Centavos subtotalLineas() const;      // bruto - descuentos de línea
    Centavos descuentoGeneralMonto() const;
    Centavos descuentoTotal() const { return descuentosLineas() + descuentoGeneralMonto(); }
    Centavos total() const;               // lo que debe pagar el cliente
    Centavos costoTotal() const;
    Centavos utilidad() const { return total() - costoTotal(); }
    int cantidadArticulos() const;

    // ----- Pagos -----
    const std::vector<PagoVenta>& pagos() const { return pagos_; }
    void registrarPago(const PagoVenta& pago);
    void limpiarPagos();
    void registrarEfectivo(Centavos recibido, Centavos cambio);
    Centavos efectivoRecibido() const { return efectivoRecibido_; }
    Centavos cambio() const { return cambio_; }
    Centavos totalPagado() const;
    Centavos pagadoCon(MetodoPago metodo) const;
    Centavos saldoPendiente() const { return total() - totalPagado(); }
    bool pagoCompleto() const { return saldoPendiente() == 0; }

    // ----- Cancelación (solo Administrador; se valida en la capa de negocio) -----
    void cancelar(const std::string& usuario, const std::string& fecha, const std::string& motivo);
    const std::string& canceladaPor() const { return canceladaPor_; }
    const std::string& fechaCancelacion() const { return fechaCancelacion_; }
    const std::string& motivoCancelacion() const { return motivoCancelacion_; }

    // ----- Utilidades de presentación -----
    std::string folioTexto() const;  // "000123"

    // ----- Persistencia (3 archivos: cabecera, líneas, pagos) -----
    static const std::vector<std::string>& encabezadoCabecera();
    static const std::vector<std::string>& encabezadoLineas();
    static const std::vector<std::string>& encabezadoPagos();

    std::vector<std::string> aCamposCabecera() const;
    std::vector<std::vector<std::string>> aCamposLineas() const;  // cada fila inicia con el folio
    std::vector<std::vector<std::string>> aCamposPagos() const;  // cada fila inicia con el folio

    static std::optional<Venta> desdeCamposCabecera(const std::vector<std::string>& campos);
    static std::optional<std::pair<std::int64_t, LineaVenta>> lineaDesdeCampos(
        const std::vector<std::string>& campos);
    static std::optional<std::pair<std::int64_t, PagoVenta>> pagoDesdeCampos(
        const std::vector<std::string>& campos);

    // Usados solo al reconstruir una venta desde disco (sin fusionar ni validar).
    void restaurarLinea(const LineaVenta& linea) { lineas_.push_back(linea); }
    void restaurarPago(const PagoVenta& pago) { pagos_.push_back(pago); }

private:
    std::int64_t folio_ = 0;
    std::string fecha_;
    std::string hora_;
    std::string usuario_;
    std::int64_t idCliente_ = 0;
    std::string nombreCliente_;
    EstadoVenta estado_ = EstadoVenta::Completada;
    std::vector<LineaVenta> lineas_;
    Descuento descuentoGeneral_;
    std::vector<PagoVenta> pagos_;
    Centavos efectivoRecibido_ = 0;
    Centavos cambio_ = 0;
    std::string canceladaPor_;
    std::string fechaCancelacion_;
    std::string motivoCancelacion_;
};

}  // namespace pos
