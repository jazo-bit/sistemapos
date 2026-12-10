#pragma once

#include <optional>
#include <string>
#include <vector>

#include "Tipos.hpp"

namespace pos {

class Producto {
public:
    Producto() = default;
    // Lanza std::invalid_argument si algún dato es inválido.
    Producto(const std::string& codigo, const std::string& nombre, const std::string& categoria,
             Centavos costo, Centavos precio, int stock, int stockMinimo);

    const std::string& codigo() const { return codigo_; }
    const std::string& nombre() const { return nombre_; }
    const std::string& categoria() const { return categoria_; }
    Centavos costo() const { return costo_; }
    Centavos precio() const { return precio_; }
    int stock() const { return stock_; }
    int stockMinimo() const { return stockMinimo_; }

    void setNombre(const std::string& nombre);
    void setCategoria(const std::string& categoria);
    void setCosto(Centavos costo);
    void setPrecio(Centavos precio);
    void setStock(int stock);
    void setStockMinimo(int stockMinimo);

    // delta positivo = entrada, negativo = salida. Lanza si el stock quedaría < 0.
    void ajustarStock(int delta);

    bool hayStock(int cantidad) const { return cantidad > 0 && stock_ >= cantidad; }
    bool stockBajo() const { return stock_ <= stockMinimo_; }
    Centavos utilidadUnitaria() const { return precio_ - costo_; }

    // Persistencia
    static const std::vector<std::string>& encabezado();
    std::vector<std::string> aCampos() const;
    static std::optional<Producto> desdeCampos(const std::vector<std::string>& campos);

private:
    std::string codigo_;
    std::string nombre_;
    std::string categoria_;
    Centavos costo_ = 0;
    Centavos precio_ = 0;
    int stock_ = 0;
    int stockMinimo_ = 0;
};

}  // namespace pos
