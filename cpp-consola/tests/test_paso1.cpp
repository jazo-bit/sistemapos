// Pruebas del Paso 1: utilidades, modelos y persistencia.
// Sin frameworks externos: un mini-arnés con CHECK.

#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <stdexcept>

#include "Persistencia.hpp"
#include "Utils.hpp"

using namespace pos;
namespace fs = std::filesystem;

static int g_total = 0;
static int g_fallos = 0;

#define CHECK(cond)                                                              \
    do {                                                                         \
        ++g_total;                                                               \
        if (!(cond)) {                                                           \
            ++g_fallos;                                                          \
            std::cerr << "FALLO " << __FILE__ << ":" << __LINE__ << "  " #cond   \
                      << std::endl;                                              \
        }                                                                        \
    } while (0)

#define CHECK_THROWS(expr)                                                       \
    do {                                                                         \
        ++g_total;                                                               \
        bool lanzo = false;                                                      \
        try { (void)(expr); } catch (const std::invalid_argument&) { lanzo = true; } \
        if (!lanzo) {                                                            \
            ++g_fallos;                                                          \
            std::cerr << "FALLO (no lanzó) " << __FILE__ << ":" << __LINE__      \
                      << "  " #expr << std::endl;                                \
        }                                                                        \
    } while (0)

static void pruebaUtilidades() {
    CHECK(util::sha256Hex("abc") ==
          "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    CHECK(util::sha256Hex("") ==
          "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");

    CHECK(util::parseDinero("12") == 1200);
    CHECK(util::parseDinero("12.5") == 1250);
    CHECK(util::parseDinero("12,50") == 1250);
    CHECK(util::parseDinero("$1,234.50") == 123450);
    CHECK(!util::parseDinero("abc"));
    CHECK(!util::parseDinero("12.345"));
    CHECK(!util::parseDinero("-5"));
    CHECK(!util::parseDinero(""));
    CHECK(util::formatoDinero(123450) == "$1,234.50");
    CHECK(util::formatoDinero(-5) == "-$0.05");
    CHECK(util::formatoPorcentaje(1050) == "10.50%");
    CHECK(util::porcentajeDe(1999, 1000) == 200);  // 199.9 -> 200 (half-up)

    CHECK(util::parseEntero("42") == 42);
    CHECK(!util::parseEntero("4x2"));

    CHECK(util::fechaValida("29/02/2024"));
    CHECK(!util::fechaValida("29/02/2023"));
    CHECK(!util::fechaValida("31/04/2024"));
    CHECK(!util::fechaValida("1/1/2024"));
    CHECK(util::claveFecha("15/03/2025") == 20250315);

    const auto campos = util::csvDividir(util::csvUnir({"a,b", "di\"jo", "", "ñandú"}));
    CHECK(campos.size() == 4);
    CHECK(campos[0] == "a,b");
    CHECK(campos[1] == "di\"jo");
    CHECK(campos[2].empty());
    CHECK(campos[3] == "ñandú");
    CHECK(util::anchoVisual("ñandú") == 5);
    CHECK(util::contieneIgnorandoCaso("Coca-Cola 600ml", "COLA"));
}

static void pruebaProducto() {
    Producto p("7501", "Refresco 600ml", "Bebidas", 1000, 1800, 5, 10);
    CHECK(p.stockBajo());
    CHECK(p.hayStock(5));
    CHECK(!p.hayStock(6));
    CHECK(p.utilidadUnitaria() == 800);
    p.ajustarStock(-5);
    CHECK(p.stock() == 0);
    CHECK_THROWS(p.ajustarStock(-1));
    CHECK_THROWS(Producto("", "x", "y", 1, 1, 1, 1));
    CHECK_THROWS(Producto("a", "x", "y", -1, 1, 1, 1));

    const auto leido = Producto::desdeCampos(p.aCampos());
    CHECK(leido && leido->nombre() == "Refresco 600ml" && leido->precio() == 1800);
    CHECK(!Producto::desdeCampos({"a", "b"}));
    CHECK(!Producto::desdeCampos({"a", "b", "c", "x", "1", "1", "1"}));
}

static void pruebaCliente() {
    Cliente c(1, "Ana López", "555-1234", "29/02/2000", 5000);
    CHECK(c.cumpleHoy("29/02/2024"));
    CHECK(c.cumpleHoy("28/02/2023"));   // 29/02 se festeja el 28/02 en año no bisiesto
    CHECK(!c.cumpleHoy("01/03/2023"));
    CHECK(c.cumpleEnElMes("15/02/2025"));
    CHECK(!c.cumpleEnElMes("15/03/2025"));
    c.abonar(2000);
    CHECK(c.saldo() == 3000);
    CHECK_THROWS(c.abonar(3001));
    c.cargarDeuda(500);
    CHECK(c.saldo() == 3500);
    CHECK_THROWS(Cliente(2, "Bob", "", "31/02/2000"));

    const auto leido = Cliente::desdeCampos(c.aCampos());
    CHECK(leido && leido->saldo() == 3500 && leido->fechaNacimiento() == "29/02/2000");
}

static void pruebaUsuario() {
    Usuario u = Usuario::crear(1, "admin", "Administrador", Rol::Administrador, "secreto1");
    CHECK(u.verificarPassword("secreto1"));
    CHECK(!u.verificarPassword("secreto2"));
    CHECK_THROWS(Usuario::crear(2, "x", "x", Rol::Cajero, "123"));
    CHECK_THROWS(Usuario::crear(2, "con espacio", "x", Rol::Cajero, "1234"));

    const auto leido = Usuario::desdeCampos(u.aCampos());
    CHECK(leido && leido->verificarPassword("secreto1") && leido->esAdministrador());
    u.cambiarPassword("nueva123");
    CHECK(u.verificarPassword("nueva123") && !u.verificarPassword("secreto1"));
    u.setActivo(false);
    CHECK(!u.verificarPassword("nueva123"));
}

static Venta crearVentaEjemplo() {
    Venta v(7, "15/03/2025", "10:30:00", "cajero1");
    LineaVenta a{"A1", "Pan", 3, 1000, 600, {}};
    LineaVenta b{"B2", "Leche", 2, 2500, 2000, {}};
    v.agregarLinea(a);
    v.agregarLinea(b);
    v.agregarLinea(a);  // se fusiona: A1 pasa a cantidad 6
    v.fijarDescuentoLinea("B2", *Descuento::crear(TipoDescuento::Porcentaje, 1000));  // -10%
    v.fijarDescuentoGeneral(*Descuento::crear(TipoDescuento::Monto, 500));            // -$5.00
    v.asignarCliente(3, "Ana, \"la güera\"");
    return v;
}

static void pruebaVenta() {
    Venta v = crearVentaEjemplo();
    CHECK(v.lineas().size() == 2);
    CHECK(v.subtotalBruto() == 6 * 1000 + 2 * 2500);          // 11000
    CHECK(v.descuentosLineas() == 500);                        // 10% de 5000
    CHECK(v.subtotalLineas() == 10500);
    CHECK(v.descuentoGeneralMonto() == 500);
    CHECK(v.total() == 10000);
    CHECK(v.costoTotal() == 6 * 600 + 2 * 2000);               // 7600
    CHECK(v.utilidad() == 2400);

    v.registrarPago({MetodoPago::Efectivo, 6000});
    v.registrarPago({MetodoPago::Credito, 4000});
    v.registrarEfectivo(7000, 1000);
    CHECK(v.pagoCompleto());
    CHECK(v.pagadoCon(MetodoPago::Credito) == 4000);

    // El descuento nunca excede la base
    CHECK(Descuento::crear(TipoDescuento::Monto, 99999)->calcular(1000) == 1000);
    CHECK(!Descuento::crear(TipoDescuento::Porcentaje, 10001));
    CHECK(v.folioTexto() == "000007");

    CHECK(!v.quitarLinea("ZZ"));
    CHECK(v.quitarLinea("A1"));
    CHECK(v.lineas().size() == 1);
}

static void pruebaMovimientos() {
    MovimientoCaja gasto(1, "15/03/2025", "11:00:00", "admin", TipoMovimiento::Gasto, "Bolsas",
                         1500);
    CHECK(gasto.efectoEnEfectivo() == -1500);
    MovimientoCaja abonoTarjeta(2, "15/03/2025", "11:05:00", "cajero1",
                                TipoMovimiento::AbonoCliente, "Abono", 1000, MetodoPago::Tarjeta, 3);
    CHECK(abonoTarjeta.efectoEnEfectivo() == 0);
    MovimientoCaja apertura(3, "15/03/2025", "08:00:00", "admin", TipoMovimiento::Apertura,
                            "Fondo inicial", 50000);
    CHECK(apertura.efectoEnEfectivo() == 50000);
    CHECK_THROWS(MovimientoCaja(4, "x", "y", "u", TipoMovimiento::Gasto, "", 100));
    CHECK_THROWS(MovimientoCaja(4, "x", "y", "u", TipoMovimiento::Gasto, "c", 0));

    const auto leido = MovimientoCaja::desdeCampos(abonoTarjeta.aCampos());
    CHECK(leido && leido->idReferencia() == 3 && leido->metodo() == MetodoPago::Tarjeta);

    AjusteInventario ajuste(1, "15/03/2025", "09:00:00", "admin", "A1", "Pan", TipoAjuste::Merma,
                            4, "Caducado");
    CHECK(ajuste.deltaStock() == -4);
    CHECK(AjusteInventario::desdeCampos(ajuste.aCampos()).has_value());
    CHECK_THROWS(AjusteInventario(1, "f", "h", "u", "A1", "Pan", TipoAjuste::Merma, 1, ""));

    Trabajador t(1, "Luis", 25000);
    CHECK(RegistroAsistencia::calcularMonto(t.pagoDiario(), 150) == 37500);
    CHECK(RegistroAsistencia::calcularMonto(25001, 50) == 12501);  // half-up
    RegistroAsistencia r(1, 1, "Luis", "15/03/2025", 100, 25000, "admin");
    r.marcarPagado(9);
    const auto rl = RegistroAsistencia::desdeCampos(r.aCampos());
    CHECK(rl && rl->pagado() && rl->idMovimiento() == 9);
    CHECK(Trabajador::desdeCampos(t.aCampos()).has_value());

    CorteCaja k;
    k.id = 1; k.idApertura = 3; k.fecha = "15/03/2025"; k.hora = "20:00:00"; k.usuario = "admin";
    k.fondoInicial = 50000; k.numeroTransacciones = 12; k.efectivoEsperado = 99000;
    k.efectivoContado = 98500; k.diferencia = -500;
    const auto kl = CorteCaja::desdeCampos(k.aCampos());
    CHECK(kl && kl->diferencia == -500 && kl->numeroTransacciones == 12);
}

static void pruebaPersistencia() {
    const fs::path raiz = fs::temp_directory_path() / "sistemapos_test_paso1";
    fs::remove_all(raiz);

    {
        Persistencia db(raiz);
        CHECK(fs::is_directory(raiz / "data"));
        CHECK(fs::is_directory(raiz / "tickets"));
        CHECK(db.productos().cargar().empty());  // primera ejecución: sin archivos

        db.productos().guardar({Producto("A1", "Pan, integral", "Panadería", 600, 1000, 20, 5),
                                Producto("B2", "Leche \"entera\"", "Lácteos", 2000, 2500, 3, 4)});
        db.clientes().guardar({Cliente(1, "Ana", "555", "15/03/1990", 1200)});
        db.usuarios().guardar({Usuario::crear(1, "admin", "Admin", Rol::Administrador, "clave1")});
        db.movimientos().anexar(MovimientoCaja(1, "15/03/2025", "08:00:00", "admin",
                                               TipoMovimiento::Apertura, "Fondo", 50000));
        db.movimientos().anexar(MovimientoCaja(2, "15/03/2025", "09:00:00", "admin",
                                               TipoMovimiento::Gasto, "Hielo", 3000));

        Venta v1 = crearVentaEjemplo();
        v1.registrarPago({MetodoPago::Efectivo, 10000});
        v1.registrarEfectivo(10000, 0);
        db.guardarVentas({v1});

        Venta v2(8, "15/03/2025", "12:00:00", "cajero1");
        v2.agregarLinea(LineaVenta{"A1", "Pan, integral", 1, 1000, 600, {}});
        v2.registrarPago({MetodoPago::Tarjeta, 1000});
        db.anexarVenta(v2);

        CHECK(db.siguienteId("folio") == 1);
        CHECK(db.siguienteId("folio") == 2);
        db.asegurarMinimo("folio", 10);
        CHECK(db.siguienteId("folio") == 11);

        ConfigNegocio cfg;
        cfg.nombre = "Abarrotes \"El Sol\"";
        cfg.descuentoCumpleanosBp = 1500;
        db.guardarConfig(cfg);
    }

    {
        Persistencia db(raiz);  // simula reabrir el programa
        const auto productos = db.productos().cargar();
        CHECK(productos.size() == 2);
        CHECK(productos[0].nombre() == "Pan, integral");
        CHECK(productos[1].nombre() == "Leche \"entera\"");
        CHECK(productos[1].stockBajo());

        const auto clientes = db.clientes().cargar();
        CHECK(clientes.size() == 1 && clientes[0].saldo() == 1200);

        const auto usuarios = db.usuarios().cargar();
        CHECK(usuarios.size() == 1 && usuarios[0].verificarPassword("clave1"));

        CHECK(db.movimientos().cargar().size() == 2);

        const auto ventas = db.cargarVentas();
        CHECK(ventas.size() == 2);
        CHECK(ventas[0].folio() == 7);
        CHECK(ventas[0].lineas().size() == 2);
        CHECK(ventas[0].total() == 10000);
        CHECK(ventas[0].nombreCliente() == "Ana, \"la güera\"");
        CHECK(ventas[0].pagos().size() == 1);
        CHECK(ventas[1].folio() == 8 && ventas[1].total() == 1000);
        CHECK(ventas[1].pagadoCon(MetodoPago::Tarjeta) == 1000);

        CHECK(db.siguienteId("folio") == 12);  // el contador sobrevivió al reinicio

        const auto cfg = db.cargarConfig();
        CHECK(cfg.nombre == "Abarrotes \"El Sol\"" && cfg.descuentoCumpleanosBp == 1500);
        CHECK(db.advertencias().empty());
    }

    // Línea corrupta: se omite con advertencia y el resto se carga.
    {
        Persistencia db(raiz);
        {
            std::ofstream f(raiz / "data" / "productos.csv", std::ios::app);
            f << "basura,sin,suficientes,campos\n";
        }
        const auto productos = db.productos().cargar();
        CHECK(productos.size() == 2);
        CHECK(db.advertencias().size() == 1);
    }

    fs::remove_all(raiz);
}

int main() {
    pruebaUtilidades();
    pruebaProducto();
    pruebaCliente();
    pruebaUsuario();
    pruebaVenta();
    pruebaMovimientos();
    pruebaPersistencia();

    std::cout << (g_total - g_fallos) << "/" << g_total << " verificaciones correctas\n";
    return g_fallos == 0 ? EXIT_SUCCESS : EXIT_FAILURE;
}
