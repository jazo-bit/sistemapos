/* SistemaPOS – módulos del Administrador: Caja, Reportes, Nómina, Usuarios y Ajustes + arranque. */
(function (g) {
  'use strict';
  const POS = g.POS, A = POS.App;
  const D = POS.Domain, U = POS.UI, ico = U.ico, esc = D.esc, $ = D.dinero;
  const PosError = POS.PosError;
  const S = () => A.S, ui = A.ui, acc = A.acciones;
  const { monto, entero, rolTexto } = A.helpers;
  const hoy = () => D.fechaHoy();

  const tablaTexto = (titulo, filas, w = 38) => {
    const L = ['='.repeat(w), titulo, '='.repeat(w)];
    for (const [k, v] of filas) {
      if (v === null) { L.push('-'.repeat(w)); continue; }
      const izq = String(k), der = String(v);
      L.push(izq.padEnd(Math.max(1, w - der.length - 1)).slice(0, Math.max(1, w - der.length - 1)) + ' ' + der);
    }
    L.push('='.repeat(w), '');
    return L.join('\n');
  };

  // ===================================================================== CAJA
  function filasCorte(c) {
    return [
      ['Apertura', `${c.fechaApertura} ${c.horaApertura.slice(0, 5)} (${c.abiertaPor})`],
      ['Corte', `${c.fecha} ${c.hora.slice(0, 5)} (${c.usuario})`], ['', null],
      ['Fondo inicial', $(c.fondoInicial)], ['Transacciones', c.transacciones], ['Total vendido', $(c.totalVendido)], ['', null],
      ['Ventas en efectivo', $(c.ventasEfectivo)], ['Ventas con tarjeta', $(c.ventasTarjeta)],
      ['Ventas por transferencia', $(c.ventasTransferencia)], ['Ventas a crédito/fiado', $(c.ventasCredito)], ['', null],
      ['Abonos en efectivo', $(c.abonosEfectivo)], ['Gastos', '-' + $(c.gastos)], ['Retiros', '-' + $(c.retiros)], ['Pagos de nómina', '-' + $(c.nomina)], ['', null],
      ['Efectivo esperado', $(c.esperado)], ['Efectivo contado', $(c.contado)],
      [c.diferencia === 0 ? 'Diferencia' : c.diferencia < 0 ? 'FALTANTE' : 'SOBRANTE', $(c.diferencia)],
    ];
  }
  async function mostrarCorte(c) {
    const filas = filasCorte(c);
    const texto = tablaTexto(`CORTE DE CAJA #${c.id} · ${S().Config.get().nombre}`.slice(0, 38), filas);
    const cls = c.diferencia === 0 ? 'green' : 'red';
    await U.abrirModal({
      titulo: `Corte de caja #${c.id}`, sinFoco: true,
      cuerpo: `<div class="alert ${cls}"><div><b>${c.diferencia === 0 ? 'La caja cuadra perfectamente.' : c.diferencia < 0 ? `Faltante de ${$(-c.diferencia)}` : `Sobrante de ${$(c.diferencia)}`}</b><br><span class="small">Esperado ${$(c.esperado)} · Contado ${$(c.contado)}</span></div></div>
        <table class="t"><tbody>${filas.filter((f) => f[1] !== null).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${esc(v)}</td></tr>`).join('')}</tbody></table>`,
      acciones: [
        { texto: 'Cerrar', valor: null },
        { texto: `${ico('download')} .txt`, cerrar: false, onClick: () => { U.guardarArchivo(`corte-${c.id}.txt`, texto); return false; } },
        { texto: `${ico('print')} Imprimir`, clase: 'primary', cerrar: false, onClick: () => { U.imprimirTexto(texto); return false; } },
      ],
    });
  }

  A.vistas.caja = {
    html() {
      const r = S().Caja.resumenActual();
      let h = '';
      if (!r) {
        h += `<div class="card stack" style="max-width:460px;margin:10px auto"><h2>La caja está cerrada</h2>
          <label class="f">Fondo inicial ($)<input id="fondo" inputmode="decimal" placeholder="0.00" value="0"></label>
          <button class="btn primary block" data-act="abrirCaja">Abrir caja</button></div>`;
      } else {
        const st = (k, v, cls = '') => `<div class="stat ${cls}"><div class="k">${k}</div><div class="v mono">${v}</div></div>`;
        h += `<div class="card"><div class="row between wrap"><h2>Caja abierta</h2><span class="small muted">Desde ${esc(r.apertura.fecha)} ${esc(r.apertura.hora.slice(0, 5))} · ${esc(r.apertura.usuario)}</span></div>
          <div class="grid3 mt">${st('Fondo inicial', $(r.fondoInicial))}${st('Total vendido', $(r.totalVendido))}${st('Transacciones', r.transacciones)}
          ${st('Ventas efectivo', $(r.ventasEfectivo))}${st('Ventas tarjeta', $(r.ventasTarjeta))}${st('Ventas transferencia', $(r.ventasTransferencia))}${st('Ventas a crédito', $(r.ventasCredito))}
          ${st('Abonos en efectivo', $(r.abonosEfectivo))}${st('Gastos', '−' + $(r.gastos), 'neg')}${st('Retiros', '−' + $(r.retiros), 'neg')}${st('Nómina pagada', '−' + $(r.nomina), 'neg')}</div>
          <div class="stat pos mt"><div class="k">Efectivo esperado en caja</div><div class="v mono" style="font-size:1.8rem">${$(r.efectivoEsperado)}</div></div>
          <div class="row wrap mt"><button class="btn" data-act="gasto">Registrar gasto</button><button class="btn" data-act="retiro">Registrar retiro</button><button class="btn danger" data-act="corte">Hacer corte de caja</button></div></div>`;
        const movs = S().Caja.movimientosSesion(r.apertura.id).slice().reverse();
        h += `<div class="card"><h3>Movimientos de la sesión</h3>${movs.length ? `<div class="list">${movs.map((m) => `<div class="item"><div class="grow"><div class="name">${esc(D.TIPO_MOV_ETIQUETA[m.tipo])} · ${esc(m.concepto)}</div><div class="meta">${esc(m.hora.slice(0, 5))} · ${esc(m.usuario)}${m.tipo === 'ABONO' ? ' · ' + D.METODO_ETIQUETA[m.metodo] : ''}</div></div><b class="mono ${m.tipo === 'ABONO' ? '' : 'low'}">${m.tipo === 'ABONO' ? '+' : '−'}${$(m.monto)}</b></div>`).join('')}</div>` : '<div class="empty">Sin gastos, retiros ni abonos todavía.</div>'}</div>`;
      }
      const cortes = S().Caja.cortes().slice(0, 30);
      h += `<div class="card"><h3>Cortes anteriores</h3>${cortes.length ? `<div class="list">${cortes.map((c) => `<div class="item click" data-act="verCorte" data-id="${c.id}" tabindex="0"><div class="grow"><div class="name">Corte #${c.id} · ${$(c.totalVendido)}</div><div class="meta">${esc(c.fecha)} ${esc(c.hora.slice(0, 5))} · ${esc(c.usuario)} · ${c.transacciones} ventas</div></div><span class="chip ${c.diferencia === 0 ? 'green' : 'red'}">${c.diferencia === 0 ? 'Cuadra' : (c.diferencia < 0 ? 'Falta ' : 'Sobra ') + $(Math.abs(c.diferencia))}</span></div>`).join('')}</div>` : '<div class="empty">Aún no hay cortes.</div>'}</div>`;
      return h;
    },
  };
  const formSalida = (tipo, titulo) => async () => {
    const r = await U.formulario({
      titulo, ok: 'Registrar',
      cuerpoExtra: `<p class="small muted">Efectivo disponible: <b>${$(S().Caja.resumenActual().efectivoEsperado)}</b>. Se descuenta del efectivo esperado en el corte.</p>`,
      campos: [{ name: 'c', label: 'Concepto', full: true, placeholder: tipo === 'GASTO' ? 'Insumos, bolsas, luz…' : 'Pago a proveedor, retiro del dueño…' }, { name: 'm', label: 'Monto ($)', inputmode: 'decimal' }],
      alEnviar: (v) => (tipo === 'GASTO' ? S().Caja.registrarGasto(v.c, monto(v.m)) : S().Caja.registrarRetiro(v.c, monto(v.m))),
    });
    if (r) { U.toast(`${tipo === 'GASTO' ? 'Gasto' : 'Retiro'} registrado.`, 'ok'); A.render(); }
  };
  acc.gasto = formSalida('GASTO', 'Registrar gasto');
  acc.retiro = formSalida('RETIRO', 'Registrar retiro de efectivo');
  acc.corte = async () => {
    let corte = null;
    const ok = await U.formulario({
      titulo: 'Corte de caja', ok: 'Cerrar caja', peligro: true,
      cuerpoExtra: '<p class="small muted">Cuente el dinero físico en la caja e ingréselo. Después verá el efectivo esperado y la diferencia. La caja quedará cerrada.</p>',
      campos: [{ name: 'contado', label: 'Efectivo contado ($)', inputmode: 'decimal', full: true }],
      alEnviar: async (v) => {
        if (!String(v.contado).trim()) throw new PosError('Ingrese el efectivo contado (puede ser 0).');
        corte = await S().Caja.cortar(monto(v.contado, 'El efectivo contado'));
      },
    });
    if (ok && corte) { A.render(); await mostrarCorte(corte); }
  };
  acc.verCorte = (el) => mostrarCorte(S().Caja.cortes().find((c) => c.id === Number(el.dataset.id)));

  // ================================================================= REPORTES
  ui.rep = { desde: hoy(), hasta: hoy() };
  A.vistas.reportes = {
    html() {
      return `<div class="card"><h2>Reportes financieros</h2>
        <div class="row wrap mt"><label class="f grow" style="min-width:150px">Desde<input type="date" data-in="repD" value="${D.dmyAIso(ui.rep.desde)}"></label>
        <label class="f grow" style="min-width:150px">Hasta<input type="date" data-in="repH" value="${D.dmyAIso(ui.rep.hasta)}"></label></div>
        <div class="row wrap mt"><button class="btn small" data-act="repPreset" data-p="hoy">Hoy</button><button class="btn small" data-act="repPreset" data-p="7">Últimos 7 días</button><button class="btn small" data-act="repPreset" data-p="mes">Este mes</button><button class="btn small" data-act="repPreset" data-p="todo">Todo</button>
        <button class="btn small" data-act="repCSV" style="margin-left:auto">${ico('download')} Exportar CSV</button></div></div><div id="repOut"></div>`;
    },
    montar() { pintarReporte(); },
  };
  function pintarReporte() {
    const out = document.getElementById('repOut'); if (!out) return;
    let r, rk;
    try { r = S().Reportes.rango(ui.rep.desde, ui.rep.hasta); rk = S().Reportes.productos(ui.rep.desde, ui.rep.hasta); }
    catch (e) { out.innerHTML = `<div class="card"><div class="alert red">${esc(e.message)}</div></div>`; return; }
    const st = (k, v, cls = '') => `<div class="stat ${cls}"><div class="k">${k}</div><div class="v mono">${v}</div></div>`;
    const fila = (p) => `<tr><td>${esc(p.nombre)}<div class="small muted">${esc(p.codigo)}</div></td><td class="num">${p.unidades}</td><td class="num">${$(p.ingresos)}</td><td class="num">${$(p.utilidad)}</td></tr>`;
    const tabla = (l) => l.length ? `<div class="tablewrap"><table class="t"><thead><tr><th>Producto</th><th class="num">Unid.</th><th class="num">Ingresos</th><th class="num">Utilidad</th></tr></thead><tbody>${l.slice(0, 10).map(fila).join('')}</tbody></table></div>` : '<div class="empty">Sin datos.</div>';
    out.innerHTML = `<div class="card"><h3>Resumen ${esc(r.desde)} – ${esc(r.hasta)}</h3><div class="grid3 mt">
      ${st('Ventas totales', $(r.ventaTotal))}${st('Transacciones', r.transacciones)}${st('Ticket promedio', $(r.transacciones ? Math.round(r.ventaTotal / r.transacciones) : 0))}
      ${st('Costo de lo vendido', $(r.costo))}${st('Utilidad bruta', $(r.utilidadBruta), r.utilidadBruta >= 0 ? 'pos' : 'neg')}${st('Descuentos otorgados', $(r.descuentos))}
      ${st('Gastos', '−' + $(r.gastos))}${st('Nómina pagada', '−' + $(r.nomina))}${st('Utilidad neta real', $(r.utilidadNeta), r.utilidadNeta >= 0 ? 'pos' : 'neg')}</div>
      <p class="small muted mt">Utilidad neta = ventas − costo de compra de lo vendido − gastos − nómina. Los retiros (${$(r.retiros)}) no se restan porque son salidas de efectivo, no costos.</p></div>
      <div class="card"><h3>Ventas por método de pago</h3><div class="grid3 mt">${D.METODOS.map((m) => st(D.METODO_ETIQUETA[m], $(r.porMetodo[m]))).join('')}</div></div>
      <div class="card"><h3>Más vendidos</h3>${tabla(rk.masVendidos)}</div>
      <div class="card"><h3>Menos vendidos / sin movimiento</h3>${tabla(rk.menosVendidos)}</div>`;
  }
  A.entradas.repD = (el) => { if (el.value) { ui.rep.desde = D.isoADmy(el.value); pintarReporte(); } };
  A.entradas.repH = (el) => { if (el.value) { ui.rep.hasta = D.isoADmy(el.value); pintarReporte(); } };
  acc.repPreset = (el) => {
    const h = hoy(), p = el.dataset.p;
    if (p === 'hoy') ui.rep = { desde: h, hasta: h };
    else if (p === '7') ui.rep = { desde: D.sumarDias(h, -6), hasta: h };
    else if (p === 'mes') ui.rep = { desde: '01' + h.slice(2), hasta: h };
    else ui.rep = { desde: '01/01/2000', hasta: h };
    A.render();
  };
  acc.repCSV = () => {
    S().Reportes.rango(ui.rep.desde, ui.rep.hasta); // valida permisos y fechas
    const filas = S().Ventas.todas().filter((v) => D.enRango(v.fecha, ui.rep.desde, ui.rep.hasta)).reverse().map((v) => {
      const t = D.totales(v);
      return [D.folioTexto(v.folio), v.fecha, v.hora, v.usuario, v.nombreCliente, v.estado, t.articulos, D.decimal2(t.bruto), D.decimal2(t.descuentoTotal), D.decimal2(t.total), D.decimal2(t.costo), D.decimal2(t.utilidad),
        ...D.METODOS.map((m) => D.decimal2(D.pagadoCon(v, m)))];
    });
    const csv = D.aCSV(['folio', 'fecha', 'hora', 'cajero', 'cliente', 'estado', 'articulos', 'subtotal', 'descuento', 'total', 'costo', 'utilidad', 'efectivo', 'tarjeta', 'transferencia', 'credito'], filas);
    U.guardarArchivo(`ventas-${D.dmyAIso(ui.rep.desde)}_${D.dmyAIso(ui.rep.hasta)}.csv`, csv, 'text/csv');
  };

  // =================================================================== NÓMINA
  A.vistas.nomina = {
    html() {
      const ts = S().Nomina.trabajadores();
      const pend = S().Nomina.pendientePorTrabajador();
      const pendientes = S().Nomina.asistencias({ soloPendientes: true });
      const todas = S().Nomina.asistencias().filter((a) => a.pagado).slice(0, 20);
      const totalPend = pendientes.reduce((s, a) => s + a.monto, 0);
      return `<div class="card"><div class="row between wrap"><h2>Trabajadores</h2><div class="row"><button class="btn" data-act="nuevoTrab">${ico('plus')} Trabajador</button><button class="btn primary" data-act="asistencia">Registrar asistencia</button></div></div>
        ${ts.length ? `<div class="list mt">${ts.map((t) => `<div class="item"><div class="grow"><div class="name">${esc(t.nombre)} ${t.activo ? '' : '<span class="chip">Inactivo</span>'}</div><div class="meta">Pago diario ${$(t.pagoDiario)}</div></div>${pend.get(t.id) ? `<span class="chip amber">Pendiente ${$(pend.get(t.id))}</span>` : ''}<button class="iconbtn" data-act="editTrab" data-id="${t.id}" aria-label="Editar ${esc(t.nombre)}">${ico('edit')}</button></div>`).join('')}</div>` : '<div class="empty">Agregue a sus trabajadores y su pago diario.</div>'}</div>
        <div class="card"><div class="row between wrap"><h3>Pendientes de pago ${pendientes.length ? `<span class="chip amber">${$(totalPend)}</span>` : ''}</h3>${pendientes.length ? `<div class="row"><button class="btn small" data-act="selTodo">Seleccionar todo</button><button class="btn small primary" data-act="pagarSel">Pagar seleccionados</button></div>` : ''}</div>
        ${pendientes.length ? `<div class="list mt">${pendientes.map((a) => `<label class="item"><input type="checkbox" data-chk="${a.id}"><div class="grow"><div class="name">${esc(a.trabajador)}</div><div class="meta">${esc(a.fecha)} · ${a.turnos / 100} turno(s)</div></div><b class="mono">${$(a.monto)}</b><button class="iconbtn" type="button" data-act="delAsist" data-id="${a.id}" aria-label="Eliminar registro">${ico('trash')}</button></label>`).join('')}</div>` : '<div class="empty">No hay pagos pendientes.</div>'}</div>
        <div class="card"><h3>Últimos pagos</h3>${todas.length ? `<div class="list">${todas.map((a) => `<div class="item"><div class="grow"><div class="name">${esc(a.trabajador)}</div><div class="meta">${esc(a.fecha)} · ${a.turnos / 100} turno(s) ${a.idMovimiento ? '· descontado de caja' : '· fuera de caja'}</div></div><span class="mono">${$(a.monto)}</span><span class="chip green">Pagado</span></div>`).join('')}</div>` : '<div class="empty">Sin pagos registrados.</div>'}</div>`;
    },
  };
  async function formTrabajador(t) {
    return U.formulario({
      titulo: t ? 'Editar trabajador' : 'Nuevo trabajador',
      campos: [
        { name: 'n', label: 'Nombre', value: t ? t.nombre : '', full: true },
        { name: 'p', label: 'Pago por día ($)', value: t ? D.decimal2(t.pagoDiario) : '', inputmode: 'decimal' },
        ...(t ? [{ name: 'a', label: 'Trabajador activo', type: 'checkbox', value: t.activo }] : []),
      ],
      alEnviar: async (v) => {
        if (t) await S().Nomina.actualizarTrabajador(t.id, { nombre: v.n, pagoDiario: monto(v.p, 'El pago diario'), activo: v.a });
        else await S().Nomina.crearTrabajador(v.n, monto(v.p, 'El pago diario'));
      },
    });
  }
  acc.nuevoTrab = async () => { if (await formTrabajador(null)) { U.toast('Trabajador agregado.', 'ok'); A.render(); } };
  acc.editTrab = async (el) => { if (await formTrabajador(S().Nomina.trabajador(Number(el.dataset.id)))) { U.toast('Trabajador actualizado.', 'ok'); A.render(); } };
  acc.asistencia = async () => {
    const ts = S().Nomina.trabajadores().filter((t) => t.activo);
    if (!ts.length) throw new PosError('Primero agregue un trabajador activo.');
    const r = await U.formulario({
      titulo: 'Registrar asistencia / turno', ok: 'Registrar',
      campos: [
        { name: 't', label: 'Trabajador', type: 'select', full: true, value: ts[0].id, options: ts.map((t) => ({ v: t.id, t: `${t.nombre} · ${$(t.pagoDiario)}/día` })) },
        { name: 'f', label: 'Fecha trabajada', type: 'date', value: D.dmyAIso(hoy()), max: D.dmyAIso(hoy()) },
        { name: 'u', label: 'Turnos', type: 'select', value: '100', options: [{ v: '50', t: 'Medio turno' }, { v: '100', t: '1 turno completo' }, { v: '150', t: '1½ turnos' }, { v: '200', t: '2 turnos' }] },
      ],
      alEnviar: async (v) => { await S().Nomina.registrarAsistencia(Number(v.t), D.isoADmy(v.f), Number(v.u)); },
    });
    if (r) { U.toast('Asistencia registrada.', 'ok'); A.render(); }
  };
  acc.selTodo = () => document.querySelectorAll('[data-chk]').forEach((c) => { c.checked = true; });
  acc.delAsist = async (el, e) => {
    e.preventDefault();
    if (await U.confirmar('¿Eliminar este registro de asistencia?', { ok: 'Eliminar', peligro: true })) { await S().Nomina.eliminarAsistencia(Number(el.dataset.id)); A.render(); }
  };
  acc.pagarSel = async () => {
    const ids = [...document.querySelectorAll('[data-chk]:checked')].map((c) => Number(c.dataset.chk));
    if (!ids.length) throw new PosError('Marque las asistencias que desea pagar.');
    const total = S().Nomina.asistencias({ soloPendientes: true }).filter((a) => ids.includes(a.id)).reduce((s, a) => s + a.monto, 0);
    const abierta = S().Caja.estaAbierta();
    let res = null;
    const ok = await U.formulario({
      titulo: 'Pagar nómina', ok: 'Registrar pago',
      cuerpoExtra: `<div class="row between mb"><span class="muted">Total a pagar</span><b class="mono" style="font-size:1.5rem">${$(total)}</b></div>`,
      campos: [{ name: 'caja', label: abierta ? 'Descontar como egreso del efectivo de la caja' : 'Descontar de la caja (la caja está cerrada)', type: 'checkbox', value: abierta }],
      alEnviar: async (v) => { res = await S().Nomina.pagar(ids, v.caja); },
    });
    if (ok && res) { U.toast(`Pago de ${$(res.total)} registrado.`, 'ok'); A.render(); }
  };

  // ================================================================= USUARIOS
  A.vistas.usuarios = {
    html() {
      const l = S().Usuarios.todos();
      return `<div class="card"><div class="row between"><h2>Usuarios</h2><button class="btn primary" data-act="nuevoUsuario">${ico('plus')} Usuario</button></div>
        <div class="list mt">${l.map((u) => `<div class="item"><div class="grow"><div class="name">${esc(u.nombre)} <span class="chip ${u.rol === 'ADMIN' ? 'amber' : ''}">${rolTexto(u.rol)}</span> ${u.activo ? '' : '<span class="chip red">Inactivo</span>'}</div><div class="meta">@${esc(u.usuario)}</div></div>
        <button class="iconbtn" data-act="editUsuario" data-id="${u.id}" aria-label="Editar ${esc(u.usuario)}">${ico('edit')}</button><button class="iconbtn" data-act="passUsuario" data-id="${u.id}" aria-label="Restablecer contraseña de ${esc(u.usuario)}">${ico('lock')}</button></div>`).join('')}</div>
        <p class="small muted mt"><b>Administrador:</b> acceso total. <b>Cajero:</b> ventas, consulta de precios/stock, clientes y abonos.</p></div>`;
    },
  };
  const ROLES = [{ v: 'CAJERO', t: 'Cajero' }, { v: 'ADMIN', t: 'Administrador' }];
  acc.nuevoUsuario = async () => {
    const r = await U.formulario({
      titulo: 'Nuevo usuario',
      campos: [
        { name: 'u', label: 'Usuario', hint: 'Sin espacios', autocomplete: 'off' }, { name: 'n', label: 'Nombre completo' },
        { name: 'r', label: 'Rol', type: 'select', value: 'CAJERO', options: ROLES }, { name: 'p', label: 'Contraseña', type: 'password', autocomplete: 'new-password' },
      ],
      alEnviar: (v) => S().Usuarios.crear(v.u, v.n, v.r, v.p),
    });
    if (r) { U.toast('Usuario creado.', 'ok'); A.render(); }
  };
  acc.editUsuario = async (el) => {
    const u = S().Usuarios.todos().find((x) => x.id === Number(el.dataset.id));
    const r = await U.formulario({
      titulo: `Editar @${u.usuario}`,
      campos: [{ name: 'n', label: 'Nombre completo', value: u.nombre, full: true }, { name: 'r', label: 'Rol', type: 'select', value: u.rol, options: ROLES }, { name: 'a', label: 'Usuario activo', type: 'checkbox', value: u.activo }],
      alEnviar: (v) => S().Usuarios.actualizar(u.id, { nombre: v.n, rol: v.r, activo: v.a }),
    });
    if (r) { U.toast('Usuario actualizado.', 'ok'); A.render(); }
  };
  acc.passUsuario = async (el) => {
    const u = S().Usuarios.todos().find((x) => x.id === Number(el.dataset.id));
    const r = await U.formulario({
      titulo: `Nueva contraseña para @${u.usuario}`,
      campos: [{ name: 'p', label: 'Nueva contraseña', type: 'password', autocomplete: 'new-password', full: true }],
      alEnviar: (v) => S().Usuarios.restablecerPassword(u.id, v.p),
    });
    if (r) U.toast('Contraseña restablecida.', 'ok');
  };

  // ================================================================== AJUSTES
  A.vistas.ajustes = {
    html() {
      const c = S().Config.get(), d = S().Config.resumenDatos();
      return `<div class="card stack"><h2>Datos del negocio</h2>
        <label class="f">Nombre del negocio<input id="cf_n" value="${esc(c.nombre)}"></label>
        <label class="f">Dirección<input id="cf_d" value="${esc(c.direccion)}"></label>
        <div class="grid2"><label class="f">Teléfono<input id="cf_t" value="${esc(c.telefono)}" inputmode="tel"></label>
        <label class="f">Descuento de cumpleaños (%)<input id="cf_c" value="${D.decimal2(c.descCumpleBp)}" inputmode="decimal"></label></div>
        <label class="f">Leyenda al pie del ticket<input id="cf_l" value="${esc(c.leyenda)}"></label>
        <button class="btn primary" data-act="guardarConfig" style="align-self:flex-start">Guardar</button></div>
      <div class="card stack"><h2>Respaldo de datos</h2>
        <p class="muted small" style="margin:0">Todo se guarda en este dispositivo (${esc(d.motor)}): ${d.productos} productos, ${d.clientes} clientes, ${d.ventas} ventas. Haga respaldos periódicos y guárdelos fuera del dispositivo.</p>
        <div class="row wrap"><button class="btn" data-act="exportar">${ico('download')} Exportar respaldo</button><button class="btn" data-act="importar">Restaurar respaldo…</button></div></div>
      ${ui.instalar ? `<div class="card stack"><h2>Instalar aplicación</h2><button class="btn primary" data-act="instalarApp" style="align-self:flex-start">Instalar en este dispositivo</button></div>` : ''}
      <div class="card stack"><h2>Zona de peligro</h2><p class="muted small" style="margin:0">Borra productos, ventas, clientes y usuarios de este dispositivo. No se puede deshacer.</p>
        <button class="btn danger" data-act="borrarTodo" style="align-self:flex-start">Borrar todos los datos</button></div>`;
    },
  };
  acc.guardarConfig = async () => {
    const v = (id) => document.getElementById(id).value;
    await S().Config.guardar({ nombre: v('cf_n'), direccion: v('cf_d'), telefono: v('cf_t'), leyenda: v('cf_l'), descCumpleBp: monto(v('cf_c'), 'El descuento') });
    U.toast('Configuración guardada.', 'ok'); A.render();
  };
  acc.exportar = () => {
    const obj = S().Config.exportar();
    U.guardarArchivo(`sistemapos-respaldo-${D.dmyAIso(hoy())}.json`, JSON.stringify(obj), 'application/json');
  };
  acc.importar = async () => {
    const txt = await U.leerArchivoTexto();
    if (txt === null) return;
    let obj;
    try { obj = JSON.parse(txt); } catch (e) { throw new PosError('El archivo no es un JSON válido.'); }
    if (!(await U.confirmar('Esto <b>reemplazará todos los datos actuales</b> por los del respaldo y cerrará su sesión. ¿Continuar?', { ok: 'Restaurar', peligro: true }))) return;
    await S().Config.importar(obj);
    U.toast('Respaldo restaurado. Inicie sesión de nuevo.', 'ok', 6000);
    ui.borrador = null; A.render();
  };
  acc.borrarTodo = async () => {
    const ok = await U.formulario({
      titulo: 'Borrar todos los datos', ok: 'Borrar todo', peligro: true,
      cuerpoExtra: '<p>Se eliminará <b>todo</b> y la aplicación volverá a su estado inicial. Considere exportar un respaldo primero.</p>',
      campos: [{ name: 'c', label: 'Escriba BORRAR para confirmar', full: true }],
      alEnviar: (v) => { if (v.c.trim() !== 'BORRAR') throw new PosError('Escriba la palabra BORRAR para confirmar.'); },
    });
    if (!ok) return;
    await S().Config.reiniciar();
    ui.borrador = null; ui.vista = 'venta'; ui.ocultos = {};
    U.toast('Datos borrados.', 'ok'); A.render();
  };

  // ================================================================== ARRANQUE
  A.arrancar = async function () {
    const store = POS.Store;
    store.onError = () => U.toast('No se pudo guardar en este dispositivo. Exporte un respaldo y revise el almacenamiento.', 'err', 9000);
    await store.init();
    A.S = POS.crearServicios(store);
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* opcional */ }
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ui.instalar = e; A.render(); });
    window.addEventListener('appinstalled', () => { ui.instalar = null; A.render(); });
    A.render();
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  };
  document.addEventListener('DOMContentLoaded', () => { A.arrancar().catch((e) => { console.error(e); document.getElementById('app').innerHTML = '<div style="padding:24px">No se pudo iniciar la aplicación: ' + esc(e.message) + '</div>'; }); });
})(typeof globalThis !== 'undefined' ? globalThis : window);
