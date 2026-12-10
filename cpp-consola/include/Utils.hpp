#pragma once
// Utilidades generales: texto, CSV, dinero, fechas, relleno para tickets,
// colores ANSI y hashing de contraseñas.

#include <cstddef>
#include <cstdint>
#include <optional>
#include <string>
#include <vector>

#include "Tipos.hpp"

namespace pos::ansi {
inline constexpr const char* reset = "\033[0m";
inline constexpr const char* negrita = "\033[1m";
inline constexpr const char* rojo = "\033[31m";
inline constexpr const char* verde = "\033[32m";
inline constexpr const char* amarillo = "\033[33m";
inline constexpr const char* azul = "\033[34m";
inline constexpr const char* magenta = "\033[35m";
inline constexpr const char* cian = "\033[36m";
inline constexpr const char* gris = "\033[90m";
}  // namespace pos::ansi

namespace pos::util {

// ---------- Texto ----------
std::string trim(const std::string& texto);
std::string aMinusculas(std::string texto);
bool contieneIgnorandoCaso(const std::string& texto, const std::string& patron);
std::vector<std::string> dividir(const std::string& texto, char separador);

// Ancho visual aproximado (cuenta caracteres UTF-8, no bytes).
std::size_t anchoVisual(const std::string& texto);
std::string padDer(const std::string& texto, std::size_t ancho, char relleno = ' ');
std::string padIzq(const std::string& texto, std::size_t ancho, char relleno = ' ');
std::string truncar(const std::string& texto, std::size_t ancho);
std::string repetir(const std::string& unidad, std::size_t veces);

// ---------- CSV ----------
std::string csvEscapar(const std::string& campo);
std::string csvUnir(const std::vector<std::string>& campos);
std::vector<std::string> csvDividir(const std::string& linea);

// ---------- Números y dinero ----------
// Todas devuelven std::nullopt ante entrada inválida (nunca lanzan).
std::optional<std::int64_t> parseEntero(const std::string& texto);
// "12", "12.5", "12,50", "$1,234.50" -> 1200, 1250, 1250, 123450
std::optional<std::int64_t> parseDecimal2(const std::string& texto);
inline std::optional<Centavos> parseDinero(const std::string& texto) { return parseDecimal2(texto); }

std::string formatoDecimal2(std::int64_t centesimas);   // 1050 -> "10.50"
std::string formatoDinero(Centavos monto);              // 123450 -> "$1,234.50"
std::string formatoPorcentaje(std::int64_t puntosBase); // 1050 -> "10.50%"
// base * puntosBase / 10000 con redondeo half-up (base >= 0).
Centavos porcentajeDe(Centavos base, std::int64_t puntosBase);

// ---------- Fechas (formato DD/MM/AAAA) ----------
std::string fechaHoy();
std::string horaAhora();
bool esBisiesto(int anio);
bool parseFecha(const std::string& fecha, int& dia, int& mes, int& anio);
bool fechaValida(const std::string& fecha);
// AAAAMMDD para comparar/ordenar fechas; 0 si es inválida.
int claveFecha(const std::string& fecha);

// ---------- Seguridad ----------
std::string sha256Hex(const std::string& datos);
std::string generarSal();
std::string hashPassword(const std::string& password, const std::string& sal);
bool igualesTiempoConstante(const std::string& a, const std::string& b);

}  // namespace pos::util
