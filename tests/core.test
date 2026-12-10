// Pruebas del núcleo (sin DOM). Ejecutar: node tests/core.test.js
'use strict';
const assert = require('assert');
const path = require('path');
const www = path.join(__dirname, '..', 'www', 'js');
require(path.join(www, 'sha256.js'));
require(path.join(www, 'domain.js'));
require(path.join(www, 'store.js'));
require(path.join(www, 'services.js'));
const POS = globalThis.POS;
const D = POS.Domain;

let total = 0, fallos = 0;
async function prueba(nombre, fn) {
  total++;
  try { await fn(); } catch (e) { fallos++; console.error('FALLO:', nombre, '\n  ', e.stack.split('\n').slice(0, 3).join('\n   ')); }
}
async function lanza(fn, fragmento) {
  let err = null;
  try { await fn(); } catch (e) { err = e; }
  assert(err, 'debía lanzar un error');
  assert(err instanceof POS.PosError, 'debía ser PosError, fue: ' + err);
  if (fragmento) assert(err.message.includes(fragmento), `mensaje "${err.message}" no contiene "${fragmento}"`);
}

async function nuevoSistema() {
  const store = Object.create(POS.Store);
  store.datos = {}; store.contadores = {};
  await store.init({ memoria: true });
  const S = POS.crearServicios(store);
  await S.Auth.crearAdminInicial('admin', 'Admin', 'clave1');
  return { store, S };
}
async function conInventario() {
  const ctx = await nuevoSistema();
  const { S } = ctx;
  await S.Productos.crear({ codigo: 'A1', nombre: 'Pan dulce', categoria: 'Panadería', costo: 600, precio: 1000, stock: 20, minimo: 5 });
  await S.Productos.crear({ codigo: 'B2', nombre: 'Leche entera', categoria: 'Lácteos', costo: 2000, precio: 2500, stock: 3, minimo: 4 });
  await S.Productos.crear({ codigo: 'C3', nombre: 'Café 250g', categoria: 'Abarrotes', costo: 5000, precio: 8000, stock: 10, minimo: 2 });
  return ctx;
}

(async () => {
  await prueba('SHA-256 vectores conocidos', () => {
    assert.strictEqual(POS.Hash.sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    assert.strictEqual(POS.Hash.sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    const largo = 'a'.repeat(1000);
    assert.strictEqual(POS.Hash.sha256Hex(largo), require('crypto').createHash('sha256').update(largo).digest('hex'));
    assert.strictEqual(POS.Hash.sha256Hex('ñandú €'), require('crypto').createHash('sha256').update('ñandú €').digest('hex'));
  });

  await prueba('dinero y fechas', () => {
    assert.strictEqual(D.parseDecimal2('12'), 1200);
    assert.strictEqual(D.parseDecimal2('12.5'), 1250);
    assert.strictEqual(D.parseDecimal2('12,50'), 1250);
    assert.strictEqual(D.parseDecimal2('$1,234.50'), 123450);
    for (const malo of ['', 'abc', '12.345', '-5', '.', '1..2']) assert.strictEqual(D.parseDecimal2(malo), null, malo);
    assert.strictEqual(D.dinero(123450), '$1,234.50');
    assert.strictEqual(D.dinero(-5), '-$0.05');
    assert.strictEqual(D.porcentajeDe(1999, 1000), 200);
    assert(D.fechaValida('29/02/2024') && !D.fechaValida('29/02/2023') && !D.fechaValida('31/04/2024') && !D.fechaValida('1/1/2024'));
    assert(D.cumpleHoy('29/02/2000', '28/02/2023') && !D.cumpleHoy('29/02/2000', '01/03/2023'));
    assert(D.cumpleEnMes('15/03/1990', '01/03/2025') && !D.cumpleEnMes('15/03/1990', '01/04/2025'));
    assert.strictEqual(D.sumarDias('28/02/2024', 2), '01/03/2024');
  });

  await prueba('totales con descuentos de línea y general', () => {
    const v = {
      lineas: [
        { codigo: 'A1', nombre: 'Pan', cantidad: 6, precio: 1000, costo: 600, desc: D.SIN_DESC },
        { codigo: 'B2', nombre: 'Leche', cantidad: 2, precio: 2500, costo: 2000, desc: { tipo: 'PORCENTAJE', valor: 1000 } },
      ],
      desc: { tipo: 'MONTO', valor: 500 }, pagos: [],
    };
    const t = D.totales(v);
    assert.strictEqual(t.bruto, 11000); assert.strictEqual(t.descLineas, 500);
    assert.strictEqual(t.descGeneral, 500); assert.strictEqual(t.total, 10000);
    assert.strictEqual(t.costo, 7600); assert.strictEqual(t.utilidad, 2400);
    assert.strictEqual(D.descuentoCalcular({ tipo: 'MONTO', valor: 99999 }, 1000), 1000);
    assert.strictEqual(D.descuentoCrear('PORCENTAJE', 10001), null);
  });

  await prueba('login, hash y primer arranque', async () => {
    const { S } = await nuevoSistema();
    S.Auth.cerrarSesion();
    await lanza(() => S.Auth.iniciarSesion('admin', 'mala'), 'incorrectos');
    await lanza(() => S.Auth.iniciarSesion('nadie', 'clave1'), 'incorrectos');
    assert.strictEqual(S.Auth.iniciarSesion('ADMIN', 'clave1').rol, 'ADMIN');
    await lanza(() => S.Auth.crearAdminInicial('otro', 'x', 'clave1'), 'Ya existen');
  });

  await prueba('permisos: cajero restringido', async () => {
    const { S } = await conInventario();
    await S.Usuarios.crear('caja1', 'Cajera Uno', 'CAJERO', 'cj1234');
    S.Auth.cerrarSesion();
    S.Auth.iniciarSesion('caja1', 'cj1234');
    await lanza(() => S.Productos.crear({ codigo: 'Z', nombre: 'z', costo: 1, precio: 2, stock: 1, minimo: 0 }), 'Administrador');
    await lanza(() => S.Productos.eliminar('A1'), 'Administrador');
    await lanza(() => S.Inventario.registrarAjuste({ codigo: 'A1', tipo: 'ENTRADA', cantidad: 1, motivo: 'x' }), 'Administrador');
    await lanza(() => S.Reportes.rango('01/01/2025', '31/12/2025'), 'Administrador');
    await lanza(() => S.Usuarios.todos(), 'Administrador');
    await lanza(() => S.Nomina.trabajadores(), 'Administrador');
    await lanza(() => S.Caja.cortar(0), 'Administrador');
    await lanza(() => S.Caja.registrarGasto('x', 100), 'Administrador');
    await lanza(() => S.Config.exportar(), 'Administrador');
    // sí puede: abrir caja, registrar cliente
    await S.Caja.abrir(10000);
    const c = await S.Clientes.crear({ nombre: 'Ana', telefono: '555', nacimiento: '15/03/1990' });
    assert(c.id > 0);
    await lanza(() => S.Clientes.eliminar(c.id), 'Administrador');
  });

  await prueba('producto: validaciones y búsqueda', async () => {
    const { S } = await conInventario();
    await lanza(() => S.Productos.crear({ codigo: 'a1', nombre: 'dup', costo: 1, precio: 2, stock: 1, minimo: 0 }), 'Ya existe');
    await lanza(() => S.Productos.crear({ codigo: '', nombre: 'x', costo: 1, precio: 2, stock: 1, minimo: 0 }), 'código');
    await lanza(() => S.Productos.crear({ codigo: 'N', nombre: 'x', costo: -1, precio: 2, stock: 1, minimo: 0 }));
    await lanza(() => S.Productos.crear({ codigo: 'N', nombre: 'x', costo: 1, precio: 2, stock: 1.5, minimo: 0 }));
    assert.strictEqual(S.Productos.buscar('cafe').length, 1);       // sin acentos
    assert.strictEqual(S.Productos.buscar('LECHE')[0].codigo, 'B2');
    assert.strictEqual(S.Productos.buscar('b2')[0].codigo, 'B2');   // por código
    assert.deepStrictEqual(S.Productos.stockBajo().map((p) => p.codigo), ['B2']);
    await S.Productos.actualizar('A1', { nombre: 'Pan dulce XL', categoria: 'Panadería', costo: 700, precio: 1200, stock: 20, minimo: 5 });
    assert.strictEqual(S.Productos.porCodigo('A1').precio, 1200);
  });

  await prueba('venta en efectivo: stock, cambio, folio, ticket', async () => {
    const { S, store } = await conInventario();
    await lanza(() => S.Ventas.confirmar(S.Ventas.nuevoBorrador(), []), 'Abra la caja');
    await S.Caja.abrir(50000);
    const b = S.Ventas.nuevoBorrador();
    await lanza(() => S.Ventas.confirmar(b, []), 'vacío');
    S.Ventas.agregar(b, S.Productos.porCodigo('A1'), 3);
    S.Ventas.agregar(b, S.Productos.porCodigo('A1'), 1);
    assert.strictEqual(b.lineas[0].cantidad, 4);
    assert.throws(() => S.Ventas.agregar(b, S.Productos.porCodigo('B2'), 4), /Stock insuficiente/);
    S.Ventas.agregar(b, S.Productos.porCodigo('B2'), 2);
    S.Ventas.descuentoLinea(b, 'B2', 'PORCENTAJE', 1000);
    S.Ventas.descuentoGeneral(b, 'MONTO', 500);
    const t = D.totales(b); // 4000 + 5000 = 9000 - 500 = 8500 - 500 = 8000
    assert.strictEqual(t.total, 8000);
    await lanza(() => S.Ventas.confirmar(b, [{ metodo: 'EFECTIVO', monto: 7000 }], 10000), 'sumar exactamente');
    await lanza(() => S.Ventas.confirmar(b, [{ metodo: 'EFECTIVO', monto: 8000 }], 7000), 'no cubre');
    assert.strictEqual(S.Productos.porCodigo('A1').stock, 20); // nada se descontó tras los errores
    const v = await S.Ventas.confirmar(b, [{ metodo: 'EFECTIVO', monto: 8000 }], 10000);
    assert.strictEqual(v.folio, 1); assert.strictEqual(v.cambio, 2000);
    assert.strictEqual(S.Productos.porCodigo('A1').stock, 16);
    assert.strictEqual(S.Productos.porCodigo('B2').stock, 1);
    assert(v.sesion > 0);
    const tk = S.Ventas.ticket(v);
    for (const s of ['Mi Negocio', '000001', 'admin', 'Pan dulce', 'TOTAL:', '$80.00', 'Cambio:', '$20.00']) assert(tk.includes(s), 'ticket sin ' + s);
    for (const linea of tk.split('\n')) assert(linea.length <= 32, 'línea excede ancho: ' + linea);
    const v2 = await S.Ventas.confirmar((() => { const x = S.Ventas.nuevoBorrador(); S.Ventas.agregar(x, S.Productos.porCodigo('C3'), 1); return x; })(), [{ metodo: 'TARJETA', monto: 8000 }]);
    assert.strictEqual(v2.folio, 2);
  });

  await prueba('fiado total y parcial, abonos y cancelación', async () => {
    const { S } = await conInventario();
    await S.Caja.abrir(0);
    const ana = await S.Clientes.crear({ nombre: 'Ana', telefono: '1', nacimiento: '' });
    const b = S.Ventas.nuevoBorrador();
    S.Ventas.agregar(b, S.Productos.porCodigo('C3'), 1); // 8000
    await lanza(() => S.Ventas.confirmar(b, [{ metodo: 'CREDITO', monto: 8000 }]), 'cliente registrado');
    S.Ventas.asignarCliente(b, ana.id);
    const v = await S.Ventas.confirmar(b, [{ metodo: 'EFECTIVO', monto: 3000 }, { metodo: 'CREDITO', monto: 5000 }], 3000);
    assert.strictEqual(S.Clientes.porId(ana.id).saldo, 5000);
    await lanza(() => S.Clientes.abonar(ana.id, 6000), 'excede');
    await S.Clientes.abonar(ana.id, 2000, 'EFECTIVO');
    assert.strictEqual(S.Clientes.porId(ana.id).saldo, 3000);
    assert.strictEqual(S.Caja.resumenActual().abonosEfectivo, 2000);
    assert(S.Ventas.ticket(v).includes('Saldo del cliente'));
    // cancelación: devuelve stock y revierte lo que aún se debe
    const r = await S.Ventas.cancelar(v.folio, 'Error de captura');
    assert.strictEqual(S.Productos.porCodigo('C3').stock, 10);
    assert.strictEqual(S.Clientes.porId(ana.id).saldo, 0);
    assert(r.aviso.includes('abonado'));
    await lanza(() => S.Ventas.cancelar(v.folio, 'otra vez'), 'ya está cancelada');
    await lanza(() => S.Ventas.cancelar(999, 'x'), 'no existe');
    assert.strictEqual(S.Caja.resumenActual().transacciones, 0); // canceladas no cuentan
    await lanza(() => S.Clientes.eliminar(999), 'ya no existe');
  });

  await prueba('corte de caja: esperado vs contado', async () => {
    const { S } = await conInventario();
    await S.Caja.abrir(50000);
    await lanza(() => S.Caja.abrir(1), 'ya está abierta');
    const b = S.Ventas.nuevoBorrador();
    S.Ventas.agregar(b, S.Productos.porCodigo('A1'), 5); // 5000
    await S.Ventas.confirmar(b, [{ metodo: 'EFECTIVO', monto: 5000 }], 5000);
    const b2 = S.Ventas.nuevoBorrador();
    S.Ventas.agregar(b2, S.Productos.porCodigo('C3'), 1);
    await S.Ventas.confirmar(b2, [{ metodo: 'TARJETA', monto: 8000 }]);
    await S.Caja.registrarGasto('Bolsas', 1500);
    await S.Caja.registrarRetiro('Pago a proveedor', 10000);
    await lanza(() => S.Caja.registrarGasto('Demasiado', 999999), 'efectivo en caja');
    await lanza(() => S.Caja.registrarGasto('', 100), 'concepto');
    const r = S.Caja.resumenActual();
    assert.strictEqual(r.totalVendido, 13000); assert.strictEqual(r.ventasTarjeta, 8000);
    assert.strictEqual(r.efectivoEsperado, 50000 + 5000 - 1500 - 10000); // 43500
    const c = await S.Caja.cortar(43000);
    assert.strictEqual(c.diferencia, -500);
    assert.strictEqual(c.transacciones, 2);
    assert(!S.Caja.estaAbierta());
    await lanza(() => S.Caja.cortar(0), 'No hay una caja abierta');
    // nueva sesión no arrastra la anterior
    await S.Caja.abrir(1000);
    assert.strictEqual(S.Caja.resumenActual().transacciones, 0);
    assert.strictEqual(S.Caja.resumenActual().efectivoEsperado, 1000);
  });

  await prueba('inventario: entradas y mermas con bitácora', async () => {
    const { S } = await conInventario();
    await S.Inventario.registrarAjuste({ codigo: 'B2', tipo: 'ENTRADA', cantidad: 10, motivo: 'Compra proveedor', costo: 2100, actualizarCosto: true });
    assert.strictEqual(S.Productos.porCodigo('B2').stock, 13);
    assert.strictEqual(S.Productos.porCodigo('B2').costo, 2100);
    await S.Inventario.registrarAjuste({ codigo: 'B2', tipo: 'MERMA', cantidad: 2, motivo: 'Caducado' });
    assert.strictEqual(S.Productos.porCodigo('B2').stock, 11);
    await lanza(() => S.Inventario.registrarAjuste({ codigo: 'B2', tipo: 'MERMA', cantidad: 50, motivo: 'x' }), 'Solo hay');
    await lanza(() => S.Inventario.registrarAjuste({ codigo: 'B2', tipo: 'MERMA', cantidad: 1, motivo: '' }), 'motivo');
    await lanza(() => S.Inventario.registrarAjuste({ codigo: 'NOPE', tipo: 'ENTRADA', cantidad: 1, motivo: 'x' }), 'producto');
    const aj = S.Inventario.ajustes();
    assert.strictEqual(aj.length, 2); assert.strictEqual(aj[0].usuario, 'admin'); assert(aj[0].fecha);
  });

  await prueba('reportes: utilidad real, ranking, rango de fechas', async () => {
    const { S, store } = await conInventario();
    await S.Caja.abrir(0);
    const b = S.Ventas.nuevoBorrador();
    S.Ventas.agregar(b, S.Productos.porCodigo('A1'), 10); // venta 10000, costo 6000
    S.Ventas.agregar(b, S.Productos.porCodigo('C3'), 1);  // 8000 / 5000
    await S.Ventas.confirmar(b, [{ metodo: 'EFECTIVO', monto: 18000 }], 18000);
    await S.Caja.registrarGasto('Luz', 1000);
    const hoy = D.fechaHoy();
    const r = S.Reportes.rango(hoy, hoy);
    assert.strictEqual(r.ventaTotal, 18000); assert.strictEqual(r.costo, 11000);
    assert.strictEqual(r.utilidadBruta, 7000); assert.strictEqual(r.gastos, 1000); assert.strictEqual(r.utilidadNeta, 6000);
    const ayer = D.sumarDias(hoy, -1);
    assert.strictEqual(S.Reportes.rango(ayer, ayer).ventaTotal, 0);
    await lanza(() => S.Reportes.rango(hoy, ayer), 'posterior');
    const rk = S.Reportes.productos(hoy, hoy);
    assert.strictEqual(rk.masVendidos[0].codigo, 'A1');
    assert.strictEqual(rk.menosVendidos[0].unidades, 0); // B2 sin movimiento
    assert.strictEqual(rk.menosVendidos[0].codigo, 'B2');
  });

  await prueba('clientes: cumpleaños, historial y frecuencia', async () => {
    const { S } = await conInventario();
    await S.Caja.abrir(0);
    const hoy = D.fechaHoy();
    const [d, m] = hoy.split('/');
    const ana = await S.Clientes.crear({ nombre: 'Ana', telefono: '', nacimiento: `${d}/${m}/1990` });
    await lanza(() => S.Clientes.crear({ nombre: 'Mal', telefono: '', nacimiento: '31/02/2000' }), 'DD/MM/AAAA');
    await lanza(() => S.Clientes.crear({ nombre: ' ', telefono: '', nacimiento: '' }), 'obligatorio');
    const cumples = S.Clientes.cumpleaneros(hoy);
    assert(cumples.length === 1 && cumples[0].hoy === true);
    const b = S.Ventas.nuevoBorrador();
    S.Ventas.agregar(b, S.Productos.porCodigo('A1'), 2);
    S.Ventas.asignarCliente(b, ana.id);
    assert.strictEqual(S.Ventas.aplicarPromoCumple(b), 1000);
    assert.strictEqual(D.totales(b).total, 1800);
    await S.Ventas.confirmar(b, [{ metodo: 'EFECTIVO', monto: 1800 }], 2000);
    assert.strictEqual(S.Clientes.historial(ana.id).length, 1);
    assert.strictEqual(S.Clientes.frecuencia(ana.id).compras, 1);
    assert.strictEqual(S.Clientes.productosComprados(ana.id)[0].unidades, 2);
  });

  await prueba('nómina: asistencia, duplicados y pago vinculado a caja', async () => {
    const { S } = await nuevoSistema();
    const t = await S.Nomina.crearTrabajador('Luis', 25000);
    const hoy = D.fechaHoy();
    const a = await S.Nomina.registrarAsistencia(t.id, hoy, 150);
    assert.strictEqual(a.monto, 37500);
    await lanza(() => S.Nomina.registrarAsistencia(t.id, hoy, 100), 'ya tiene asistencia');
    await lanza(() => S.Nomina.registrarAsistencia(t.id, '99/99/2025', 100), 'Fecha');
    const a2 = await S.Nomina.registrarAsistencia(t.id, D.sumarDias(hoy, -1), 50);
    assert.strictEqual(a2.monto, 12500);
    assert.strictEqual(S.Nomina.pendientePorTrabajador().get(t.id), 50000);
    await lanza(() => S.Nomina.pagar([a.id], true), 'Abra la caja');
    await S.Caja.abrir(100000);
    const r = await S.Nomina.pagar([a.id], true);
    assert.strictEqual(r.total, 37500);
    assert.strictEqual(S.Caja.resumenActual().nomina, 37500);
    assert.strictEqual(S.Caja.resumenActual().efectivoEsperado, 62500);
    await lanza(() => S.Nomina.pagar([a.id], false), 'ya está pagada');
    await lanza(() => S.Nomina.eliminarAsistencia(a.id), 'pagada');
    await S.Nomina.pagar([a2.id], false); // sin vincular: no toca la caja
    assert.strictEqual(S.Caja.resumenActual().efectivoEsperado, 62500);
    assert.strictEqual(S.Nomina.pendientePorTrabajador().size, 0);
  });

  await prueba('usuarios: último admin protegido, contraseñas', async () => {
    const { S } = await nuevoSistema();
    const yo = S.Auth.usuario.id;
    await lanza(() => S.Usuarios.actualizar(yo, { nombre: 'Admin', rol: 'CAJERO', activo: true }), 'al menos un administrador');
    await lanza(() => S.Usuarios.actualizar(yo, { nombre: 'Admin', rol: 'ADMIN', activo: false }), 'al menos un administrador');
    await lanza(() => S.Usuarios.crear('admin', 'x', 'CAJERO', 'abcd'), 'ya existe');
    await lanza(() => S.Usuarios.crear('con espacio', 'x', 'CAJERO', 'abcd'), 'espacios');
    await lanza(() => S.Usuarios.crear('nuevo', 'x', 'CAJERO', '123'), '4 caracteres');
    const c = await S.Usuarios.crear('caja2', 'Caja Dos', 'CAJERO', 'abcd');
    await S.Usuarios.restablecerPassword(c.id, 'nueva1');
    await S.Usuarios.actualizar(c.id, { nombre: 'Caja Dos', rol: 'CAJERO', activo: false });
    S.Auth.cerrarSesion();
    await lanza(() => S.Auth.iniciarSesion('caja2', 'nueva1'), 'incorrectos'); // inactivo
    S.Auth.iniciarSesion('admin', 'clave1');
    await S.Usuarios.cambiarMiPassword('clave1', 'otra99');
    await lanza(() => S.Usuarios.cambiarMiPassword('clave1', 'x1234'), 'incorrecta');
    S.Auth.cerrarSesion();
    S.Auth.iniciarSesion('admin', 'otra99');
  });

  await prueba('respaldo: exportar, importar y rechazo de basura', async () => {
    const { S, store } = await conInventario();
    await S.Caja.abrir(1000);
    const copia = JSON.parse(JSON.stringify(S.Config.exportar()));
    await S.Productos.eliminar('A1');
    assert.strictEqual(S.Productos.todos().length, 2);
    await S.Config.importar(copia);
    assert.strictEqual(store.datos.productos.length, 3);
    assert.strictEqual(S.Auth.usuario, null); // obliga a iniciar sesión de nuevo
    S.Auth.iniciarSesion('admin', 'clave1');
    await lanza(() => S.Config.importar({ app: 'otra' }), 'no es un respaldo');
    await lanza(() => S.Config.importar({ app: 'SistemaPOS', datos: { productos: 'x' } }), 'dañado');
    await lanza(() => S.Config.importar({ app: 'SistemaPOS', datos: { usuarios: [] } }), 'administrador');
    assert.strictEqual(store.datos.productos.length, 3); // sin cambios tras rechazos
    const sin = await S.Config.guardar({ nombre: 'Tienda "El Sol"', direccion: 'Calle 1', telefono: '5', leyenda: 'Gracias', descCumpleBp: 1500 });
    assert.strictEqual(S.Config.get().descCumpleBp, 1500);
    await lanza(() => S.Config.guardar({ nombre: '', descCumpleBp: 0 }), 'obligatorio');
  });

  await prueba('persistencia: los datos sobreviven a recargar', async () => {
    const { S, store } = await conInventario();
    // simula "reabrir": un store nuevo leyendo del mismo adaptador
    const store2 = Object.create(POS.Store);
    store2.datos = {}; store2.contadores = {};
    store2.adaptador = store.adaptador;
    store2._cargar(await store.adaptador.leerTodo());
    assert.strictEqual(store2.datos.productos.length, 3);
    assert.strictEqual(store2.datos.usuarios[0].usuario, 'admin');
    const S2 = POS.crearServicios(store2);
    assert.strictEqual(S2.Auth.iniciarSesion('admin', 'clave1').rol, 'ADMIN');
  });

  await prueba('CSV de exportación escapa comillas y comas', () => {
    const csv = D.aCSV(['a', 'b'], [['x,y', 'di"jo'], ['ñ', 'línea\nnueva']]);
    assert(csv.startsWith('﻿a,b\r\n'));
    assert(csv.includes('"x,y","di""jo"'));
    assert(csv.includes('línea nueva'));
  });

  console.log(`${total - fallos}/${total} pruebas correctas`);
  process.exit(fallos ? 1 : 0);
})();
