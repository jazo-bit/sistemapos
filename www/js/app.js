/* SistemaPOS – interfaz: login, navegación y módulos de Venta, Historial, Inventario y Clientes.
   Los módulos administrativos (Caja, Reportes, Nómina, Usuarios, Ajustes) están en admin.js. */
(function (g) {
  'use strict';
  const POS = g.POS;
  const D = POS.Domain, U = POS.UI, ico = U.ico, esc = D.esc, $ = D.dinero;
  const PosError = POS.PosError;

  const A = (POS.App = {
    S: null,
    vistas: {}, acciones: {}, entradas: {},
    ui: { vista: 'venta', borrador: null, busq: '', ocultos: {}, inv: { q: '', bajo: false }, cli: { q: '', deuda: false }, ven: { f: '', q: '' }, fallos: 0, bloqueoHasta: 0, instalar: null },
  });
  const ui = A.ui;
  const app = () => document.getElementById('app');
  const S = () => A.S;

  // ------------------------------------------------------------------ Helpers
  const monto = (txt, etiqueta = 'El monto') => {
    const s = String(txt ?? '').trim();
    if (!s) return 0;
    const v = D.parseDecimal2(s);
    if (v === null) throw new PosError(`${etiqueta} no es válido (use números, p. ej. 125.50).`);
    return v;
  };
  const entero = (txt, etiqueta) => {
    const v = D.parseEntero(txt);
    if (v === null) throw new PosError(`${etiqueta} debe ser un número entero.`);
    return v;
  };
  const rolTexto = (r) => (r === 'ADMIN' ? 'Administrador' : 'Cajero');
  A.helpers = { monto, entero, rolTexto };

  const MENU = [
    { id: 'venta', t: 'Venta', i: 'cart' },
    { id: 'ventas', t: 'Historial', i: 'list' },
    { id: 'inventario', t: 'Inventario', i: 'box' },
    { id: 'clientes', t: 'Clientes', i: 'users' },
    { id: 'caja', t: 'Caja', i: 'cash', admin: true },
    { id: 'reportes', t: 'Reportes', i: 'chart', admin: true },
    { id: 'nomina', t: 'Nómina', i: 'id', admin: true },
    { id: 'usuarios', t: 'Usuarios', i: 'lock', admin: true },
    { id: 'ajustes', t: 'Ajustes', i: 'gear', admin: true },
  ];

  // ------------------------------------------------------------------- Render
  function avisos() {
    if (!['venta', 'inventario', 'clientes'].includes(ui.vista)) return '';
    let h = '';
    const bajos = S().Productos.stockBajo();
    if (bajos.length && !ui.ocultos.stock) {
      const nombres = bajos.slice(0, 4).map((p) => esc(p.nombre)).join(', ') + (bajos.length > 4 ? '…' : '');
      h += `<div class="alert red">${ico('warn')}<div><b>${bajos.length} producto${bajos.length > 1 ? 's' : ''} con stock bajo</b><br><span class="small">${nombres}</span>
        ${ui.vista !== 'inventario' ? ` · <a href="#" data-act="verStockBajo" style="color:inherit;font-weight:700">Ver</a>` : ''}</div><button data-act="ocultarAviso" data-k="stock" aria-label="Ocultar aviso">×</button></div>`;
    }
    const hoy = S().Clientes.cumpleaneros().filter((x) => x.hoy);
    if (hoy.length && !ui.ocultos.cumple) {
      h += `<div class="alert green">${ico('cake')}<div><b>Hoy cumple años:</b> ${hoy.map((x) => esc(x.cliente.nombre)).join(', ')}<br><span class="small">Ofrezca su promoción de cumpleaños (${D.porcentajeTexto(S().Config.get().descCumpleBp)}).</span></div><button data-act="ocultarAviso" data-k="cumple" aria-label="Ocultar aviso">×</button></div>`;
    }
    return h;
  }

  function render() {
    const root = app();
    if (!S().Auth.usuario) { root.innerHTML = vLogin(); setTimeout(() => { const i = document.getElementById('lg_u') || document.getElementById('lg_n'); if (i) i.focus(); }, 30); return; }
    const u = S().Auth.usuario;
    const items = MENU.filter((m) => !m.admin || u.rol === 'ADMIN');
    if (!items.some((m) => m.id === ui.vista)) ui.vista = 'venta';
    const abierta = S().Caja.estaAbierta();
    root.innerHTML = `<div class="shell">
      <header class="topbar">
        <div class="grow" style="min-width:0"><div class="title">${esc(S().Config.get().nombre)}</div><div class="who">${esc(u.nombre)} · ${rolTexto(u.rol)}</div></div>
        <span class="badge-caja ${abierta ? 'abierta' : ''}">Caja ${abierta ? 'abierta' : 'cerrada'}</span>
        ${ui.instalar ? `<button class="btn small" data-act="instalarApp">Instalar</button>` : ''}
        <button class="btn small iconbtn" data-act="miCuenta" aria-label="Mi cuenta" title="Mi cuenta">${ico('lock')}</button>
        <button class="btn small iconbtn" data-act="salir" aria-label="Cerrar sesión" title="Cerrar sesión">${ico('out')}</button>
      </header>
      <nav class="nav" aria-label="Módulos">${items.map((m) => `<button class="${m.id === ui.vista ? 'on' : ''}" data-act="ir" data-v="${m.id}" ${m.id === ui.vista ? 'aria-current="page"' : ''}>${ico(m.i)}<span>${m.t}</span></button>`).join('')}</nav>
      <main class="main" id="main">${avisos()}${A.vistas[ui.vista].html()}</main></div>`;
    if (A.vistas[ui.vista].montar) A.vistas[ui.vista].montar();
    window.scrollTo(0, 0);
  }
  A.render = render;

  // -------------------------------------------------------------------- Login
  function vLogin() {
    const primera = S().Auth.necesitaConfiguracionInicial();
    const logo = `<div class="logo">${ico('shop')}</div>`;
    if (primera) {
      return `<div class="login"><form class="card stack" data-form="setup" autocomplete="off">${logo}<h1>Bienvenido a SistemaPOS</h1>
        <p class="muted" style="margin:0">Cree la cuenta del Administrador para comenzar. Todos los datos se guardan en este dispositivo.</p>
        <label class="f">Nombre del negocio<input id="lg_n" name="negocio" value="Mi Negocio" required></label>
        <label class="f">Su nombre<input name="nombre" placeholder="Ej. María Pérez" required></label>
        <label class="f">Usuario<input name="usuario" value="admin" autocapitalize="off" required></label>
        <label class="f">Contraseña<input name="pass" type="password" minlength="4" required><span class="field-hint">Mínimo 4 caracteres.</span></label>
        <label class="f">Repetir contraseña<input name="pass2" type="password" required></label>
        <button class="btn primary block" type="submit">Crear cuenta y entrar</button></form></div>`;
    }
    return `<div class="login"><form class="card stack" data-form="login">${logo}<h1>SistemaPOS</h1>
      <p class="muted" style="margin:0">${esc(S().Config.get().nombre)} · Inicie sesión</p>
      <label class="f">Usuario<input id="lg_u" name="usuario" autocapitalize="off" autocomplete="username" required></label>
      <label class="f">Contraseña<input name="pass" type="password" autocomplete="current-password" required></label>
      <button class="btn primary block" type="submit">Entrar</button>
      ${ui.instalar ? `<button class="btn block" type="button" data-act="instalarApp">Instalar aplicación</button>` : ''}</form></div>`;
  }

  document.addEventListener('submit', async (e) => {
    const f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    const btn = f.querySelector('button[type=submit]');
    if (btn) btn.disabled = true;
    await U.ejecutar(async () => {
      if (f.dataset.form === 'setup') {
        if (d.pass !== d.pass2) throw new PosError('Las contraseñas no coinciden.');
        const cfg = S().Config.get();
        await S().Auth.crearAdminInicial(d.usuario, d.nombre, d.pass);
        await S().Config.guardar({ ...cfg, nombre: String(d.negocio).trim() || cfg.nombre });
        ui.vista = 'venta';
      } else {
        const ahora = Date.now();
        if (ahora < ui.bloqueoHasta) throw new PosError(`Demasiados intentos. Espere ${Math.ceil((ui.bloqueoHasta - ahora) / 1000)} s.`);
        try { S().Auth.iniciarSesion(d.usuario, d.pass); ui.fallos = 0; }
        catch (err) {
          if (++ui.fallos >= 5) { ui.bloqueoHasta = Date.now() + 30000; ui.fallos = 0; }
          throw err;
        }
        ui.vista = 'venta';
      }
      ui.borrador = S().Ventas.nuevoBorrador();
      ui.ocultos = {};
      render();
    });
    if (btn) btn.disabled = false;
  });

  // --------------------------------------------------------------- Delegación
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = A.acciones[el.dataset.act];
    if (!fn) return;
    e.preventDefault();
    U.ejecutar(() => fn(el, e));
  });
  document.addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.in;
    if (k && A.entradas[k]) A.entradas[k](e.target, e);
  });

  const acc = A.acciones;
  acc.ir = (el) => { ui.vista = el.dataset.v; render(); };
  acc.ocultarAviso = (el) => { ui.ocultos[el.dataset.k] = true; render(); };
  acc.verStockBajo = () => { ui.vista = 'inventario'; ui.inv = { q: '', bajo: true }; render(); };
  acc.salir = () => { S().Auth.cerrarSesion(); ui.borrador = null; render(); };
  acc.instalarApp = async () => {
    const ev = ui.instalar; if (!ev) return;
    ev.prompt(); await ev.userChoice; ui.instalar = null; render();
  };
  acc.miCuenta = async () => {
    await U.formulario({
      titulo: 'Mi cuenta · cambiar contraseña',
      cuerpoExtra: `<p class="muted small">Sesión de <b>${esc(S().Auth.usuario.nombre)}</b> (${rolTexto(S().Auth.usuario.rol)}).</p>`,
      campos: [
        { name: 'a', label: 'Contraseña actual', type: 'password', autocomplete: 'current-password', full: true },
        { name: 'n', label: 'Nueva contraseña', type: 'password', autocomplete: 'new-password' },
        { name: 'n2', label: 'Repetir nueva', type: 'password', autocomplete: 'new-password' },
      ],
      alEnviar: async (v) => {
        if (v.n !== v.n2) throw new PosError('Las contraseñas nuevas no coinciden.');
        await S().Usuarios.cambiarMiPassword(v.a, v.n);
        U.toast('Contraseña actualizada.', 'ok');
      },
    });
  };

  // ===================================================================== VENTA
  const hoyTxt = () => D.fechaHoy();

  function htmlCajaCerrada() {
    return `<div class="card stack" style="max-width:460px;margin:20px auto">
      <h2>La caja está cerrada</h2>
      <p class="muted" style="margin:0">Indique el fondo inicial (efectivo con el que arranca la caja) para comenzar a vender.</p>
      <label class="f">Fondo inicial ($)<input id="fondo" inputmode="decimal" placeholder="0.00" value="0"></label>
      <button class="btn primary block" data-act="abrirCaja">Abrir caja</button></div>`;
  }
  acc.abrirCaja = async () => {
    const f = monto(document.getElementById('fondo').value, 'El fondo inicial');
    await S().Caja.abrir(f);
    U.toast('Caja abierta.', 'ok');
    render();
  };

  A.vistas.venta = {
    html() {
      if (!S().Caja.estaAbierta()) return htmlCajaCerrada();
      return `<div class="pos"><section><div class="card">
          <label class="f" for="q">Buscar producto (nombre, código o escáner)
            <input id="q" data-in="buscar" placeholder="Ej. leche, 7501…" autocomplete="off" inputmode="search" value="${esc(ui.busq)}"></label>
          <div id="res" class="mt"></div></div></section>
        <aside class="cartcol"><div class="card" id="cart"></div></aside></div>`;
    },
    montar() {
      if (!S().Caja.estaAbierta()) return;
      if (!ui.borrador) ui.borrador = S().Ventas.nuevoBorrador();
      pintarResultados(); pintarCarrito();
    },
  };

  function pintarResultados() {
    const cont = document.getElementById('res');
    if (!cont) return;
    const lista = S().Productos.buscar(ui.busq).slice(0, 40);
    if (!S().Productos.todos().length) { cont.innerHTML = `<div class="empty">No hay productos registrados.${S().Auth.esAdmin() ? ' Agregue productos en <b>Inventario</b>.' : ' Pida al Administrador que los registre.'}</div>`; return; }
    if (!lista.length) { cont.innerHTML = `<div class="empty">Sin resultados para “${esc(ui.busq)}”.</div>`; return; }
    cont.innerHTML = lista.map((p) => {
      const enCarrito = (ui.borrador.lineas.find((l) => l.codigo === p.codigo) || {}).cantidad || 0;
      const sin = p.stock - enCarrito <= 0;
      return `<button class="result" data-act="addProd" data-c="${esc(p.codigo)}" ${sin ? 'disabled' : ''}>
        <div class="grow"><div class="name">${esc(p.nombre)}</div><div class="small muted">${esc(p.codigo)} · ${esc(p.categoria)}</div></div>
        <div class="right"><div class="mono"><b>${$(p.precio)}</b></div><div class="small ${p.stock <= p.minimo ? 'low' : 'muted'}">${p.stock <= 0 ? 'Agotado' : 'Stock ' + p.stock}${enCarrito ? ' · en carrito ' + enCarrito : ''}</div></div></button>`;
    }).join('');
  }

  A.entradas.buscar = (el) => { ui.busq = el.value; pintarResultados(); };
  document.addEventListener('keydown', (e) => {
    if (e.target.id !== 'q' || e.key !== 'Enter') return;
    e.preventDefault();
    const lista = S().Productos.buscar(ui.busq);
    const q = ui.busq.trim().toLowerCase();
    const p = lista.length === 1 ? lista[0] : lista.find((x) => x.codigo.toLowerCase() === q);
    if (!p) { U.toast(lista.length ? 'Elija un producto de la lista.' : 'Producto no encontrado.', 'err'); return; }
    U.ejecutar(() => {
      S().Ventas.agregar(ui.borrador, p, 1);
      ui.busq = ''; e.target.value = '';
      pintarResultados(); pintarCarrito(); e.target.focus();
    });
  });

  acc.addProd = (el) => {
    const p = S().Productos.porCodigo(el.dataset.c);
    S().Ventas.agregar(ui.borrador, p, 1);
    pintarResultados(); pintarCarrito();
  };

  function pintarCarrito() {
    const cont = document.getElementById('cart');
    if (!cont) return;
    const b = ui.borrador, t = D.totales(b);
    const c = b.idCliente ? S().Clientes.porId(b.idCliente) : null;
    let cumple = '';
    if (c && c.nacimiento) {
      if (D.cumpleHoy(c.nacimiento, hoyTxt())) cumple = `<div class="alert green" style="margin:8px 0 0">${ico('cake')}<div><b>¡Hoy es su cumpleaños!</b> Ofrezca ${D.porcentajeTexto(S().Config.get().descCumpleBp)} de descuento.</div><button class="btn small" data-act="promoCumple" style="margin-left:auto;font-size:.85rem">Aplicar</button></div>`;
      else if (D.cumpleEnMes(c.nacimiento, hoyTxt())) cumple = `<div class="small mt"><span class="chip amber">Cumple años este mes (${esc(c.nacimiento.slice(0, 5))})</span></div>`;
    }
    cont.innerHTML = `<div class="row between"><h2>Carrito${t.articulos ? ` <span class="chip">${t.articulos}</span>` : ''}</h2>${b.lineas.length ? `<button class="btn ghost small" data-act="vaciar">Vaciar</button>` : ''}</div>
      <button class="btn block mt" data-act="elegirCliente">${ico('users')}<span style="overflow:hidden;text-overflow:ellipsis">${c ? esc(c.nombre) + (c.saldo > 0 ? ' · debe ' + $(c.saldo) : '') : 'Cliente (opcional)'}</span></button>${cumple}
      <div class="mt">${b.lineas.length ? b.lineas.map((l) => {
        const dsc = D.lineaDescuento(l);
        return `<div class="cartline"><div class="row between"><div class="name grow" style="font-weight:600">${esc(l.nombre)}</div>
          <div class="right mono"><b>${$(D.lineaSubtotal(l))}</b>${dsc ? `<div class="small muted"><s>${$(D.lineaBruto(l))}</s> −${D.descuentoTexto(l.desc)}</div>` : ''}</div></div>
          <div class="row between mt" style="margin-top:6px"><span class="small muted mono">${$(l.precio)} c/u</span>
          <div class="row gap-s"><div class="qty"><button data-act="qty" data-c="${esc(l.codigo)}" data-d="-1" aria-label="Quitar uno">−</button><span data-act="qtyEdit" data-c="${esc(l.codigo)}" role="button" tabindex="0" aria-label="Cambiar cantidad">${l.cantidad}</span><button data-act="qty" data-c="${esc(l.codigo)}" data-d="1" aria-label="Agregar uno">+</button></div>
          <button class="iconbtn" data-act="descLinea" data-c="${esc(l.codigo)}" aria-label="Descuento al artículo" title="Descuento">${ico('tag')}</button>
          <button class="iconbtn" data-act="quitar" data-c="${esc(l.codigo)}" aria-label="Quitar artículo" title="Quitar">${ico('trash')}</button></div></div></div>`;
      }).join('') : `<div class="empty">Agregue productos desde la búsqueda.</div>`}</div>
      <div class="totals mt">
        ${t.descuentoTotal ? `<div class="line muted"><span>Subtotal</span><span class="mono">${$(t.bruto)}</span></div>` : ''}
        ${t.descLineas ? `<div class="line muted"><span>Desc. productos</span><span class="mono">−${$(t.descLineas)}</span></div>` : ''}
        ${t.descGeneral ? `<div class="line muted"><span>Desc. general (${D.descuentoTexto(b.desc)})</span><span class="mono">−${$(t.descGeneral)}</span></div>` : ''}
        <div class="line grand"><span>Total</span><span class="mono">${$(t.total)}</span></div></div>
      <div class="row mt"><button class="btn grow" data-act="descGeneral" ${b.lineas.length ? '' : 'disabled'}>${ico('tag')} Descuento general</button></div>
      <button class="btn primary block mt" data-act="cobrar" ${b.lineas.length && t.total > 0 ? '' : 'disabled'} style="min-height:54px;font-size:1.1rem">Cobrar ${b.lineas.length ? $(t.total) : ''}</button>`;
  }

  acc.qty = (el) => {
    const l = ui.borrador.lineas.find((x) => x.codigo === el.dataset.c);
    const n = l.cantidad + Number(el.dataset.d);
    if (n <= 0) S().Ventas.quitar(ui.borrador, l.codigo);
    else S().Ventas.fijarCantidad(ui.borrador, l.codigo, n);
    pintarResultados(); pintarCarrito();
  };
  acc.qtyEdit = async (el) => {
    const l = ui.borrador.lineas.find((x) => x.codigo === el.dataset.c);
    const r = await U.formulario({
      titulo: `Cantidad · ${l.nombre}`, ok: 'Aplicar',
      campos: [{ name: 'c', label: 'Cantidad', value: String(l.cantidad), inputmode: 'numeric', full: true }],
      alEnviar: (v) => S().Ventas.fijarCantidad(ui.borrador, l.codigo, entero(v.c, 'La cantidad')),
    });
    if (r) { pintarResultados(); pintarCarrito(); }
  };
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.act === 'qtyEdit') { e.preventDefault(); e.target.click(); }
  });
  acc.quitar = (el) => { S().Ventas.quitar(ui.borrador, el.dataset.c); pintarResultados(); pintarCarrito(); };
  acc.vaciar = async () => {
    if (await U.confirmar('¿Quitar todos los artículos del carrito?', { ok: 'Vaciar', peligro: true })) {
      ui.borrador = S().Ventas.nuevoBorrador(); pintarResultados(); pintarCarrito();
    }
  };

  async function pedirDescuento(titulo, actual, aplicar) {
    const r = await U.formulario({
      titulo, ok: 'Aplicar',
      campos: [
        { name: 'tipo', label: 'Tipo de descuento', type: 'select', value: actual.tipo === 'MONTO' ? 'MONTO' : 'PORCENTAJE', options: [{ v: 'PORCENTAJE', t: 'Porcentaje (%)' }, { v: 'MONTO', t: 'Monto fijo ($)' }] },
        { name: 'valor', label: 'Valor', value: D.descuentoActivo(actual) ? D.decimal2(actual.valor) : '', inputmode: 'decimal', placeholder: '0', hint: 'Deje 0 o vacío para quitar el descuento.' },
      ],
      alEnviar: (v) => {
        const n = monto(v.valor, 'El valor');
        aplicar(n === 0 ? 'NINGUNO' : v.tipo, n);
      },
    });
    if (r) pintarCarrito();
  }
  acc.descLinea = (el) => {
    const l = ui.borrador.lineas.find((x) => x.codigo === el.dataset.c);
    return pedirDescuento(`Descuento · ${l.nombre}`, l.desc, (tipo, v) => S().Ventas.descuentoLinea(ui.borrador, l.codigo, tipo, v));
  };
  acc.descGeneral = () => pedirDescuento('Descuento general de la venta', ui.borrador.desc, (tipo, v) => S().Ventas.descuentoGeneral(ui.borrador, tipo, v));
  acc.promoCumple = () => { const bp = S().Ventas.aplicarPromoCumple(ui.borrador); U.toast(`Promoción de cumpleaños aplicada (${D.porcentajeTexto(bp)}).`, 'ok'); pintarCarrito(); };

  // ---- Cliente de la venta
  async function formCliente(existente) {
    let guardado = null;
    const r = await U.formulario({
      titulo: existente ? 'Editar cliente' : 'Nuevo cliente',
      campos: [
        { name: 'nombre', label: 'Nombre', value: existente ? existente.nombre : '', full: true },
        { name: 'telefono', label: 'Teléfono', value: existente ? existente.telefono : '', type: 'tel', inputmode: 'tel' },
        { name: 'nac', label: 'Fecha de nacimiento', type: 'date', value: existente ? D.dmyAIso(existente.nacimiento) : '', max: D.dmyAIso(hoyTxt()) },
      ],
      alEnviar: async (v) => {
        const datos = { nombre: v.nombre, telefono: v.telefono, nacimiento: D.isoADmy(v.nac) };
        guardado = existente ? await S().Clientes.actualizar(existente.id, datos) : await S().Clientes.crear(datos);
      },
    });
    return r ? guardado : null;
  }
  A.formCliente = formCliente;

  async function elegirClienteModal() {
    return U.abrirModal({
      titulo: 'Seleccionar cliente',
      cuerpo: `<input id="cq" placeholder="Buscar por nombre o teléfono" data-no-enter autocomplete="off"><div id="clist" class="list mt"></div>`,
      acciones: [{ texto: 'Cancelar', valor: null }, { texto: 'Sin cliente', valor: 0 }, { texto: '+ Nuevo cliente', clase: 'primary', valor: 'nuevo' }],
      alMontar(ov, cerrar) {
        const pint = () => {
          const l = S().Clientes.buscar(ov.querySelector('#cq').value).slice(0, 50);
          ov.querySelector('#clist').innerHTML = l.length ? l.map((c) => `<div class="item click" data-cid="${c.id}" tabindex="0"><div class="grow"><div class="name">${esc(c.nombre)}</div><div class="meta">${esc(c.telefono || 'Sin teléfono')}</div></div>${c.saldo > 0 ? `<span class="chip red">Debe ${$(c.saldo)}</span>` : ''}</div>`).join('') : '<div class="empty">Sin resultados.</div>';
        };
        ov.querySelector('#cq').addEventListener('input', pint);
        ov.querySelector('#clist').addEventListener('click', (e) => { const b = e.target.closest('[data-cid]'); if (b) cerrar(+b.dataset.cid); });
        pint();
      },
    });
  }
  acc.elegirCliente = async () => {
    const r = await elegirClienteModal();
    if (r === null) return;
    if (r === 'nuevo') { const c = await formCliente(null); if (!c) return; S().Ventas.asignarCliente(ui.borrador, c.id); }
    else S().Ventas.asignarCliente(ui.borrador, r);
    pintarCarrito();
  };

  // ---- Cobro
  acc.cobrar = async () => {
    const b = ui.borrador, t = D.totales(b);
    const c = b.idCliente ? S().Clientes.porId(b.idCliente) : null;
    const metodos = D.METODOS;
    const campo = (m) => {
      const bloqueado = m === 'CREDITO' && !c;
      return `<div class="stack gap-s"><div class="row between"><label class="f" for="p_${m}" style="flex:1">${D.METODO_ETIQUETA[m]}</label><button type="button" class="btn small" data-quick="${m}" ${bloqueado ? 'disabled' : ''}>Todo</button></div>
        <input id="p_${m}" data-pay inputmode="decimal" placeholder="0.00" ${bloqueado ? 'disabled' : ''}>${bloqueado ? '<span class="field-hint">Elija un cliente para vender a crédito.</span>' : ''}</div>`;
    };
    const venta = await U.abrirModal({
      titulo: 'Cobrar', ancho: 'wide',
      cuerpo: `<div class="row between"><span class="muted">Total a pagar</span><b class="mono" style="font-size:1.8rem">${$(t.total)}</b></div>
        <p class="small muted" style="margin:6px 0 12px">Elija “Todo” en un método, o reparta el pago entre varios (p. ej. parte en efectivo y parte a crédito).</p>
        <div class="paygrid">${metodos.map(campo).join('')}</div>
        <div id="recibidoBox" class="hidden mt"><label class="f">Efectivo recibido del cliente<input id="p_recibido" inputmode="decimal" placeholder="0.00" data-no-enter></label></div>
        <div id="payResumen" class="alert amber mt" style="font-weight:700"></div>`,
      acciones: [
        { texto: 'Cancelar', valor: null },
        {
          texto: 'Confirmar venta', clase: 'primary',
          onClick: async (ov) => {
            const pagos = metodos.map((m) => ({ metodo: m, monto: monto(ov.querySelector('#p_' + m).value, 'El monto de ' + D.METODO_ETIQUETA[m]) }));
            const ef = pagos.find((p) => p.metodo === 'EFECTIVO').monto;
            const rec = ov.querySelector('#p_recibido').value.trim();
            return S().Ventas.confirmar(b, pagos, ef > 0 ? (rec ? monto(rec, 'El efectivo recibido') : ef) : 0);
          },
        },
      ],
      alMontar(ov) {
        let recibidoManual = false;
        const val = (m) => { const v = D.parseDecimal2(ov.querySelector('#p_' + m).value.trim() || '0'); return v === null ? 0 : v; };
        const act = () => {
          const ef = val('EFECTIVO');
          const sum = metodos.reduce((s, m) => s + val(m), 0);
          const box = ov.querySelector('#recibidoBox'), inp = ov.querySelector('#p_recibido');
          box.classList.toggle('hidden', ef <= 0);
          if (!recibidoManual) inp.value = ef > 0 ? D.decimal2(ef) : '';
          const rec = D.parseDecimal2(inp.value.trim() || '0') ?? 0;
          const r = ov.querySelector('#payResumen');
          const falta = t.total - sum;
          if (falta > 0) { r.className = 'alert amber mt'; r.textContent = `Falta por asignar: ${$(falta)}`; }
          else if (falta < 0) { r.className = 'alert red mt'; r.textContent = `Se asignó ${$(-falta)} de más.`; }
          else if (ef > 0 && rec < ef) { r.className = 'alert red mt'; r.textContent = `El efectivo recibido no cubre ${$(ef)}.`; }
          else { r.className = 'alert green mt'; r.textContent = ef > 0 ? `Pago completo · Cambio: ${$(rec - ef)}` : 'Pago completo'; }
        };
        ov.addEventListener('input', (e) => { if (e.target.id === 'p_recibido') recibidoManual = true; act(); });
        ov.addEventListener('click', (e) => {
          const q = e.target.closest('[data-quick]'); if (!q) return;
          metodos.forEach((m) => { if (!ov.querySelector('#p_' + m).disabled) ov.querySelector('#p_' + m).value = ''; });
          ov.querySelector('#p_' + q.dataset.quick).value = D.decimal2(t.total);
          recibidoManual = false; act();
          if (q.dataset.quick === 'EFECTIVO') { ov.querySelector('#p_recibido').focus(); ov.querySelector('#p_recibido').select(); }
        });
        // Atajo: efectivo por defecto
        ov.querySelector('[data-quick="EFECTIVO"]').click();
      },
    });
    if (!venta) return;
    ui.borrador = S().Ventas.nuevoBorrador();
    ui.busq = '';
    render();
    U.toast(`Venta #${D.folioTexto(venta.folio)} registrada.`, 'ok');
    await mostrarTicket(venta);
    const q = document.getElementById('q'); if (q) q.focus();
  };

  // ---- Ticket
  async function mostrarTicket(venta) {
    const texto = S().Ventas.ticket(venta);
    const admin = S().Auth.esAdmin() && venta.estado !== 'CANCELADA';
    const acciones = [{ texto: 'Cerrar', valor: null }];
    if (admin) acciones.unshift({ texto: 'Cancelar venta', clase: 'danger', valor: 'cancelar' });
    acciones.push(
      { texto: `${ico('download')} .txt`, cerrar: false, onClick: () => { U.guardarArchivo(`ticket-${D.folioTexto(venta.folio)}.txt`, texto); return false; } },
      { texto: `${ico('print')} Imprimir`, clase: 'primary', cerrar: false, onClick: () => { U.imprimirTexto(texto); return false; } },
    );
    const r = await U.abrirModal({
      titulo: `Ticket #${D.folioTexto(venta.folio)}`, sinFoco: true,
      cuerpo: `${venta.estado === 'CANCELADA' ? `<div class="alert red">Venta cancelada por ${esc(venta.canceladaPor)} el ${esc(venta.fechaCancelacion)}. Motivo: ${esc(venta.motivoCancelacion)}</div>` : ''}<pre class="ticket">${esc(texto)}</pre>`,
      acciones,
    });
    if (r === 'cancelar') {
      const ok = await U.formulario({
        titulo: `Cancelar venta #${D.folioTexto(venta.folio)}`, ok: 'Cancelar venta', peligro: true,
        cuerpoExtra: `<p class="small muted">Se devolverán los productos al inventario y se revertirá el crédito (fiado) de esta venta.</p>`,
        campos: [{ name: 'motivo', label: 'Motivo de la cancelación', full: true }],
        alEnviar: async (v) => { const res = await S().Ventas.cancelar(venta.folio, v.motivo); if (res.aviso) U.toast(res.aviso, '', 7000); },
      });
      if (ok) { U.toast('Venta cancelada.', 'ok'); render(); }
    }
  }
  A.mostrarTicket = mostrarTicket;
  acc.verTicket = (el) => mostrarTicket(S().Ventas.porFolio(Number(el.dataset.f)));

  // ============================================================== HISTORIAL
  A.vistas.ventas = {
    html() {
      return `<div class="card"><div class="row wrap"><label class="f grow" style="min-width:150px">Fecha<input type="date" data-in="venFecha" value="${esc(ui.ven.f)}"></label>
        <label class="f grow" style="min-width:150px">Folio o cliente<input data-in="venQ" placeholder="Buscar…" value="${esc(ui.ven.q)}"></label>
        <button class="btn" data-act="venHoy" style="align-self:flex-end">Hoy</button><button class="btn ghost" data-act="venTodas" style="align-self:flex-end">Todas</button></div>
        <div id="venList" class="list mt"></div></div>`;
    },
    montar() { pintarVentas(); },
  };
  function pintarVentas() {
    const c = document.getElementById('venList'); if (!c) return;
    const q = D.normalizar(ui.ven.q), f = D.isoADmy(ui.ven.f);
    const l = S().Ventas.todas().filter((v) => (!f || v.fecha === f) && (!q || String(v.folio) === q.replace(/^0+/, '') || D.folioTexto(v.folio).includes(q) || D.normalizar(v.nombreCliente).includes(q))).slice(0, 150);
    c.innerHTML = l.length ? l.map((v) => { const t = D.totales(v); return `<div class="item click" data-act="verTicket" data-f="${v.folio}" tabindex="0">
      <div class="grow"><div class="name">#${D.folioTexto(v.folio)} · ${$(t.total)} ${v.estado === 'CANCELADA' ? '<span class="chip red">Cancelada</span>' : ''}</div>
      <div class="meta">${esc(v.fecha)} ${esc(v.hora.slice(0, 5))} · ${esc(v.usuario)}${v.nombreCliente ? ' · ' + esc(v.nombreCliente) : ''} · ${t.articulos} art.</div></div>
      <div class="small muted right">${v.pagos.map((p) => D.METODO_ETIQUETA[p.metodo]).join(' + ')}</div></div>`; }).join('') : '<div class="empty">No hay ventas con ese filtro.</div>';
  }
  A.entradas.venFecha = (el) => { ui.ven.f = el.value; pintarVentas(); };
  A.entradas.venQ = (el) => { ui.ven.q = el.value; pintarVentas(); };
  acc.venHoy = () => { ui.ven.f = D.dmyAIso(hoyTxt()); render(); };
  acc.venTodas = () => { ui.ven = { f: '', q: '' }; render(); };

  // ============================================================== INVENTARIO
  A.vistas.inventario = {
    html() {
      const admin = S().Auth.esAdmin();
      return `<div class="card"><div class="row wrap"><label class="f grow" style="min-width:180px">Buscar<input data-in="invQ" placeholder="Nombre, código o categoría" value="${esc(ui.inv.q)}"></label>
        <label class="row" style="align-self:flex-end;min-height:44px"><input type="checkbox" data-in="invBajo" ${ui.inv.bajo ? 'checked' : ''}> Solo stock bajo</label></div>
        ${admin ? `<div class="row wrap mt"><button class="btn primary" data-act="nuevoProd">${ico('plus')} Producto</button><button class="btn" data-act="ajuste">${ico('box')} Entrada / Merma</button><button class="btn" data-act="bitacora">${ico('list')} Bitácora</button></div>` : ''}
        <div id="invList" class="list mt"></div></div>`;
    },
    montar() { pintarInventario(); },
  };
  function pintarInventario() {
    const c = document.getElementById('invList'); if (!c) return;
    const admin = S().Auth.esAdmin();
    let l = S().Productos.buscar(ui.inv.q);
    if (ui.inv.bajo) l = l.filter((p) => p.stock <= p.minimo);
    if (!S().Productos.todos().length) { c.innerHTML = `<div class="empty">Aún no hay productos.${admin ? ' Pulse “+ Producto”.' : ''}</div>`; return; }
    c.innerHTML = l.length ? l.map((p) => `<div class="item">
      <div class="grow"><div class="name">${esc(p.nombre)} ${p.stock <= p.minimo ? '<span class="chip red">Stock bajo</span>' : ''}</div>
      <div class="meta">${esc(p.codigo)} · ${esc(p.categoria)}${admin ? ` · costo ${$(p.costo)} · utilidad ${$(p.precio - p.costo)}` : ''}</div></div>
      <div class="right"><div class="mono"><b>${$(p.precio)}</b></div><div class="small ${p.stock <= p.minimo ? 'low' : 'muted'}">Stock ${p.stock} <span class="muted">(mín. ${p.minimo})</span></div></div>
      ${admin ? `<div class="row gap-s"><button class="iconbtn" data-act="editProd" data-c="${esc(p.codigo)}" aria-label="Editar ${esc(p.nombre)}">${ico('edit')}</button><button class="iconbtn" data-act="delProd" data-c="${esc(p.codigo)}" aria-label="Eliminar ${esc(p.nombre)}">${ico('trash')}</button></div>` : ''}</div>`).join('') : '<div class="empty">Sin resultados.</div>';
  }
  A.entradas.invQ = (el) => { ui.inv.q = el.value; pintarInventario(); };
  A.entradas.invBajo = (el) => { ui.inv.bajo = el.checked; pintarInventario(); };

  async function formProducto(p) {
    const nuevo = !p;
    const campos = [
      ...(nuevo ? [{ name: 'codigo', label: 'Código / SKU', full: true }] : []),
      { name: 'nombre', label: 'Nombre', value: p ? p.nombre : '', full: true },
      { name: 'categoria', label: 'Categoría', value: p ? p.categoria : '', placeholder: 'General' },
      { name: 'costo', label: 'Precio de costo ($)', value: p ? D.decimal2(p.costo) : '', inputmode: 'decimal' },
      { name: 'precio', label: 'Precio de venta ($)', value: p ? D.decimal2(p.precio) : '', inputmode: 'decimal' },
      ...(nuevo ? [{ name: 'stock', label: 'Stock inicial', value: '0', inputmode: 'numeric' }] : []),
      { name: 'minimo', label: 'Stock mínimo', value: p ? String(p.minimo) : '5', inputmode: 'numeric', hint: 'Se alerta al llegar o bajar de este número.' },
    ];
    return U.formulario({
      titulo: nuevo ? 'Nuevo producto' : `Editar · ${p.codigo}`, campos,
      alEnviar: async (v) => {
        const d = { codigo: v.codigo, nombre: v.nombre, categoria: v.categoria, costo: monto(v.costo, 'El costo'), precio: monto(v.precio, 'El precio'), stock: nuevo ? entero(v.stock, 'El stock') : p.stock, minimo: entero(v.minimo, 'El stock mínimo') };
        if (nuevo) await S().Productos.crear(d); else await S().Productos.actualizar(p.codigo, d);
      },
    });
  }
  acc.nuevoProd = async () => { if (await formProducto(null)) { U.toast('Producto creado.', 'ok'); render(); } };
  acc.editProd = async (el) => { if (await formProducto(S().Productos.porCodigo(el.dataset.c))) { U.toast('Producto actualizado.', 'ok'); render(); } };
  acc.delProd = async (el) => {
    const p = S().Productos.porCodigo(el.dataset.c);
    if (await U.confirmar(`¿Eliminar <b>${esc(p.nombre)}</b>? Las ventas pasadas conservan su información.`, { ok: 'Eliminar', peligro: true })) {
      await S().Productos.eliminar(p.codigo); U.toast('Producto eliminado.', 'ok'); render();
    }
  };
  acc.ajuste = async () => {
    const prods = S().Productos.todos();
    if (!prods.length) throw new PosError('Primero registre productos.');
    const r = await U.formulario({
      titulo: 'Entrada de mercancía / Merma',
      campos: [
        { name: 'codigo', label: 'Producto', type: 'select', full: true, value: prods[0].codigo, options: prods.map((p) => ({ v: p.codigo, t: `${p.nombre} (${p.codigo}) · stock ${p.stock}` })) },
        { name: 'tipo', label: 'Tipo', type: 'select', value: 'ENTRADA', options: [{ v: 'ENTRADA', t: 'Entrada (compra a proveedor)' }, { v: 'MERMA', t: 'Salida por merma' }] },
        { name: 'cantidad', label: 'Cantidad', inputmode: 'numeric', value: '1' },
        { name: 'motivo', label: 'Motivo', full: true, placeholder: 'Compra a proveedor, dañado, robado, caducado…' },
        { name: 'costo', label: 'Costo unitario de compra ($, opcional)', inputmode: 'decimal', hint: 'Solo para entradas.' },
        { name: 'upd', label: 'Actualizar el costo del producto con este valor', type: 'checkbox' },
      ],
      alEnviar: (v) => S().Inventario.registrarAjuste({ codigo: v.codigo, tipo: v.tipo, cantidad: entero(v.cantidad, 'La cantidad'), motivo: v.motivo, costo: monto(v.costo, 'El costo'), actualizarCosto: v.upd }),
    });
    if (r) { U.toast('Ajuste registrado.', 'ok'); render(); }
  };
  acc.bitacora = async () => {
    const l = S().Inventario.ajustes();
    await U.abrirModal({
      titulo: 'Bitácora de ajustes', ancho: 'wide', sinFoco: true,
      cuerpo: l.length ? `<div class="list">${l.map((a) => `<div class="item"><div class="grow"><div class="name">${esc(a.nombre)} <span class="chip ${a.tipo === 'ENTRADA' ? 'green' : 'red'}">${a.tipo === 'ENTRADA' ? '+' : '−'}${a.cantidad} ${a.tipo === 'ENTRADA' ? 'Entrada' : 'Merma'}</span></div><div class="meta">${esc(a.fecha)} ${esc(a.hora.slice(0, 5))} · ${esc(a.usuario)} · ${esc(a.motivo)}</div></div><div class="small muted right">Stock → ${a.stockResultante}</div></div>`).join('')}</div>` : '<div class="empty">Sin ajustes registrados.</div>',
      acciones: [{ texto: 'Cerrar', valor: null }],
    });
  };

  // ================================================================= CLIENTES
  A.vistas.clientes = {
    html() {
      return `<div class="card"><div class="row wrap"><label class="f grow" style="min-width:180px">Buscar<input data-in="cliQ" placeholder="Nombre o teléfono" value="${esc(ui.cli.q)}"></label>
        <label class="row" style="align-self:flex-end;min-height:44px"><input type="checkbox" data-in="cliDeuda" ${ui.cli.deuda ? 'checked' : ''}> Con saldo pendiente</label></div>
        <div class="row wrap mt"><button class="btn primary" data-act="nuevoCliente">${ico('plus')} Cliente</button></div>
        <div id="cliList" class="list mt"></div></div>`;
    },
    montar() { pintarClientes(); },
  };
  function pintarClientes() {
    const c = document.getElementById('cliList'); if (!c) return;
    const hoy = hoyTxt();
    let l = S().Clientes.buscar(ui.cli.q);
    if (ui.cli.deuda) l = l.filter((x) => x.saldo > 0);
    const deudaTotal = S().Clientes.conDeuda().reduce((s, x) => s + x.saldo, 0);
    c.innerHTML = (deudaTotal ? `<div class="small muted" style="padding-bottom:8px">Por cobrar en total: <b>${$(deudaTotal)}</b></div>` : '') + (l.length ? l.map((x) => `<div class="item click" data-act="detalleCliente" data-id="${x.id}" tabindex="0">
      <div class="grow"><div class="name">${esc(x.nombre)} ${D.cumpleHoy(x.nacimiento, hoy) ? '<span class="chip green">🎂 Hoy</span>' : D.cumpleEnMes(x.nacimiento, hoy) ? '<span class="chip amber">Cumple este mes</span>' : ''}</div>
      <div class="meta">${esc(x.telefono || 'Sin teléfono')}${x.nacimiento ? ' · ' + esc(x.nacimiento) : ''}</div></div>
      ${x.saldo > 0 ? `<span class="chip red">Debe ${$(x.saldo)}</span>` : '<span class="chip green">Al corriente</span>'}</div>`).join('') : '<div class="empty">No hay clientes que mostrar.</div>');
  }
  A.entradas.cliQ = (el) => { ui.cli.q = el.value; pintarClientes(); };
  A.entradas.cliDeuda = (el) => { ui.cli.deuda = el.checked; pintarClientes(); };
  acc.nuevoCliente = async () => { if (await formCliente(null)) { U.toast('Cliente registrado.', 'ok'); render(); } };

  async function modalDetalleCliente(id) {
    const c = S().Clientes.porId(id);
    const hoy = hoyTxt();
    const f = S().Clientes.frecuencia(id);
    const hist = S().Clientes.historial(id).slice(0, 30);
    const prods = S().Clientes.productosComprados(id).slice(0, 8);
    const admin = S().Auth.esAdmin();
    const acciones = [{ texto: 'Cerrar', valor: null }];
    if (admin) acciones.push({ texto: 'Eliminar', clase: 'danger', valor: 'eliminar' }, { texto: 'Editar', valor: 'editar' });
    if (c.saldo > 0) acciones.push({ texto: 'Registrar abono', clase: 'primary', valor: 'abonar' });
    return U.abrirModal({
      titulo: c.nombre, ancho: 'wide', sinFoco: true, acciones,
      cuerpo: `${D.cumpleHoy(c.nacimiento, hoy) ? `<div class="alert green">${ico('cake')}<div><b>¡Hoy cumple años!</b> Ofrezca ${D.porcentajeTexto(S().Config.get().descCumpleBp)} de descuento en caja.</div></div>` : D.cumpleEnMes(c.nacimiento, hoy) ? `<div class="alert amber">${ico('cake')}<div>Cumple años este mes (${esc(c.nacimiento.slice(0, 5))}).</div></div>` : ''}
        <div class="grid3"><div class="stat ${c.saldo > 0 ? 'neg' : 'pos'}"><div class="k">Saldo pendiente</div><div class="v mono">${$(c.saldo)}</div></div>
          <div class="stat"><div class="k">Compras</div><div class="v">${f.compras}</div></div>
          <div class="stat"><div class="k">Total comprado</div><div class="v mono">${$(f.totalGastado)}</div></div>
          <div class="stat"><div class="k">Frecuencia</div><div class="v" style="font-size:1rem">${f.compras < 2 ? (f.compras ? 'Primera compra' : '—') : `cada ${f.promedioDias} días (${f.porMes}/mes)`}</div></div></div>
        <p class="small muted mt">${esc(c.telefono || 'Sin teléfono')} · Nacimiento: ${esc(c.nacimiento || '—')}${f.ultimaCompra ? ' · Última compra: ' + esc(f.ultimaCompra) : ''}</p>
        <h3 class="mt">Productos más comprados</h3>${prods.length ? `<div class="list">${prods.map((p) => `<div class="item"><div class="grow">${esc(p.nombre)}</div><span class="chip">${p.unidades} u.</span><span class="mono small">${$(p.ingresos)}</span></div>`).join('')}</div>` : '<div class="empty">Sin compras.</div>'}
        <h3 class="mt">Historial de tickets</h3>${hist.length ? `<div class="list">${hist.map((v) => `<div class="item click" data-act="verTicket" data-f="${v.folio}" tabindex="0"><div class="grow"><div class="name">#${D.folioTexto(v.folio)} · ${$(D.totales(v).total)} ${v.estado === 'CANCELADA' ? '<span class="chip red">Cancelada</span>' : ''}</div><div class="meta">${esc(v.fecha)} · ${v.lineas.map((l) => esc(l.nombre) + ' ×' + l.cantidad).join(', ')}</div></div></div>`).join('')}</div>` : '<div class="empty">Sin tickets.</div>'}`,
    });
  }
  acc.detalleCliente = async (el) => {
    const id = Number(el.dataset.id);
    for (;;) {
      const r = await modalDetalleCliente(id);
      if (!r) break;
      const c = S().Clientes.porId(id);
      if (r === 'abonar') {
        const ok = await U.formulario({
          titulo: `Abono · ${c.nombre}`, ok: 'Registrar abono',
          cuerpoExtra: `<p class="muted small">Saldo pendiente: <b>${$(c.saldo)}</b>. Requiere caja abierta.</p>`,
          campos: [
            { name: 'monto', label: 'Monto del abono ($)', inputmode: 'decimal', value: D.decimal2(c.saldo) },
            { name: 'metodo', label: 'Método', type: 'select', value: 'EFECTIVO', options: [{ v: 'EFECTIVO', t: 'Efectivo' }, { v: 'TARJETA', t: 'Tarjeta' }, { v: 'TRANSFERENCIA', t: 'Transferencia' }] },
          ],
          alEnviar: async (v) => { await S().Clientes.abonar(id, monto(v.monto, 'El abono'), v.metodo); },
        });
        if (ok) U.toast('Abono registrado.', 'ok');
      } else if (r === 'editar') {
        if (await formCliente(c)) U.toast('Cliente actualizado.', 'ok');
      } else if (r === 'eliminar') {
        if (await U.confirmar(`¿Eliminar a <b>${esc(c.nombre)}</b>?`, { ok: 'Eliminar', peligro: true })) { await S().Clientes.eliminar(id); U.toast('Cliente eliminado.', 'ok'); break; }
      }
    }
    render();
  };

  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter') && e.target.classList && e.target.classList.contains('item') && e.target.classList.contains('click')) e.target.click();
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
