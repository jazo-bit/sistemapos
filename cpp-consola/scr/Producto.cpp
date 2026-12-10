#include "Producto.hpp"

#include <stdexcept>

#include "Utils.hpp"

namespace pos {

Producto::Producto(const std::string& codigo, const std::string& nombre,
                   const std::string& categoria, Centavos costo, Centavos precio, int stock,
                   int stockMinimo)
    : codigo_(util::trim(codigo)),
      nombre_(util::trim(nombre)),
      categoria_(util::trim(categoria)),
      costo_(costo),
      precio_(precio),
      stock_(stock),
      stockMinimo_(stockMinimo) {
    if (codigo_.empty()) throw std::invalid_argument("El código del producto no puede estar vacío.");
    if (nombre_.empty()) throw std::invalid_argument("El nombre del producto no puede estar vacío.");
    if (costo_ < 0) throw std::invalid_argument("El precio de costo no puede ser negativo.");
    if (precio_ < 0) throw std::invalid_argument("El precio de venta no puede ser negativo.");
    if (stock_ < 0) throw std::invalid_argument("El stock no puede ser negativo.");
    if (stockMinimo_ < 0) throw std::invalid_argument("El stock mínimo no puede ser negativo.");
    if (categoria_.empty()) categoria_ = "General";
}

void Producto::setNombre(const std::string& nombre) {
    const std::string n = util::trim(nombre);
    if (n.empty()) throw std::invalid_argument("El nombre del producto no puede estar vacío.");
    nombre_ = n;
}

void Producto::setCategoria(const std::string& categoria) {
    const std::string c = util::trim(categoria);
    categoria_ = c.empty() ? "General" : c;
}

void Producto::setCosto(Centavos costo) {
    if (costo < 0) throw std::invalid_argument("El precio de costo no puede ser negativo.");
    costo_ = costo;
}

void Producto::setPrecio(Centavos precio) {
    if (precio < 0) throw std::invalid_argument("El precio de venta no puede ser negativo.");
    precio_ = precio;
}

void Producto::setStock(int stock) {
    if (stock < 0) throw std::invalid_argument("El stock no puede ser negativo.");
    stock_ = stock;
}

void Producto::setStockMinimo(int stockMinimo) {
    if (stockMinimo < 0) throw std::invalid_argument("El stock mínimo no puede ser negativo.");
    stockMinimo_ = stockMinimo;
}

void Producto::ajustarStock(int delta) {
    const long long nuevo = static_cast<long long>(stock_) + delta;
    if (nuevo < 0) throw std::invalid_argument("Stock insuficiente para '" + nombre_ + "'.");
    if (nuevo > 2000000000LL) throw std::invalid_argument("El stock resultante es demasiado grande.");
    stock_ = static_cast<int>(nuevo);
}

const std::vector<std::string>& Producto::encabezado() {
    static const std::vector<std::string> e = {"codigo", "nombre", "categoria", "costo",
                                               "precio", "stock",  "stock_minimo"};
    return e;
}

std::vector<std::string> Producto::aCampos() const {
    return {codigo_,
            nombre_,
            categoria_,
            std::to_string(costo_),
            std::to_string(precio_),
            std::to_string(stock_),
            std::to_string(stockMinimo_)};
}

std::optional<Producto> Producto::desdeCampos(const std::vector<std::string>& c) {
    if (c.size() != 7) return std::nullopt;
    const auto costo = util::parseEntero(c[3]);
    const auto precio = util::parseEntero(c[4]);
    const auto stock = util::parseEntero(c[5]);
    const auto minimo = util::parseEntero(c[6]);
    if (!costo || !precio || !stock || !minimo) return std::nullopt;
    try {
        return Producto(c[0], c[1], c[2], *costo, *precio, static_cast<int>(*stock),
                        static_cast<int>(*minimo));
    } catch (const std::invalid_argument&) {
        return std::nullopt;
    }
}

}  // namespace pos
