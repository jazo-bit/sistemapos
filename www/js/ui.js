/* Utilidades de interfaz: iconos, toasts, modales, formularios, impresión y guardado de archivos. */
(function (g) {
  'use strict';
  const POS = (g.POS = g.POS || {});
  const esc = (t) => POS.Domain.esc(t);

  // ------------------------------------------------------------------ Iconos
  const P = {
    cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2.5l2.2 11h10.6l2-8H6.4"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.4 2.7-5.5 6-5.5s6 2.1 6 5.5"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.8c1.8.8 3 2.4 3 5.2"/>',
    cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v.1M17.5 14.5v.1"/>',
    chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-8"/>',
    id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.7-1.6 1.9-2.3 3.2-2.3s2.5.7 3.2 2.3M14.5 10h4M14.5 13.5h3"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    edit: '<path d="m4 20 4.5-1 10-10-3.5-3.5-10 10zM14 6l3.5 3.5"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    print: '<path d="M7 9V3h10v6M7 17H4v-6h16v6h-3"/><rect x="7" y="14" width="10" height="7"/>',
    download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1"/>',
    out: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    cake: '<path d="M4 20h16v-6a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3zM12 11V7M12 4v.01M4 16c2 1.5 4 1.5 6 0s4-1.5 6 0 3 1 4 0"/>',
    warn: '<path d="M12 4 2.5 20h19zM12 10v4.5M12 17.5v.01"/>',
    shop: '<path d="M4 9h16l-1.4-5H5.4zM5 9v11h14V9M9 20v-6h6v6"/>',
  };
  function ico(n) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
  }

  // ------------------------------------------------------------------- Toasts
  function toast(msg, tipo = '', ms = 3500) {
    const root = document.getElementById('toasts');
    if (!root) return;
    const t = document.createElement('div');
    t.className = 'toast ' + tipo;
    t.textContent = msg;
    root.appendChild(t);
    while (root.children.length > 3) root.firstChild.remove();
    setTimeout(() => t.remove(), tipo === 'err' ? Math.max(ms, 5000) : ms);
  }

  // ------------------------------------------------------------------- Modales
  const pila = [];
  /**
   * abrirModal({titulo, cuerpo (HTML), acciones:[{texto, clase, valor, cerrar=true, onClick}], ancho, alMontar})
   * Devuelve una promesa que se resuelve con el `valor` de la acción pulsada (o null al cerrar).
   */
  function abrirModal(op) {
    return new Promise((resolve) => {
      const root = document.getElementById('modal-root');
      const ov = document.createElement('div');
      ov.className = 'overlay';
      ov.innerHTML = `<div class="dialog ${op.ancho === 'wide' ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(op.titulo)}">
        <header><h2>${esc(op.titulo)}</h2><button class="iconbtn" data-modal-x aria-label="Cerrar">${ico('x')}</button></header>
        <div class="body">${op.cuerpo || ''}</div>
        ${op.acciones && op.acciones.length ? `<footer>${op.acciones.map((a, i) => `<button class="btn ${a.clase || ''}" data-modal-act="${i}">${a.texto}</button>`).join('')}</footer>` : ''}
      </div>`;
      const previo = document.activeElement;
      const cerrar = (valor) => {
        const i = pila.indexOf(entrada);
        if (i >= 0) pila.splice(i, 1);
        ov.remove();
        if (previo && previo.focus) { try { previo.focus(); } catch (e) { /* ignorar */ } }
        resolve(valor);
      };
      const entrada = { cerrar };
      ov.addEventListener('mousedown', (e) => { if (e.target === ov) cerrar(null); });
      ov.addEventListener('click', async (e) => {
        if (e.target.closest('[data-modal-x]')) return cerrar(null);
        const b = e.target.closest('[data-modal-act]');
        if (!b) return;
        const a = op.acciones[+b.dataset.modalAct];
        if (a.onClick) {
          b.disabled = true;
          let r;
          try { r = await a.onClick(ov); } catch (err) { mostrarError(err); b.disabled = false; return; }
          b.disabled = false;
          if (r === false) return; // validación fallida: no cerrar
          if (a.cerrar === false) return;
          return cerrar(r !== undefined ? r : a.valor);
        }
        if (a.cerrar === false) return;
        cerrar(a.valor);
      });
      root.appendChild(ov);
      pila.push(entrada);
      const primero = ov.querySelector('[autofocus], input:not([type=hidden]):not([type=checkbox]), select, textarea');
      if (primero && !op.sinFoco) primero.focus(); // inmediato: un enfoque diferido podría robar el foco al usuario
      if (op.alMontar) op.alMontar(ov, cerrar);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && pila.length) pila[pila.length - 1].cerrar(null);
    if (e.key === 'Enter' && pila.length && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && !e.target.hasAttribute('data-no-enter')) {
      const ov = e.target.closest('.overlay');
      const primario = ov && ov.querySelector('footer .btn.primary, footer .btn.danger');
      if (primario) { e.preventDefault(); primario.click(); }
    }
  });

  function mostrarError(e) {
    if (e && e.name === 'PosError') toast(e.message, 'err');
    else { console.error(e); toast('Ocurrió un error inesperado. Intente de nuevo.', 'err'); }
  }

  /** Ejecuta una acción asíncrona mostrando los errores de negocio como toast. Devuelve true si salió bien. */
  async function ejecutar(fn) {
    try { await fn(); return true; } catch (e) { mostrarError(e); return false; }
  }

  async function confirmar(mensaje, { titulo = 'Confirmar', ok = 'Aceptar', peligro = false } = {}) {
    const r = await abrirModal({
      titulo, cuerpo: `<p style="margin:0">${mensaje}</p>`, sinFoco: true,
      acciones: [{ texto: 'Cancelar', valor: false }, { texto: ok, clase: peligro ? 'danger' : 'primary', valor: true }],
    });
    return r === true;
  }

  /**
   * Formulario modal. campos: [{name,label,type='text',value,placeholder,hint,options:[{v,t}],required,rows,full,inputmode,step,min,max,maxlength}]
   * validar(valores) puede lanzar PosError. Devuelve los valores (strings) o null.
   */
  function formulario({ titulo, campos, ok = 'Guardar', alEnviar, cuerpoExtra = '', peligro = false }) {
    const campoHtml = (c) => {
      const id = 'f_' + c.name;
      let ctl;
      if (c.type === 'select') {
        ctl = `<select id="${id}" name="${c.name}">${c.options.map((o) => `<option value="${esc(o.v)}" ${String(o.v) === String(c.value) ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select>`;
      } else if (c.type === 'textarea') {
        ctl = `<textarea id="${id}" name="${c.name}" rows="${c.rows || 3}" placeholder="${esc(c.placeholder || '')}">${esc(c.value || '')}</textarea>`;
      } else if (c.type === 'checkbox') {
        return `<label class="row" style="gap:10px"><input type="checkbox" id="${id}" name="${c.name}" ${c.value ? 'checked' : ''}><span>${esc(c.label)}</span></label>`;
      } else {
        ctl = `<input id="${id}" name="${c.name}" type="${c.type || 'text'}" value="${esc(c.value ?? '')}" placeholder="${esc(c.placeholder || '')}" ${c.inputmode ? `inputmode="${c.inputmode}"` : ''} ${c.step ? `step="${c.step}"` : ''} ${c.min != null ? `min="${c.min}"` : ''} ${c.max != null ? `max="${c.max}"` : ''} ${c.maxlength ? `maxlength="${c.maxlength}"` : ''} autocomplete="${c.autocomplete || 'off'}" ${c.type === 'password' ? 'autocapitalize="off"' : ''}>`;
      }
      return `<label class="f" for="${id}" ${c.full ? 'style="grid-column:1/-1"' : ''}>${esc(c.label)}${ctl}${c.hint ? `<span class="field-hint">${esc(c.hint)}</span>` : ''}</label>`;
    };
    const leer = (ov) => {
      const v = {};
      for (const c of campos) {
        const el = ov.querySelector(`[name="${c.name}"]`);
        v[c.name] = c.type === 'checkbox' ? el.checked : el.value;
      }
      return v;
    };
    return abrirModal({
      titulo,
      cuerpo: `${cuerpoExtra}<div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">${campos.map(campoHtml).join('')}</div>`,
      acciones: [
        { texto: 'Cancelar', valor: null },
        { texto: ok, clase: peligro ? 'danger' : 'primary', onClick: async (ov) => { const v = leer(ov); if (alEnviar) { const r = await alEnviar(v); if (r === false) return false; } return v; } },
      ],
    });
  }

  // --------------------------------------------------------- Archivos / impresión
  // Capacitor (APK): el WebView de Android no imprime ni descarga blobs; se usa Compartir del sistema.
  function plugins() {
    const c = g.Capacitor;
    if (c && c.isNativePlatform && c.isNativePlatform() && c.Plugins && c.Plugins.Filesystem && c.Plugins.Share) return c.Plugins;
    return null;
  }
  async function compartirNativo(nombre, contenido, P) {
    const bytes = new TextEncoder().encode(contenido);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    const r = await P.Filesystem.writeFile({ path: nombre, data: btoa(bin), directory: 'CACHE' });
    await P.Share.share({ title: nombre, url: r.uri, dialogTitle: 'Guardar, compartir o imprimir' });
  }

  function imprimirTexto(texto) {
    const P = plugins();
    if (P) { compartirNativo('ticket.txt', texto, P).catch(() => {}); return; }
    const a = document.getElementById('print-area');
    a.innerHTML = '<pre></pre>';
    a.firstChild.textContent = texto;
    window.print();
  }

  async function guardarArchivo(nombre, contenido, mime = 'text/plain') {
    const P = plugins();
    if (P) { try { await compartirNativo(nombre, contenido, P); } catch (e) { if (!/cancel/i.test(String(e && e.message))) throw e; } return; }
    const blob = new Blob([contenido], { type: mime + ';charset=utf-8' });
    try {
      const file = new File([blob], nombre, { type: mime });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
        await navigator.share({ files: [file], title: nombre });
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function leerArchivoTexto() {
    return new Promise((resolve) => {
      const i = document.createElement('input');
      i.type = 'file'; i.accept = '.json,application/json';
      i.onchange = () => {
        const f = i.files && i.files[0];
        if (!f) return resolve(null);
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => resolve(null);
        r.readAsText(f);
      };
      i.click();
    });
  }

  POS.UI = { ico, toast, abrirModal, confirmar, formulario, mostrarError, ejecutar, imprimirTexto, guardarArchivo, leerArchivoTexto, esc };
})(typeof globalThis !== 'undefined' ? globalThis : window);
