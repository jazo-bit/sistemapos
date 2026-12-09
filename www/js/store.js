/* Persistencia local: IndexedDB (con respaldo en localStorage) y un adaptador en
   memoria para pruebas. Toda la información queda en el dispositivo y sobrevive
   al cierre de la app. El estado vive en memoria (Store.datos) y cada cambio se
   escribe de inmediato en una transacción atómica (varias colecciones a la vez). */
(function (g) {
  'use strict';
  const POS = (g.POS = g.POS || {});

  const COLECCIONES = ['productos', 'clientes', 'usuarios', 'ventas', 'movimientos', 'cortes', 'ajustes', 'trabajadores', 'asistencias'];
  const CONFIG_DEFECTO = () => ({ nombre: 'Mi Negocio', direccion: '', telefono: '', leyenda: 'Gracias por su compra', descCumpleBp: 1000 });
  const clonar = (x) => JSON.parse(JSON.stringify(x));
  const fallo = (m) => { const E = POS.PosError || Error; return new E(m); };

  // ---------------------------------------------------------------- Adaptadores
  function adaptadorMemoria() {
    const m = new Map();
    return {
      nombre: 'memoria',
      async leerTodo() { return new Map([...m].map(([k, v]) => [k, clonar(v)])); },
      escribir(entradas) { for (const [k, v] of entradas) m.set(k, clonar(v)); return Promise.resolve(); },
      async borrarTodo() { m.clear(); },
    };
  }

  function adaptadorLocalStorage() {
    const P = 'sistemapos:';
    return {
      nombre: 'localStorage',
      async leerTodo() {
        const out = new Map();
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(P)) { try { out.set(k.slice(P.length), JSON.parse(localStorage.getItem(k))); } catch (e) { /* dato corrupto: se ignora */ } }
        }
        return out;
      },
      escribir(entradas) {
        try { for (const [k, v] of entradas) localStorage.setItem(P + k, JSON.stringify(v)); return Promise.resolve(); }
        catch (e) { return Promise.reject(e); }
      },
      async borrarTodo() {
        Object.keys(localStorage).filter((k) => k.startsWith(P)).forEach((k) => localStorage.removeItem(k));
      },
    };
  }

  function adaptadorIDB() {
    return new Promise((resolve, reject) => {
      const rq = indexedDB.open('sistemapos', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
      rq.onerror = () => reject(rq.error);
      rq.onsuccess = () => {
        const db = rq.result;
        resolve({
          nombre: 'indexeddb',
          leerTodo() {
            return new Promise((res, rej) => {
              const out = new Map();
              const c = db.transaction('kv', 'readonly').objectStore('kv').openCursor();
              c.onsuccess = () => { const cur = c.result; if (cur) { out.set(cur.key, cur.value); cur.continue(); } else res(out); };
              c.onerror = () => rej(c.error);
            });
          },
          escribir(entradas) {
            return new Promise((res, rej) => {
              const tx = db.transaction('kv', 'readwrite');
              const st = tx.objectStore('kv');
              for (const [k, v] of entradas) st.put(v, k);
              tx.oncomplete = () => res();
              tx.onerror = () => rej(tx.error);
              tx.onabort = () => rej(tx.error || new Error('Transacción abortada'));
            });
          },
          borrarTodo() {
            return new Promise((res, rej) => {
              const tx = db.transaction('kv', 'readwrite');
              tx.objectStore('kv').clear();
              tx.oncomplete = () => res();
              tx.onerror = () => rej(tx.error);
            });
          },
        });
      };
    });
  }

  // ---------------------------------------------------------------------- Store
  const Store = {
    COLECCIONES,
    datos: {},
    config: CONFIG_DEFECTO(),
    contadores: {},
    adaptador: null,
    onError: null,

    async init(opciones = {}) {
      if (opciones.memoria) this.adaptador = adaptadorMemoria();
      else if (typeof indexedDB !== 'undefined') {
        try { this.adaptador = await adaptadorIDB(); } catch (e) { this.adaptador = null; }
      }
      if (!this.adaptador) this.adaptador = adaptadorLocalStorage();
      this._cargar(await this.adaptador.leerTodo());
      return this;
    },

    _cargar(mapa) {
      for (const c of COLECCIONES) {
        const v = mapa.get(c);
        this.datos[c] = Array.isArray(v) ? v : [];
      }
      this.config = Object.assign(CONFIG_DEFECTO(), mapa.get('config') || {});
      this.contadores = mapa.get('contadores') && typeof mapa.get('contadores') === 'object' ? mapa.get('contadores') : {};
    },

    _valor(nombre) {
      if (nombre === 'config') return this.config;
      if (nombre === 'contadores') return this.contadores;
      return this.datos[nombre];
    },

    /** Guarda varias colecciones en UNA transacción. Devuelve una promesa. */
    guardar(...nombres) {
      const entradas = nombres.map((n) => [n, this._valor(n)]);
      const p = this.adaptador.escribir(entradas);
      p.catch((e) => { if (this.onError) this.onError(e); });
      return p;
    },

    /** Siguiente id autoincremental; el llamador debe guardar 'contadores'. */
    siguienteId(clave) {
      this.contadores[clave] = (this.contadores[clave] || 0) + 1;
      return this.contadores[clave];
    },

    // ------------------------------------------------------------------ Respaldo
    exportar() {
      return {
        app: 'SistemaPOS', version: 1, exportado: new Date().toISOString(),
        datos: clonar(this.datos), config: clonar(this.config), contadores: clonar(this.contadores),
      };
    },

    /** Valida y reemplaza TODOS los datos. Lanza Error si el archivo no es válido. */
    async importar(obj) {
      if (!obj || obj.app !== 'SistemaPOS' || !obj.datos || typeof obj.datos !== 'object') {
        throw fallo('El archivo no es un respaldo válido de SistemaPOS.');
      }
      const mapa = new Map();
      for (const c of COLECCIONES) {
        const v = obj.datos[c];
        if (v !== undefined && (!Array.isArray(v) || v.some((x) => x === null || typeof x !== 'object'))) {
          throw fallo(`El respaldo está dañado (colección "${c}").`);
        }
        mapa.set(c, v || []);
      }
      if (!mapa.get('usuarios').some((u) => u.rol === 'ADMIN' && u.activo)) {
        throw fallo('El respaldo no contiene ningún administrador activo.');
      }
      mapa.set('config', obj.config || {});
      mapa.set('contadores', obj.contadores || {});
      const copia = new Map([...mapa].map(([k, v]) => [k, clonar(v)]));
      this._cargar(copia);
      await this.guardar(...COLECCIONES, 'config', 'contadores');
    },

    async reiniciar() {
      await this.adaptador.borrarTodo();
      this._cargar(new Map());
    },
  };

  POS.Store = Store;
  if (typeof module !== 'undefined' && module.exports) module.exports = Store;
})(typeof globalThis !== 'undefined' ? globalThis : window);
