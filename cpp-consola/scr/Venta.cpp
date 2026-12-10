#include "Venta.hpp"

#include <algorithm>
#include <stdexcept>

#include "Utils.hpp"

namespace pos {

// =====================================================================
// Descuento
// =====================================================================

std::optional<Descuento> Descuento::crear(TipoDescuento tipo, std::int64_t valor) {
    if (tipo == TipoDescuento::Ninguno) return Descuento{};
    if (valor < 0) return std::nullopt;
    if (tipo == TipoDescuento::Porcentaje && valor > 10000) return std::nullopt;
    return Descuento{tipo, valor};
}

Centavos Descuento::calcular(Centavos base) const {
    if (base <= 0 || !activo()) return 0;
    Centavos monto = 0;
    if (tipo == TipoDescuento::Porcentaje) {
        monto = util::porcentajeDe(base, valor);
    } else {
        monto = valor;
    }
    return std::clamp<Centavos>(monto, 0, base);
}

std::string Descuento::descripcion() const {
    if (!activo()) return "Sin descuento";
    if (tipo == TipoDescuento::Porcentaje) return util::formatoPorcentaje(valor);
    return util::formatoDinero(valor);
}

// =====================================================================
// Venta
// =====================================================================

Venta::Venta(std::int64_t folio, const std::string& fecha, const std::string& hora,
             const std::string& usuario)
    : folio_(folio), fecha_(fecha), hora_(hora), usuario_(usuario) {}

void Venta::fijarFechaHora(const std::string& fecha, const std::string& hora) {
    fecha_ = fecha;
    hora_ = hora;
}

void Venta::asignarCliente(std::int64_t id, const std::string& nombre) {
    idCliente_ = id;
    nombreCliente_ = nombre;
}

void Venta::quitarCliente() {
    idCliente_ = 0;
    nombreCliente_.clear();
}

void Venta::agregarLinea(const LineaVenta& linea) {
    if (linea.cantidad <= 0) throw std::invalid_argument("La cantidad debe ser mayor a cero.");
    for (auto& existente : lineas_) {
        if (existente.codigo == linea.codigo) {
            existente.cantidad += linea.cantidad;
            return;
        }
    }
    lineas_.push_back(linea);
}

bool Venta::quitarLinea(const std::string& codigo) {
    const auto it = std::find_if(lineas_.begin(), lineas_.end(),
                                 [&](const LineaVenta& l) { return l.codigo == codigo; });
    if (it == lineas_.end()) return false;
    lineas_.erase(it);
    return true;
}

bool Venta::fijarCantidad(const std::string& codigo, int cantidad) {
    if (cantidad <= 0) return false;
    for (auto& l : lineas_) {
        if (l.codigo == codigo) {
            l.cantidad = cantidad;
            return true;
        }
    }
    return false;
}

bool Venta::fijarDescuentoLinea(const std::string& codigo, const Descuento& descuento) {
    for (auto& l : lineas_) {
        if (l.codigo == codigo) {
            l.descuento = descuento;
            return true;
        }
    }
    return false;
}

const LineaVenta* Venta::buscarLinea(const std::string& codigo) const {
    for (const auto& l : lineas_) {
        if (l.codigo == codigo) return &l;
    }
    return nullptr;
}

void Venta::vaciar() {
    lineas_.clear();
    descuentoGeneral_ = Descuento{};
    limpiarPagos();
}

Centavos Venta::subtotalBruto() const {
    Centavos s = 0;
    for (const auto& l : lineas_) s += l.bruto();
    return s;
}

Centavos Venta::descuentosLineas() const {
    Centavos s = 0;
    for (const auto& l : lineas_) s += l.descuentoMonto();
    return s;
}

Centavos Venta::subtotalLineas() const { return subtotalBruto() - descuentosLineas(); }

Centavos Venta::descuentoGeneralMonto() const {
    return descuentoGeneral_.calcular(subtotalLineas());
}

Centavos Venta::total() const { return subtotalLineas() - descuentoGeneralMonto(); }

Centavos Venta::costoTotal() const {
    Centavos s = 0;
    for (const auto& l : lineas_) s += l.costoTotal();
    return s;
}

int Venta::cantidadArticulos() const {
    int n = 0;
    for (const auto& l : lineas_) n += l.cantidad;
    return n;
}

void Venta::registrarPago(const PagoVenta& pago) {
    if (pago.monto <= 0) throw std::invalid_argument("El monto del pago debe ser mayor a cero.");
    pagos_.push_back(pago);
}

void Venta::limpiarPagos() {
    pagos_.clear();
    efectivoRecibido_ = 0;
    cambio_ = 0;
}

void Venta::registrarEfectivo(Centavos recibido, Centavos cambio) {
    efectivoRecibido_ = recibido;
    cambio_ = cambio;
}

Centavos Venta::totalPagado() const {
    Centavos s = 0;
    for (const auto& p : pagos_) s += p.monto;
    return s;
}

Centavos Venta::pagadoCon(MetodoPago metodo) const {
    Centavos s = 0;
    for (const auto& p : pagos_) {
        if (p.metodo == metodo) s += p.monto;
    }
    return s;
}

void Venta::cancelar(const std::string& usuario, const std::string& fecha,
                     const std::string& motivo) {
    estado_ = EstadoVenta::Cancelada;
    canceladaPor_ = usuario;
    fechaCancelacion_ = fecha;
    motivoCancelacion_ = motivo;
}

std::string Venta::folioTexto() const {
    return util::padIzq(std::to_string(folio_), 6, '0');
}

// =====================================================================
// Persistencia
// =====================================================================

const std::vector<std::string>& Venta::encabezadoCabecera() {
    static const std::vector<std::string> e = {
        "folio",           "fecha",          "hora",        "usuario",
        "id_cliente",      "nombre_cliente", "desc_tipo",   "desc_valor",
        "efectivo_recibido", "cambio",       "estado",      "cancelada_por",
        "fecha_cancelacion", "motivo_cancelacion"};
    return e;
}

const std::vector<std::string>& Venta::encabezadoLineas() {
    static const std::vector<std::string> e = {"folio",  "codigo", "nombre",    "cantidad",
                                               "precio", "costo",  "desc_tipo", "desc_valor"};
    return e;
}

const std::vector<std::string>& Venta::encabezadoPagos() {
    static const std::vector<std::string> e = {"folio", "metodo", "monto"};
    return e;
}

std::vector<std::string> Venta::aCamposCabecera() const {
    return {std::to_string(folio_),
            fecha_,
            hora_,
            usuario_,
            std::to_string(idCliente_),
            nombreCliente_,
            codigo(descuentoGeneral_.tipo),
            std::to_string(descuentoGeneral_.valor),
            std::to_string(efectivoRecibido_),
            std::to_string(cambio_),
            codigo(estado_),
            canceladaPor_,
            fechaCancelacion_,
            motivoCancelacion_};
}

std::vector<std::vector<std::string>> Venta::aCamposLineas() const {
    std::vector<std::vector<std::string>> filas;
    filas.reserve(lineas_.size());
    for (const auto& l : lineas_) {
        filas.push_back({std::to_string(folio_), l.codigo, l.nombre, std::to_string(l.cantidad),
                         std::to_string(l.precioUnitario), std::to_string(l.costoUnitario),
                         codigo(l.descuento.tipo), std::to_string(l.descuento.valor)});
    }
    return filas;
}

std::vector<std::vector<std::string>> Venta::aCamposPagos() const {
    std::vector<std::vector<std::string>> filas;
    filas.reserve(pagos_.size());
    for (const auto& p : pagos_) {
        filas.push_back({std::to_string(folio_), codigo(p.metodo), std::to_string(p.monto)});
    }
    return filas;
}

std::optional<Venta> Venta::desdeCamposCabecera(const std::vector<std::string>& c) {
    if (c.size() != 14) return std::nullopt;
    const auto folio = util::parseEntero(c[0]);
    const auto idCliente = util::parseEntero(c[4]);
    const auto descValor = util::parseEntero(c[7]);
    const auto recibido = util::parseEntero(c[8]);
    const auto cambio = util::parseEntero(c[9]);
    TipoDescuento tipo;
    EstadoVenta estado;
    if (!folio || *folio <= 0 || !idCliente || !descValor || !recibido || !cambio) {
        return std::nullopt;
    }
    if (!desdeCodigo(c[6], tipo) || !desdeCodigo(c[10], estado)) return std::nullopt;
    const auto descuento = Descuento::crear(tipo, *descValor);
    if (!descuento) return std::nullopt;

    Venta v(*folio, c[1], c[2], c[3]);
    v.idCliente_ = *idCliente;
    v.nombreCliente_ = c[5];
    v.descuentoGeneral_ = *descuento;
    v.efectivoRecibido_ = *recibido;
    v.cambio_ = *cambio;
    v.estado_ = estado;
    v.canceladaPor_ = c[11];
    v.fechaCancelacion_ = c[12];
    v.motivoCancelacion_ = c[13];
    return v;
}

std::optional<std::pair<std::int64_t, LineaVenta>> Venta::lineaDesdeCampos(
    const std::vector<std::string>& c) {
    if (c.size() != 8) return std::nullopt;
    const auto folio = util::parseEntero(c[0]);
    const auto cantidad = util::parseEntero(c[3]);
    const auto precio = util::parseEntero(c[4]);
    const auto costo = util::parseEntero(c[5]);
    const auto descValor = util::parseEntero(c[7]);
    TipoDescuento tipo;
    if (!folio || !cantidad || *cantidad <= 0 || !precio || !costo || !descValor ||
        !desdeCodigo(c[6], tipo) || c[1].empty()) {
        return std::nullopt;
    }
    const auto descuento = Descuento::crear(tipo, *descValor);
    if (!descuento) return std::nullopt;

    LineaVenta l;
    l.codigo = c[1];
    l.nombre = c[2];
    l.cantidad = static_cast<int>(*cantidad);
    l.precioUnitario = *precio;
    l.costoUnitario = *costo;
    l.descuento = *descuento;
    return std::make_pair(*folio, l);
}

std::optional<std::pair<std::int64_t, PagoVenta>> Venta::pagoDesdeCampos(
    const std::vector<std::string>& c) {
    if (c.size() != 3) return std::nullopt;
    const auto folio = util::parseEntero(c[0]);
    const auto monto = util::parseEntero(c[2]);
    MetodoPago metodo;
    if (!folio || !monto || *monto <= 0 || !desdeCodigo(c[1], metodo)) return std::nullopt;
    return std::make_pair(*folio, PagoVenta{metodo, *monto});
}

}  // namespace pos
