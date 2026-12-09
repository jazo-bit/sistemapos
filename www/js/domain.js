/* Dominio puro de SistemaPOS: dinero, fechas, descuentos, ventas, tickets,
   cortes y reportes. Sin acceso a disco ni al DOM (se prueba en Node).
   Todo el dinero va en CENTAVOS enteros; porcentajes en puntos base (10.50% = 1050). */
(function (g) {
  'use strict';
  const POS = (g.POS = g.POS || {});

  // ------------------------------------------------------------------ Texto
  function normalizar(t) {
    return String(t ?? '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim();
  }

  function esc(t) {
    return String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ----------------------------------------------------------------- Dinero
  /** "12", "12.5", "12,50", "$1,234.50" -> centésimas (1200, 1250, 1250, 123450). null si es inválido. */
  function parseDecimal2(texto) {
    let s = String(texto ?? '').trim();
    if (s.startsWith('$')) s = s.slice(1).trim();
    if (!s) return null;
    const punto = s.includes('.');
    const coma = s.includes(',');
    if (punto && coma) s = s.replace(/,/g, '');
    else if (coma) s = s.replace(',', '.');
    if (!/^\d*\.?\d{0,2}$/.test(s) || s === '.') return null;
    const [ent, frac = ''] = s.split('.');
    if (ent.length > 12) return null;
    return parseInt(ent || '0', 10) * 100 + parseInt((frac + '00').slice(0, 2), 10);
  }

  function parseEntero(texto) {
    const s = String(texto ?? '').trim();
    if (!/^\d{1,9}$/.test(s)) return null;
    return parseInt(s, 10);
  }

  function dinero(centavos) {
    const neg = centavos < 0;
    const a = Math.abs(Math.round(centavos));
    const ent = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-$' : '$') + ent + '.' + String(a % 100).padStart(2, '0');
  }

  function decimal2(c) {
    return (c / 100).toFixed(2);
  }

  function porcentajeTexto(bp) {
    return (bp / 100).toFixed(2).replace(/\.?0+$/, '') + '%';
  }

  function porcentajeDe(base, bp) {
    return Math.floor((base * bp + 5000) / 10000);
  }

  // ----------------------------------------------------------------- Fechas
  const p2 = (n) => String(n).padStart(2, '0');

  function fechaHoy(d = new Date()) {
    return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`;
  }
  function horaAhora(d = new Date()) {
    return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  }
  function esBisiesto(a) {
    return (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
  }
  function diasEnMes(m, a) {
    return [31, esBisiesto(a) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  }
  /** "DD/MM/AAAA" -> {d,m,a} o null */
  function parseFecha(f) {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(f ?? ''));
    if (!m) return null;
    const d = +m[1], mes = +m[2], a = +m[3];
    if (a < 1900 || a > 2100 || mes < 1 || mes > 12 || d < 1 || d > diasEnMes(mes, a)) return null;
    return { d, m: mes, a };
  }
  function fechaValida(f) {
    return parseFecha(f) !== null;
  }
  /** AAAAMMDD para comparar; 0 si es inválida */
  function claveFecha(f) {
    const p = parseFecha(f);
    return p ? p.a * 10000 + p.m * 100 + p.d : 0;
  }
  function isoADmy(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
  }
  function dmyAIso(f) {
    const p = parseFecha(f);
    return p ? `${p.a}-${p2(p.m)}-${p2(p.d)}` : '';
  }
  function fechaADate(f) {
    const p = parseFecha(f);
    return p ? new Date(p.a, p.m - 1, p.d) : null;
  }
  function sumarDias(f, n) {
    const d = fechaADate(f);
    d.setDate(d.getDate() + n);
    return fechaHoy(d);
  }

  /** Cumpleaños: quien nació el 29/02 se festeja el 28/02 en años no bisiestos. */
  function _coincide(nac, hoy, soloMes) {
    const n = parseFecha(nac), h = parseFecha(hoy);
    if (!n || !h) return false;
    let dn = n.d;
    if (dn === 29 && n.m === 2 && !esBisiesto(h.a)) dn = 28;
    return soloMes ? n.m === h.m : dn === h.d && n.m === h.m;
  }
  const cumpleHoy = (nac, hoy) => _coincide(nac, hoy, false);
  const cumpleEnMes = (nac, hoy) => _coincide(nac, hoy, true);

  // -------------------------------------------------------------- Descuentos
  const SIN_DESC = Object.freeze({ tipo: 'NINGUNO', valor: 0 });

  /** tipo: 'PORCENTAJE' (valor en pb 0..10000) | 'MONTO' (centavos >= 0) | 'NINGUNO'. null si inválido. */
  function descuentoCrear(tipo, valor) {
    if (tipo === 'NINGUNO') return { tipo: 'NINGUNO', valor: 0 };
    if (!Number.isInteger(valor) || valor < 0) return null;
    if (tipo === 'PORCENTAJE' && valor > 10000) return null;
    if (tipo !== 'PORCENTAJE' && tipo !== 'MONTO') return null;
    return { tipo, valor };
  }
  function descuentoActivo(d) {
    return !!d && d.tipo !== 'NINGUNO' && d.valor > 0;
  }
  function descuentoCalcular(d, base) {
    if (!descuentoActivo(d) || base <= 0) return 0;
    const m = d.tipo === 'PORCENTAJE' ? porcentajeDe(base, d.valor) : d.valor;
    return Math.max(0, Math.min(m, base));
  }
  function descuentoTexto(d) {
    if (!descuentoActivo(d)) return 'Sin descuento';
    return d.tipo === 'PORCENTAJE' ? porcentajeTexto(d.valor) : dinero(d.valor);
  }

  // ----------------------------------------------------------------- Ventas
  // Línea: {codigo, nombre, cantidad, precio, costo, desc:{tipo,valor}}
  const lineaBruto = (l) => l.precio * l.cantidad;
  const lineaDescuento = (l) => descuentoCalcular(l.desc, lineaBruto(l));
  const lineaSubtotal = (l) => lineaBruto(l) - lineaDescuento(l);

  /** Totales de un borrador o venta: {lineas:[], desc, pagos:[]} */
  function totales(v) {
    const lineas = v.lineas || [];
    let bruto = 0, descLineas = 0, costo = 0, articulos = 0;
    for (const l of lineas) {
      bruto += lineaBruto(l);
      descLineas += lineaDescuento(l);
      costo += l.costo * l.cantidad;
      articulos += l.cantidad;
    }
    const subtotalLineas = bruto - descLineas;
    const descGeneral = descuentoCalcular(v.desc, subtotalLineas);
    const total = subtotalLineas - descGeneral;
    const pagado = (v.pagos || []).reduce((s, p) => s + p.monto, 0);
    return {
      bruto, descLineas, subtotalLineas, descGeneral,
      descuentoTotal: descLineas + descGeneral,
      total, costo, utilidad: total - costo, articulos,
      pagado, pendiente: total - pagado,
    };
  }

  const pagadoCon = (v, metodo) => (v.pagos || []).filter((p) => p.metodo === metodo).reduce((s, p) => s + p.monto, 0);

  const METODOS = ['EFECTIVO', 'TARJETA', 'TRANSFERENCIA', 'CREDITO'];
  const METODO_ETIQUETA = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta', TRANSFERENCIA: 'Transferencia', CREDITO: 'Crédito/Fiado' };
  const TIPO_MOV_ETIQUETA = { APERTURA: 'Apertura de caja', GASTO: 'Gasto', RETIRO: 'Retiro', NOMINA: 'Pago de nómina', ABONO: 'Abono de cliente' };

  const folioTexto = (folio) => String(folio).padStart(6, '0');

  // ----------------------------------------------------------------- Tickets
  function _centrar(t, w) {
    t = String(t);
    if (t.length >= w) return t.slice(0, w);
    const izq = Math.floor((w - t.length) / 2);
    return ' '.repeat(izq) + t;
  }
  function _parLinea(izq, der, w) {
    izq = String(izq); der = String(der);
    const espacio = w - der.length - 1;
    if (espacio < 1) return izq + ' ' + der;
    return (izq.length > espacio ? izq.slice(0, espacio) : izq.padEnd(espacio)) + ' ' + der;
  }
  function _partir(texto, w) {
    const out = [];
    let linea = '';
    for (const palabra of String(texto).split(/\s+/).filter(Boolean)) {
      if ((linea + ' ' + palabra).trim().length > w) {
        if (linea) out.push(linea);
        linea = palabra.length > w ? palabra.slice(0, w) : palabra;
      } else linea = (linea + ' ' + palabra).trim();
    }
    if (linea) out.push(linea);
    return out;
  }

  /** Comprobante en texto plano monoespaciado. opciones: {ancho, saldoCliente} */
  function ticketTexto(v, cfg, opciones = {}) {
    const w = opciones.ancho || 32;
    const sep = '-'.repeat(w);
    const dbl = '='.repeat(w);
    const t = totales(v);
    const L = [];
    L.push(dbl);
    for (const l of _partir(cfg.nombre || 'Mi Negocio', w)) L.push(_centrar(l, w));
    for (const l of _partir(cfg.direccion || '', w)) L.push(_centrar(l, w));
    if (cfg.telefono) L.push(_centrar('Tel: ' + cfg.telefono, w));
    L.push(dbl);
    if (v.estado === 'CANCELADA') {
      L.push(_centrar('*** VENTA CANCELADA ***', w));
      L.push(sep);
    }
    L.push('Folio:  ' + folioTexto(v.folio));
    L.push('Fecha:  ' + v.fecha + '  ' + String(v.hora).slice(0, 5));
    L.push('Cajero: ' + v.usuario);
    if (v.nombreCliente) L.push('Cliente: ' + v.nombreCliente);
    L.push(sep);
    for (const l of v.lineas) {
      L.push(_parLinea(l.nombre, '', w).trimEnd());
      L.push(_parLinea(`  ${l.cantidad} x ${dinero(l.precio)}`, dinero(lineaBruto(l)), w));
      if (descuentoActivo(l.desc)) {
        L.push(_parLinea(`  Desc. ${descuentoTexto(l.desc)}`, '-' + dinero(lineaDescuento(l)), w));
      }
    }
    L.push(sep);
    L.push(_parLinea('Articulos:', String(t.articulos), w));
    if (t.descLineas > 0 || t.descGeneral > 0) L.push(_parLinea('Subtotal:', dinero(t.bruto), w));
    if (t.descLineas > 0) L.push(_parLinea('Desc. productos:', '-' + dinero(t.descLineas), w));
    if (t.descGeneral > 0) L.push(_parLinea(`Desc. general (${descuentoTexto(v.desc)}):`, '-' + dinero(t.descGeneral), w));
    L.push(_parLinea('TOTAL:', dinero(t.total), w));
    L.push(sep);
    for (const p of v.pagos || []) L.push(_parLinea(METODO_ETIQUETA[p.metodo] + ':', dinero(p.monto), w));
    if (v.recibido > 0) {
      L.push(_parLinea('Recibido:', dinero(v.recibido), w));
      L.push(_parLinea('Cambio:', dinero(v.cambio), w));
    }
    if (pagadoCon(v, 'CREDITO') > 0 && opciones.saldoCliente != null) {
      L.push(_parLinea('Saldo del cliente:', dinero(opciones.saldoCliente), w));
    }
    L.push(dbl);
    for (const l of _partir(cfg.leyenda || '', w)) L.push(_centrar(l, w));
    L.push('');
    return L.join('\n');
  }

  // ---------------------------------------------------------- Cortes de caja
  /**
   * Calcula el resumen de una sesión de caja.
   * apertura: movimiento APERTURA; ventas/movimientos: los de ESA sesión.
   */
  function resumenSesion(apertura, ventas, movimientos) {
    const ok = ventas.filter((v) => v.estado !== 'CANCELADA');
    const r = {
      fondoInicial: apertura ? apertura.monto : 0,
      transacciones: ok.length,
      totalVendido: 0,
      ventasEfectivo: 0, ventasTarjeta: 0, ventasTransferencia: 0, ventasCredito: 0,
      abonosEfectivo: 0, abonosOtros: 0, gastos: 0, retiros: 0, nomina: 0,
    };
    for (const v of ok) {
      r.totalVendido += totales(v).total;
      r.ventasEfectivo += pagadoCon(v, 'EFECTIVO');
      r.ventasTarjeta += pagadoCon(v, 'TARJETA');
      r.ventasTransferencia += pagadoCon(v, 'TRANSFERENCIA');
      r.ventasCredito += pagadoCon(v, 'CREDITO');
    }
    for (const m of movimientos) {
      if (m.tipo === 'ABONO') (m.metodo === 'EFECTIVO' ? (r.abonosEfectivo += m.monto) : (r.abonosOtros += m.monto));
      else if (m.tipo === 'GASTO') r.gastos += m.monto;
      else if (m.tipo === 'RETIRO') r.retiros += m.monto;
      else if (m.tipo === 'NOMINA') r.nomina += m.monto;
    }
    r.efectivoEsperado = r.fondoInicial + r.ventasEfectivo + r.abonosEfectivo - r.gastos - r.retiros - r.nomina;
    return r;
  }

  // ---------------------------------------------------------------- Reportes
  function enRango(fecha, desde, hasta) {
    const k = claveFecha(fecha);
    return k >= claveFecha(desde) && k <= claveFecha(hasta);
  }

  function reporteRango(ventas, movimientos, desde, hasta) {
    const vs = ventas.filter((v) => v.estado !== 'CANCELADA' && enRango(v.fecha, desde, hasta));
    const r = {
      desde, hasta, transacciones: vs.length, articulos: 0,
      ventaTotal: 0, costo: 0, utilidadBruta: 0, descuentos: 0,
      porMetodo: { EFECTIVO: 0, TARJETA: 0, TRANSFERENCIA: 0, CREDITO: 0 },
      gastos: 0, nomina: 0, retiros: 0, utilidadNeta: 0,
    };
    for (const v of vs) {
      const t = totales(v);
      r.ventaTotal += t.total;
      r.costo += t.costo;
      r.articulos += t.articulos;
      r.descuentos += t.descuentoTotal;
      for (const m of METODOS) r.porMetodo[m] += pagadoCon(v, m);
    }
    r.utilidadBruta = r.ventaTotal - r.costo;
    for (const m of movimientos) {
      if (!enRango(m.fecha, desde, hasta)) continue;
      if (m.tipo === 'GASTO') r.gastos += m.monto;
      else if (m.tipo === 'NOMINA') r.nomina += m.monto;
      else if (m.tipo === 'RETIRO') r.retiros += m.monto;
    }
    // Retiros no cuentan como gasto (p. ej. pago a proveedores: el costo ya está en la utilidad bruta).
    r.utilidadNeta = r.utilidadBruta - r.gastos - r.nomina;
    return r;
  }

  /** Ranking por unidades vendidas en el rango; incluye productos del catálogo sin ventas (0). */
  function rankingProductos(ventas, productos, desde, hasta) {
    const mapa = new Map();
    for (const p of productos) mapa.set(p.codigo, { codigo: p.codigo, nombre: p.nombre, unidades: 0, ingresos: 0, utilidad: 0 });
    for (const v of ventas) {
      if (v.estado === 'CANCELADA' || !enRango(v.fecha, desde, hasta)) continue;
      for (const l of v.lineas) {
        let e = mapa.get(l.codigo);
        if (!e) { e = { codigo: l.codigo, nombre: l.nombre, unidades: 0, ingresos: 0, utilidad: 0 }; mapa.set(l.codigo, e); }
        const sub = lineaSubtotal(l);
        e.unidades += l.cantidad;
        e.ingresos += sub;
        e.utilidad += sub - l.costo * l.cantidad;
      }
    }
    const todos = [...mapa.values()];
    const masVendidos = todos.filter((e) => e.unidades > 0).sort((a, b) => b.unidades - a.unidades || b.ingresos - a.ingresos);
    const menosVendidos = [...todos].sort((a, b) => a.unidades - b.unidades || a.ingresos - b.ingresos);
    return { masVendidos, menosVendidos };
  }

  /** Estadísticas de compra de un cliente (ventas no canceladas del cliente). */
  function frecuenciaCliente(ventasCliente) {
    const vs = ventasCliente.filter((v) => v.estado !== 'CANCELADA').sort((a, b) => a.folio - b.folio);
    const r = { compras: vs.length, totalGastado: 0, ultimaCompra: '', promedioDias: null, porMes: 0 };
    if (!vs.length) return r;
    for (const v of vs) r.totalGastado += totales(v).total;
    r.ultimaCompra = vs[vs.length - 1].fecha;
    const fechas = vs.map((v) => fechaADate(v.fecha)).filter(Boolean);
    if (fechas.length >= 2) {
      const dias = (Math.max(...fechas) - Math.min(...fechas)) / 86400000;
      r.promedioDias = Math.round((dias / (fechas.length - 1)) * 10) / 10;
      const meses = Math.max(1, dias / 30);
      r.porMes = Math.round((fechas.length / meses) * 10) / 10;
    } else r.porMes = 1;
    return r;
  }

  // --------------------------------------------------------------------- CSV
  function csvCelda(v) {
    const s = String(v ?? '').replace(/[\r\n]+/g, ' ');
    return /[",;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function aCSV(encabezado, filas) {
    return '﻿' + [encabezado, ...filas].map((f) => f.map(csvCelda).join(',')).join('\r\n') + '\r\n';
  }

  POS.Domain = {
    normalizar, esc,
    parseDecimal2, parseEntero, dinero, decimal2, porcentajeTexto, porcentajeDe,
    fechaHoy, horaAhora, esBisiesto, parseFecha, fechaValida, claveFecha, isoADmy, dmyAIso, fechaADate, sumarDias,
    cumpleHoy, cumpleEnMes,
    SIN_DESC, descuentoCrear, descuentoActivo, descuentoCalcular, descuentoTexto,
    lineaBruto, lineaDescuento, lineaSubtotal, totales, pagadoCon,
    METODOS, METODO_ETIQUETA, TIPO_MOV_ETIQUETA, folioTexto,
    ticketTexto, resumenSesion, enRango, reporteRango, rankingProductos, frecuenciaCliente, aCSV,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = POS.Domain;
})(typeof globalThis !== 'undefined' ? globalThis : window);
