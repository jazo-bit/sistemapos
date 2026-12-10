#include "Utils.hpp"

#include <algorithm>
#include <array>
#include <cctype>
#include <cstdio>
#include <ctime>
#include <random>

namespace pos::util {

// =====================================================================
// Texto
// =====================================================================

std::string trim(const std::string& texto) {
    std::size_t i = 0;
    std::size_t j = texto.size();
    while (i < j && std::isspace(static_cast<unsigned char>(texto[i]))) ++i;
    while (j > i && std::isspace(static_cast<unsigned char>(texto[j - 1]))) --j;
    return texto.substr(i, j - i);
}

std::string aMinusculas(std::string texto) {
    for (char& c : texto) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    return texto;
}

bool contieneIgnorandoCaso(const std::string& texto, const std::string& patron) {
    if (patron.empty()) return true;
    return aMinusculas(texto).find(aMinusculas(patron)) != std::string::npos;
}

std::vector<std::string> dividir(const std::string& texto, char separador) {
    std::vector<std::string> partes;
    std::string actual;
    for (char c : texto) {
        if (c == separador) {
            partes.push_back(actual);
            actual.clear();
        } else {
            actual += c;
        }
    }
    partes.push_back(actual);
    return partes;
}

std::size_t anchoVisual(const std::string& texto) {
    std::size_t n = 0;
    for (unsigned char c : texto) {
        if ((c & 0xC0) != 0x80) ++n;  // omite bytes de continuación UTF-8
    }
    return n;
}

std::string padDer(const std::string& texto, std::size_t ancho, char relleno) {
    const std::size_t w = anchoVisual(texto);
    return w >= ancho ? texto : texto + std::string(ancho - w, relleno);
}

std::string padIzq(const std::string& texto, std::size_t ancho, char relleno) {
    const std::size_t w = anchoVisual(texto);
    return w >= ancho ? texto : std::string(ancho - w, relleno) + texto;
}

std::string truncar(const std::string& texto, std::size_t ancho) {
    std::size_t cuenta = 0;
    for (std::size_t i = 0; i < texto.size(); ++i) {
        if ((static_cast<unsigned char>(texto[i]) & 0xC0) != 0x80) {
            if (cuenta == ancho) return texto.substr(0, i);
            ++cuenta;
        }
    }
    return texto;
}

std::string repetir(const std::string& unidad, std::size_t veces) {
    std::string r;
    r.reserve(unidad.size() * veces);
    for (std::size_t i = 0; i < veces; ++i) r += unidad;
    return r;
}

// =====================================================================
// CSV
// =====================================================================

std::string csvEscapar(const std::string& campo) {
    std::string limpio = campo;
    for (char& c : limpio) {
        if (c == '\n' || c == '\r') c = ' ';  // un registro = una línea
    }
    if (limpio.find_first_of(",\"") == std::string::npos) return limpio;
    std::string r = "\"";
    for (char c : limpio) {
        if (c == '"') r += "\"\"";
        else r += c;
    }
    r += '"';
    return r;
}

std::string csvUnir(const std::vector<std::string>& campos) {
    std::string linea;
    for (std::size_t i = 0; i < campos.size(); ++i) {
        if (i > 0) linea += ',';
        linea += csvEscapar(campos[i]);
    }
    return linea;
}

std::vector<std::string> csvDividir(const std::string& linea) {
    std::vector<std::string> campos;
    std::string actual;
    bool enComillas = false;
    for (std::size_t i = 0; i < linea.size(); ++i) {
        const char c = linea[i];
        if (enComillas) {
            if (c == '"') {
                if (i + 1 < linea.size() && linea[i + 1] == '"') {
                    actual += '"';
                    ++i;
                } else {
                    enComillas = false;
                }
            } else {
                actual += c;
            }
        } else if (c == '"') {
            enComillas = true;
        } else if (c == ',') {
            campos.push_back(actual);
            actual.clear();
        } else {
            actual += c;
        }
    }
    campos.push_back(actual);
    return campos;
}

// =====================================================================
// Números y dinero
// =====================================================================

namespace {

bool soloDigitos(const std::string& s) {
    return std::all_of(s.begin(), s.end(),
                       [](unsigned char c) { return std::isdigit(c) != 0; });
}

std::string agruparMiles(const std::string& digitos) {
    std::string r;
    const std::size_t n = digitos.size();
    for (std::size_t i = 0; i < n; ++i) {
        r += digitos[i];
        const std::size_t restantes = n - i - 1;
        if (restantes > 0 && restantes % 3 == 0) r += ',';
    }
    return r;
}

std::tm tiempoLocal() {
    std::time_t t = std::time(nullptr);
    std::tm resultado{};
#ifdef _WIN32
    localtime_s(&resultado, &t);
#else
    localtime_r(&t, &resultado);
#endif
    return resultado;
}

int diasEnMes(int mes, int anio) {
    static const int dias[] = {31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
    if (mes == 2 && esBisiesto(anio)) return 29;
    return dias[mes - 1];
}

}  // namespace

std::optional<std::int64_t> parseEntero(const std::string& texto) {
    const std::string s = trim(texto);
    if (s.empty()) return std::nullopt;
    std::size_t i = 0;
    bool negativo = false;
    if (s[0] == '-' || s[0] == '+') {
        negativo = (s[0] == '-');
        i = 1;
    }
    if (i >= s.size() || s.size() - i > 18) return std::nullopt;
    std::int64_t valor = 0;
    for (; i < s.size(); ++i) {
        if (!std::isdigit(static_cast<unsigned char>(s[i]))) return std::nullopt;
        valor = valor * 10 + (s[i] - '0');
    }
    return negativo ? -valor : valor;
}

std::optional<std::int64_t> parseDecimal2(const std::string& texto) {
    std::string s = trim(texto);
    if (!s.empty() && s[0] == '$') s = trim(s.substr(1));
    if (s.empty()) return std::nullopt;

    const bool hayPunto = s.find('.') != std::string::npos;
    const bool hayComa = s.find(',') != std::string::npos;
    if (hayPunto && hayComa) {
        s.erase(std::remove(s.begin(), s.end(), ','), s.end());  // comas = miles
    } else if (hayComa) {
        std::replace(s.begin(), s.end(), ',', '.');  // coma = decimal
    }

    const auto pos = s.find('.');
    const std::string entera = (pos == std::string::npos) ? s : s.substr(0, pos);
    std::string fraccion = (pos == std::string::npos) ? "" : s.substr(pos + 1);

    if (entera.empty() && fraccion.empty()) return std::nullopt;
    if (entera.size() > 12 || fraccion.size() > 2) return std::nullopt;
    if (!soloDigitos(entera) || !soloDigitos(fraccion)) return std::nullopt;

    while (fraccion.size() < 2) fraccion += '0';
    std::int64_t valor = 0;
    for (char c : entera) valor = valor * 10 + (c - '0');
    return valor * 100 + (fraccion[0] - '0') * 10 + (fraccion[1] - '0');
}

std::string formatoDecimal2(std::int64_t centesimas) {
    const bool negativo = centesimas < 0;
    const std::int64_t a = negativo ? -centesimas : centesimas;
    char dec[8];
    std::snprintf(dec, sizeof dec, "%02lld", static_cast<long long>(a % 100));
    return std::string(negativo ? "-" : "") + std::to_string(a / 100) + "." + dec;
}

std::string formatoDinero(Centavos monto) {
    const bool negativo = monto < 0;
    const std::int64_t a = negativo ? -monto : monto;
    char dec[8];
    std::snprintf(dec, sizeof dec, "%02lld", static_cast<long long>(a % 100));
    return std::string(negativo ? "-$" : "$") + agruparMiles(std::to_string(a / 100)) + "." + dec;
}

std::string formatoPorcentaje(std::int64_t puntosBase) {
    return formatoDecimal2(puntosBase) + "%";
}

Centavos porcentajeDe(Centavos base, std::int64_t puntosBase) {
    return (base * puntosBase + 5000) / 10000;
}

// =====================================================================
// Fechas
// =====================================================================

std::string fechaHoy() {
    const std::tm tm = tiempoLocal();
    char buf[16];
    std::strftime(buf, sizeof buf, "%d/%m/%Y", &tm);
    return buf;
}

std::string horaAhora() {
    const std::tm tm = tiempoLocal();
    char buf[16];
    std::strftime(buf, sizeof buf, "%H:%M:%S", &tm);
    return buf;
}

bool esBisiesto(int anio) {
    return (anio % 4 == 0 && anio % 100 != 0) || anio % 400 == 0;
}

bool parseFecha(const std::string& fecha, int& dia, int& mes, int& anio) {
    if (fecha.size() != 10 || fecha[2] != '/' || fecha[5] != '/') return false;
    const std::string d = fecha.substr(0, 2);
    const std::string m = fecha.substr(3, 2);
    const std::string a = fecha.substr(6, 4);
    if (!soloDigitos(d) || !soloDigitos(m) || !soloDigitos(a)) return false;
    const int di = std::stoi(d);
    const int me = std::stoi(m);
    const int an = std::stoi(a);
    if (an < 1900 || an > 2100 || me < 1 || me > 12) return false;
    if (di < 1 || di > diasEnMes(me, an)) return false;
    dia = di;
    mes = me;
    anio = an;
    return true;
}

bool fechaValida(const std::string& fecha) {
    int d = 0, m = 0, a = 0;
    return parseFecha(fecha, d, m, a);
}

int claveFecha(const std::string& fecha) {
    int d = 0, m = 0, a = 0;
    if (!parseFecha(fecha, d, m, a)) return 0;
    return a * 10000 + m * 100 + d;
}

// =====================================================================
// Seguridad: SHA-256 (FIPS 180-4) + sal + estiramiento por iteraciones.
// Es suficiente para un sistema local sin dependencias; en un sistema
// expuesto a red se recomienda argon2/bcrypt.
// =====================================================================

namespace {

constexpr std::array<std::uint32_t, 64> kK = {
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2};

inline std::uint32_t rotr(std::uint32_t x, int n) { return (x >> n) | (x << (32 - n)); }

constexpr int kIteraciones = 5000;

}  // namespace

std::string sha256Hex(const std::string& datos) {
    std::uint32_t h[8] = {0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
                          0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19};

    std::vector<std::uint8_t> msg(datos.begin(), datos.end());
    const std::uint64_t bits = static_cast<std::uint64_t>(datos.size()) * 8;
    msg.push_back(0x80);
    while (msg.size() % 64 != 56) msg.push_back(0);
    for (int i = 7; i >= 0; --i) msg.push_back(static_cast<std::uint8_t>((bits >> (i * 8)) & 0xff));

    for (std::size_t off = 0; off < msg.size(); off += 64) {
        std::uint32_t w[64];
        for (int i = 0; i < 16; ++i) {
            w[i] = (static_cast<std::uint32_t>(msg[off + i * 4]) << 24) |
                   (static_cast<std::uint32_t>(msg[off + i * 4 + 1]) << 16) |
                   (static_cast<std::uint32_t>(msg[off + i * 4 + 2]) << 8) |
                   static_cast<std::uint32_t>(msg[off + i * 4 + 3]);
        }
        for (int i = 16; i < 64; ++i) {
            const std::uint32_t s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >> 3);
            const std::uint32_t s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16] + s0 + w[i - 7] + s1;
        }
        std::uint32_t a = h[0], b = h[1], c = h[2], d = h[3];
        std::uint32_t e = h[4], f = h[5], g = h[6], hh = h[7];
        for (int i = 0; i < 64; ++i) {
            const std::uint32_t S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
            const std::uint32_t ch = (e & f) ^ (~e & g);
            const std::uint32_t t1 = hh + S1 + ch + kK[i] + w[i];
            const std::uint32_t S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
            const std::uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
            const std::uint32_t t2 = S0 + maj;
            hh = g; g = f; f = e; e = d + t1;
            d = c; c = b; b = a; a = t1 + t2;
        }
        h[0] += a; h[1] += b; h[2] += c; h[3] += d;
        h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
    }

    static const char* hex = "0123456789abcdef";
    std::string salida;
    salida.reserve(64);
    for (std::uint32_t palabra : h) {
        for (int i = 7; i >= 0; --i) salida += hex[(palabra >> (i * 4)) & 0xf];
    }
    return salida;
}

std::string generarSal() {
    std::random_device rd;
    std::mt19937_64 gen(rd());
    std::uniform_int_distribution<int> dist(0, 15);
    static const char* hex = "0123456789abcdef";
    std::string sal;
    for (int i = 0; i < 32; ++i) sal += hex[dist(gen)];
    return sal;
}

std::string hashPassword(const std::string& password, const std::string& sal) {
    std::string h = sha256Hex(sal + password);
    for (int i = 0; i < kIteraciones; ++i) h = sha256Hex(h + sal + password);
    return h;
}

bool igualesTiempoConstante(const std::string& a, const std::string& b) {
    if (a.size() != b.size()) return false;
    unsigned char diferencia = 0;
    for (std::size_t i = 0; i < a.size(); ++i) {
        diferencia |= static_cast<unsigned char>(a[i] ^ b[i]);
    }
    return diferencia == 0;
}

}  // namespace pos::util
