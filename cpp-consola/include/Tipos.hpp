#pragma once
// Tipos fundamentales y enumeraciones del dominio de SistemaPOS.
//
// Todo el dinero se maneja en CENTAVOS (entero de 64 bits) para evitar los
// errores de redondeo de float/double. Los porcentajes se manejan en
// "puntos base" (centésimas de punto porcentual): 10.50 % == 1050.

#include <cstdint>
#include <string>

namespace pos {

using Centavos = std::int64_t;

enum class Rol { Administrador, Cajero };
enum class MetodoPago { Efectivo, Tarjeta, Transferencia, Credito };
enum class TipoDescuento { Ninguno, Porcentaje, Monto };
enum class EstadoVenta { Completada, Cancelada };
enum class TipoMovimiento { Apertura, Gasto, Retiro, PagoNomina, AbonoCliente };
enum class TipoAjuste { Entrada, Merma };

// codigo(): identificador estable que se guarda en los archivos.
// etiqueta(): texto legible para mostrar al usuario.
// desdeCodigo(): interpreta un código de archivo; devuelve false si es inválido.
std::string codigo(Rol valor);
std::string etiqueta(Rol valor);
bool desdeCodigo(const std::string& texto, Rol& salida);

std::string codigo(MetodoPago valor);
std::string etiqueta(MetodoPago valor);
bool desdeCodigo(const std::string& texto, MetodoPago& salida);

std::string codigo(TipoDescuento valor);
std::string etiqueta(TipoDescuento valor);
bool desdeCodigo(const std::string& texto, TipoDescuento& salida);

std::string codigo(EstadoVenta valor);
std::string etiqueta(EstadoVenta valor);
bool desdeCodigo(const std::string& texto, EstadoVenta& salida);

std::string codigo(TipoMovimiento valor);
std::string etiqueta(TipoMovimiento valor);
bool desdeCodigo(const std::string& texto, TipoMovimiento& salida);

std::string codigo(TipoAjuste valor);
std::string etiqueta(TipoAjuste valor);
bool desdeCodigo(const std::string& texto, TipoAjuste& salida);

}  // namespace pos
