/* Capa de negocio de SistemaPOS: autenticación, permisos por rol, inventario,
   ventas, clientes, caja, nómina y usuarios. Cada operación valida TODO antes de
   modificar nada y guarda las colecciones afectadas en una sola transacción.
   Los errores esperados son PosError (mensaje listo para mostrar al usuario). */
(function (g) {
  'use strict';
  const POS = (g.POS = g.POS || {});
  const D = () => POS.Domain;
  const H = () => POS.Hash;

  class PosError extends Error {
    constructor(mensaje) { super(mensaje); this.name = 'PosError'; }
  }

  const MAX_MONTO = 99999999999; // $999,999,999.99
  const clonar = (x) => JSON.parse(JSON.stringify(x));

  function crearServicios(store) {
    let sesion = null; // {id, usuario, nombre, rol}

    // ------------------------------------------------------------ Utilidades
    const datos = () => store.datos;
    const ahora = () => ({ fecha: D().fechaHoy(), hora: D().horaAhora() });
    const lim = (t) => String(t ?? '').trim();

    function requerirSesion() {
      if (!sesion) throw new PosError('Inicie sesión para continuar.');
      return sesion;
    }
    function requerirAdmin() {
      requerirSesion();
      if (sesion.rol !== 'ADMIN') throw new PosError('Acción reservada para el Administrador.');
    }
    function validarMonto(monto, etiqueta = 'El monto', permitirCero = false) {
      if (!Number.isInteger(monto) || monto < 0 || (!permitirCero && monto === 0)) {
        throw new PosError(`${etiqueta} debe ser mayor a cero.`);
      }
      if (monto > MAX_MONTO) throw new PosError(`${etiqueta} es demasiado grande.`);
    }
    function validarCantidad(c) {
      if (!Number.isInteger(c) || c <= 0 || c > 1000000) throw new PosError('La cantidad debe ser un entero mayor a cero.');
    }
    const hayAdmin = () => datos().usuarios.some((u) => u.rol === 'ADMIN' && u.activo);

    // ---------------------------------------------------------------- Sesión
    const Auth = {
      get usuario() { return sesion; },
      esAdmin() { return !!sesion && sesion.rol === 'ADMIN'; },
      necesitaConfiguracionInicial() { return datos().usuarios.length === 0; },

      /** Primer arranque: crea el administrador. */
      async crearAdminInicial(usuario, nombreCompleto, password) {
        if (datos().usuarios.length > 0) throw new PosError('Ya existen usuarios configurados.');
        const u = Usuarios._construir(usuario, nombreCompleto, 'ADMIN', password);
        datos().usuarios.push(u);
        await store.guardar('usuarios', 'contadores');
        return Auth.iniciarSesion(usuario, password);
      },

      iniciarSesion(usuario, password) {
        const u = datos().usuarios.find((x) => x.usuario.toLowerCase() === lim(usuario).toLowerCase());
        const ok = u && u.activo && H().igualesTiempoConstante(H().hashPassword(String(password ?? ''), u.sal), u.hash);
        if (!ok) throw new PosError('Usuario o contraseña incorrectos.');
        sesion = { id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol };
        return sesion;
      },
      cerrarSesion() { sesion = null; },
    };

    // ------------------------------------------------------------- Productos
    const Productos = {
      todos() { return datos().productos.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')); },
      porCodigo(codigo) {
        const c = lim(codigo).toLowerCase();
        return datos().productos.find((p) => p.codigo.toLowerCase() === c) || null;
      },
      /** Búsqueda por código exacto (primero) o nombre parcial sin acentos. */
      buscar(texto) {
        const q = D().normalizar(texto);
        if (!q) return Productos.todos();
        const exacto = datos().productos.filter((p) => D().normalizar(p.codigo) === q);
        if (exacto.length) return exacto;
        return Productos.todos().filter((p) => D().normalizar(p.nombre).includes(q) || D().normalizar(p.codigo).includes(q) || D().normalizar(p.categoria).includes(q));
      },
      stockBajo() { return Productos.todos().filter((p) => p.stock <= p.minimo); },
      categorias() { return [...new Set(datos().productos.map((p) => p.categoria))].sort((a, b) => a.localeCompare(b, 'es')); },

      _validar(d, esNuevo) {
        const codigo = lim(d.codigo), nombre = lim(d.nombre);
        if (!codigo) throw new PosError('El código no puede estar vacío.');
        if (!nombre) throw new PosError('El nombre no puede estar vacío.');
        validarMonto(d.costo, 'El costo', true);
        validarMonto(d.precio, 'El precio de venta', true);
        if (!Number.isInteger(d.stock) || d.stock < 0 || d.stock > 1000000000) throw new PosError('El stock debe ser un entero de 0 en adelante.');
        if (!Number.isInteger(d.minimo) || d.minimo < 0) throw new PosError('El stock mínimo debe ser un entero de 0 en adelante.');
        if (esNuevo && Productos.porCodigo(codigo)) throw new PosError(`Ya existe un producto con el código "${codigo}".`);
        return { codigo, nombre, categoria: lim(d.categoria) || 'General', costo: d.costo, precio: d.precio, stock: d.stock, minimo: d.minimo };
      },
      async crear(d) {
        requerirAdmin();
        const p = Productos._validar(d, true);
        datos().productos.push(p);
        await store.guardar('productos');
        return p;
      },
      async actualizar(codigoOriginal, d) {
        requerirAdmin();
        const p = Productos.porCodigo(codigoOriginal);
        if (!p) throw new PosError('El producto ya no existe.');
        const nuevo = Productos._validar({ ...d, codigo: p.codigo }, false); // el código no cambia
        Object.assign(p, nuevo);
        await store.guardar('productos');
        return p;
      },
      async eliminar(codigo) {
        requerirAdmin();
        const i = datos().productos.findIndex((p) => p.codigo === codigo);
        if (i < 0) throw new PosError('El producto ya no existe.');
        datos().productos.splice(i, 1); // el historial conserva nombre/precio/costo de cada venta
        await store.guardar('productos');
      },
    };

    // --------------------------------------------------- Ajustes de inventario
    const Inventario = {
      ajustes() { return datos().ajustes.slice().reverse(); },
      /** tipo: 'ENTRADA' | 'MERMA'. costo (centavos) opcional en entradas: actualiza el costo del producto. */
      async registrarAjuste({ codigo, tipo, cantidad, motivo, costo = 0, actualizarCosto = false }) {
        requerirAdmin();
        const p = Productos.porCodigo(codigo);
        if (!p) throw new PosError('Seleccione un producto válido.');
        if (tipo !== 'ENTRADA' && tipo !== 'MERMA') throw new PosError('Tipo de ajuste inválido.');
        validarCantidad(cantidad);
        if (!lim(motivo)) throw new PosError('Indique el motivo del ajuste (compra, dañado, robado, caducado…).');
        if (tipo === 'MERMA' && cantidad > p.stock) throw new PosError(`Solo hay ${p.stock} unidades de "${p.nombre}".`);
        if (tipo === 'ENTRADA' && p.stock + cantidad > 1000000000) throw new PosError('El stock resultante es demasiado grande.');
        if (costo) validarMonto(costo, 'El costo', true);
        p.stock += tipo === 'ENTRADA' ? cantidad : -cantidad;
        if (tipo === 'ENTRADA' && actualizarCosto && costo > 0) p.costo = costo;
        const { fecha, hora } = ahora();
        const aj = {
          id: store.siguienteId('ajuste'), fecha, hora, usuario: sesion.usuario,
          codigo: p.codigo, nombre: p.nombre, tipo, cantidad, motivo: lim(motivo), costo: tipo === 'ENTRADA' ? costo : 0,
          stockResultante: p.stock,
        };
        datos().ajustes.push(aj);
        await store.guardar('productos', 'ajustes', 'contadores');
        return aj;
      },
    };

    // --------------------------------------------------------------- Clientes
    const Clientes = {
      todos() { return datos().clientes.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')); },
      porId(id) { return datos().clientes.find((c) => c.id === id) || null; },
      buscar(texto) {
        const q = D().normalizar(texto);
        return Clientes.todos().filter((c) => !q || D().normalizar(c.nombre).includes(q) || lim(c.telefono).includes(q));
      },
      conDeuda() { return Clientes.todos().filter((c) => c.saldo > 0); },
      cumpleaneros(hoy = D().fechaHoy()) {
        return Clientes.todos().filter((c) => D().cumpleEnMes(c.nacimiento, hoy)).map((c) => ({ cliente: c, hoy: D().cumpleHoy(c.nacimiento, hoy) }));
      },
      _validar(d) {
        const nombre = lim(d.nombre), nac = lim(d.nacimiento);
        if (!nombre) throw new PosError('El nombre del cliente es obligatorio.');
        if (nac && !D().fechaValida(nac)) throw new PosError('La fecha de nacimiento debe tener formato DD/MM/AAAA válido.');
        return { nombre, telefono: lim(d.telefono), nacimiento: nac };
      },
      async crear(d) {
        requerirSesion();
        const v = Clientes._validar(d);
        const c = { id: store.siguienteId('cliente'), ...v, saldo: 0 };
        datos().clientes.push(c);
        await store.guardar('clientes', 'contadores');
        return c;
      },
      async actualizar(id, d) {
        requerirAdmin();
        const c = Clientes.porId(id);
        if (!c) throw new PosError('El cliente ya no existe.');
        Object.assign(c, Clientes._validar(d));
        await store.guardar('clientes');
        return c;
      },
      async eliminar(id) {
        requerirAdmin();
        const c = Clientes.porId(id);
        if (!c) throw new PosError('El cliente ya no existe.');
        if (c.saldo > 0) throw new PosError('No se puede eliminar un cliente con saldo pendiente.');
        datos().clientes.splice(datos().clientes.indexOf(c), 1);
        await store.guardar('clientes');
      },
      historial(id) {
        return datos().ventas.filter((v) => v.idCliente === id).sort((a, b) => b.folio - a.folio);
      },
      frecuencia(id) { return D().frecuenciaCliente(Clientes.historial(id)); },
      /** Productos comprados por el cliente: [{codigo,nombre,unidades,ingresos}] */
      productosComprados(id) {
        const m = new Map();
        for (const v of Clientes.historial(id)) {
          if (v.estado === 'CANCELADA') continue;
          for (const l of v.lineas) {
            const e = m.get(l.codigo) || { codigo: l.codigo, nombre: l.nombre, unidades: 0, ingresos: 0 };
            e.unidades += l.cantidad;
            e.ingresos += D().lineaSubtotal(l);
            m.set(l.codigo, e);
          }
        }
        return [...m.values()].sort((a, b) => b.unidades - a.unidades);
      },
      /** Abono a la deuda; requiere caja abierta (el dinero entra a la sesión). */
      async abonar(id, monto, metodo = 'EFECTIVO') {
        requerirSesion();
        const c = Clientes.porId(id);
        if (!c) throw new PosError('Seleccione un cliente.');
        validarMonto(monto, 'El abono');
        if (!['EFECTIVO', 'TARJETA', 'TRANSFERENCIA'].includes(metodo)) throw new PosError('Método de pago inválido para un abono.');
        const ap = Caja.aperturaActual();
        if (!ap) throw new PosError('Abra la caja antes de registrar abonos.');
        if (monto > c.saldo) throw new PosError(`El abono excede el saldo pendiente (${D().dinero(c.saldo)}).`);
        c.saldo -= monto;
        const mov = Caja._nuevoMov('ABONO', `Abono de ${c.nombre}`, monto, metodo, c.id, ap.id);
        datos().movimientos.push(mov);
        await store.guardar('clientes', 'movimientos', 'contadores');
        return { cliente: c, movimiento: mov };
      },
    };

    // ------------------------------------------------------------------- Caja
    const Caja = {
      _nuevoMov(tipo, concepto, monto, metodo, ref, sesionId) {
        const { fecha, hora } = ahora();
        return {
          id: store.siguienteId('movimiento'), fecha, hora, usuario: sesion.usuario,
          tipo, concepto: lim(concepto), monto, metodo, ref: ref || 0, sesion: sesionId,
        };
      },
      /** Apertura sin corte = caja abierta. */
      aperturaActual() {
        const cerradas = new Set(datos().cortes.map((c) => c.idApertura));
        const abiertas = datos().movimientos.filter((m) => m.tipo === 'APERTURA' && !cerradas.has(m.id));
        return abiertas.length ? abiertas[abiertas.length - 1] : null;
      },
      estaAbierta() { return !!Caja.aperturaActual(); },
      async abrir(fondo) {
        requerirSesion();
        if (Caja.aperturaActual()) throw new PosError('La caja ya está abierta.');
        validarMonto(fondo, 'El fondo inicial', true);
        const id = datos().movimientos.length ? null : null; // (id lo asigna _nuevoMov)
        const mov = Caja._nuevoMov('APERTURA', 'Fondo inicial', fondo, 'EFECTIVO', 0, 0);
        mov.sesion = mov.id;
        datos().movimientos.push(mov);
        await store.guardar('movimientos', 'contadores');
        return mov;
      },
      ventasSesion(idApertura) { return datos().ventas.filter((v) => v.sesion === idApertura); },
      movimientosSesion(idApertura) { return datos().movimientos.filter((m) => m.sesion === idApertura && m.tipo !== 'APERTURA'); },
      resumenActual() {
        const ap = Caja.aperturaActual();
        if (!ap) return null;
        const r = D().resumenSesion(ap, Caja.ventasSesion(ap.id), Caja.movimientosSesion(ap.id));
        r.apertura = ap;
        return r;
      },
      async _salida(tipo, concepto, monto) {
        requerirAdmin();
        const ap = Caja.aperturaActual();
        if (!ap) throw new PosError('Abra la caja antes de registrar movimientos.');
        if (!lim(concepto)) throw new PosError('El concepto es obligatorio.');
        validarMonto(monto);
        const r = Caja.resumenActual();
        if (monto > r.efectivoEsperado) throw new PosError(`Solo hay ${D().dinero(r.efectivoEsperado)} de efectivo en caja.`);
        const mov = Caja._nuevoMov(tipo, concepto, monto, 'EFECTIVO', 0, ap.id);
        datos().movimientos.push(mov);
        await store.guardar('movimientos', 'contadores');
        return mov;
      },
      registrarGasto(concepto, monto) { return Caja._salida('GASTO', concepto, monto); },
      registrarRetiro(concepto, monto) { return Caja._salida('RETIRO', concepto, monto); },

      /** Corte: guarda la instantánea y cierra la sesión. contado = efectivo físico (centavos). */
      async cortar(contado) {
        requerirAdmin();
        const ap = Caja.aperturaActual();
        if (!ap) throw new PosError('No hay una caja abierta.');
        validarMonto(contado, 'El efectivo contado', true);
        const r = Caja.resumenActual();
        const { fecha, hora } = ahora();
        const corte = {
          id: store.siguienteId('corte'), idApertura: ap.id, fechaApertura: ap.fecha, horaApertura: ap.hora,
          fecha, hora, usuario: sesion.usuario, abiertaPor: ap.usuario,
          fondoInicial: r.fondoInicial, transacciones: r.transacciones, totalVendido: r.totalVendido,
          ventasEfectivo: r.ventasEfectivo, ventasTarjeta: r.ventasTarjeta, ventasTransferencia: r.ventasTransferencia, ventasCredito: r.ventasCredito,
          abonosEfectivo: r.abonosEfectivo, abonosOtros: r.abonosOtros, gastos: r.gastos, retiros: r.retiros, nomina: r.nomina,
          esperado: r.efectivoEsperado, contado, diferencia: contado - r.efectivoEsperado,
        };
        datos().cortes.push(corte);
        await store.guardar('cortes', 'contadores');
        return corte;
      },
      cortes() { return datos().cortes.slice().reverse(); },
      movimientos(desde, hasta) {
        return datos().movimientos.filter((m) => !desde || D().enRango(m.fecha, desde, hasta)).slice().reverse();
      },
    };

    // ----------------------------------------------------------------- Ventas
    const Ventas = {
      nuevoBorrador() { return { lineas: [], desc: { ...D().SIN_DESC }, idCliente: 0, nombreCliente: '', pagos: [] }; },
      todas() { return datos().ventas.slice().sort((a, b) => b.folio - a.folio); },
      porFolio(folio) { return datos().ventas.find((v) => v.folio === folio) || null; },

      /** Agrega (o suma) un producto al borrador validando stock. */
      agregar(borrador, producto, cantidad = 1) {
        requerirSesion();
        validarCantidad(cantidad);
        const p = Productos.porCodigo(producto.codigo);
        if (!p) throw new PosError('El producto ya no existe.');
        const l = borrador.lineas.find((x) => x.codigo === p.codigo);
        const total = (l ? l.cantidad : 0) + cantidad;
        if (total > p.stock) throw new PosError(`Stock insuficiente de "${p.nombre}": disponible ${p.stock}.`);
        if (l) { l.cantidad = total; l.precio = p.precio; }
        else borrador.lineas.push({ codigo: p.codigo, nombre: p.nombre, cantidad, precio: p.precio, costo: p.costo, desc: { ...D().SIN_DESC } });
        return borrador;
      },
      fijarCantidad(borrador, codigo, cantidad) {
        validarCantidad(cantidad);
        const l = borrador.lineas.find((x) => x.codigo === codigo);
        if (!l) throw new PosError('El artículo no está en el carrito.');
        const p = Productos.porCodigo(codigo);
        if (!p) throw new PosError('El producto ya no existe.');
        if (cantidad > p.stock) throw new PosError(`Stock insuficiente de "${p.nombre}": disponible ${p.stock}.`);
        l.cantidad = cantidad;
      },
      quitar(borrador, codigo) { borrador.lineas = borrador.lineas.filter((l) => l.codigo !== codigo); },
      descuentoLinea(borrador, codigo, tipo, valor) {
        const l = borrador.lineas.find((x) => x.codigo === codigo);
        if (!l) throw new PosError('El artículo no está en el carrito.');
        const d = D().descuentoCrear(tipo, valor);
        if (!d) throw new PosError('Descuento inválido (el porcentaje va de 0 a 100).');
        if (d.tipo === 'MONTO' && d.valor > D().lineaBruto(l)) throw new PosError('El descuento no puede exceder el importe del artículo.');
        l.desc = d;
      },
      descuentoGeneral(borrador, tipo, valor) {
        const d = D().descuentoCrear(tipo, valor);
        if (!d) throw new PosError('Descuento inválido (el porcentaje va de 0 a 100).');
        const base = D().totales(borrador).subtotalLineas;
        if (d.tipo === 'MONTO' && d.valor > base) throw new PosError('El descuento no puede exceder el total de la venta.');
        borrador.desc = d;
      },
      asignarCliente(borrador, id) {
        if (!id) { borrador.idCliente = 0; borrador.nombreCliente = ''; return null; }
        const c = Clientes.porId(id);
        if (!c) throw new PosError('El cliente ya no existe.');
        borrador.idCliente = c.id; borrador.nombreCliente = c.nombre;
        return c;
      },
      /** Aplica la promoción de cumpleaños como descuento general (porcentaje configurado). */
      aplicarPromoCumple(borrador) {
        const bp = store.config.descCumpleBp;
        Ventas.descuentoGeneral(borrador, 'PORCENTAJE', bp);
        return bp;
      },

      /**
       * Confirma la venta.
       * pagos: [{metodo, monto}] (monto aplicado a la venta; en efectivo, SIN el cambio)
       * recibido: efectivo entregado por el cliente (>= parte en efectivo)
       */
      async confirmar(borrador, pagos, recibido = 0) {
        requerirSesion();
        const ap = Caja.aperturaActual();
        if (!ap) throw new PosError('Abra la caja antes de vender.');
        if (!borrador.lineas.length) throw new PosError('El carrito está vacío.');

        // 1) Validar stock actual contra el inventario (suma por código)
        for (const l of borrador.lineas) {
          validarCantidad(l.cantidad);
          const p = Productos.porCodigo(l.codigo);
          if (!p) throw new PosError(`El producto "${l.nombre}" ya no existe.`);
          if (l.cantidad > p.stock) throw new PosError(`Stock insuficiente de "${p.nombre}": disponible ${p.stock}.`);
        }
        const t = D().totales(borrador);
        if (t.total <= 0) throw new PosError('El total de la venta debe ser mayor a cero.');

        // 2) Validar pagos
        const pagosOk = [];
        for (const p of pagos) {
          if (!D().METODOS.includes(p.metodo)) throw new PosError('Método de pago inválido.');
          if (!Number.isInteger(p.monto) || p.monto < 0) throw new PosError('Monto de pago inválido.');
          if (p.monto > 0) pagosOk.push({ metodo: p.metodo, monto: p.monto });
        }
        const suma = pagosOk.reduce((s, p) => s + p.monto, 0);
        if (suma !== t.total) throw new PosError(`Los pagos (${D().dinero(suma)}) deben sumar exactamente el total (${D().dinero(t.total)}).`);
        const efectivo = pagosOk.filter((p) => p.metodo === 'EFECTIVO').reduce((s, p) => s + p.monto, 0);
        const credito = pagosOk.filter((p) => p.metodo === 'CREDITO').reduce((s, p) => s + p.monto, 0);
        let cambio = 0;
        if (efectivo > 0) {
          if (!Number.isInteger(recibido) || recibido < efectivo) throw new PosError(`El efectivo recibido no cubre ${D().dinero(efectivo)}.`);
          cambio = recibido - efectivo;
        } else recibido = 0;
        let cliente = null;
        if (borrador.idCliente) {
          cliente = Clientes.porId(borrador.idCliente);
          if (!cliente) throw new PosError('El cliente asignado ya no existe.');
        }
        if (credito > 0 && !cliente) throw new PosError('Para vender a crédito/fiado seleccione un cliente registrado.');

        // 3) Aplicar cambios (ya no puede fallar la validación)
        const { fecha, hora } = ahora();
        const folio = store.siguienteId('folio');
        for (const l of borrador.lineas) Productos.porCodigo(l.codigo).stock -= l.cantidad;
        if (credito > 0) cliente.saldo += credito;
        const venta = {
          folio, fecha, hora, usuario: sesion.usuario, sesion: ap.id,
          idCliente: cliente ? cliente.id : 0, nombreCliente: cliente ? cliente.nombre : '',
          lineas: clonar(borrador.lineas), desc: { ...borrador.desc }, pagos: pagosOk, recibido, cambio,
          estado: 'COMPLETADA', canceladaPor: '', fechaCancelacion: '', motivoCancelacion: '',
        };
        datos().ventas.push(venta);
        await store.guardar('productos', 'clientes', 'ventas', 'contadores');
        return venta;
      },

      ticket(venta) {
        const c = venta.idCliente ? Clientes.porId(venta.idCliente) : null;
        return D().ticketTexto(venta, store.config, { saldoCliente: c ? c.saldo : null });
      },

      /** Cancela una venta: devuelve el stock y revierte el fiado. Solo Administrador. */
      async cancelar(folio, motivo) {
        requerirAdmin();
        const v = Ventas.porFolio(folio);
        if (!v) throw new PosError('La venta no existe.');
        if (v.estado === 'CANCELADA') throw new PosError('La venta ya está cancelada.');
        if (!lim(motivo)) throw new PosError('Indique el motivo de la cancelación.');
        for (const l of v.lineas) {
          const p = Productos.porCodigo(l.codigo);
          if (p) p.stock += l.cantidad;
        }
        let avisoDeuda = '';
        const credito = D().pagadoCon(v, 'CREDITO');
        if (credito > 0 && v.idCliente) {
          const c = Clientes.porId(v.idCliente);
          if (c) {
            const rev = Math.min(credito, c.saldo);
            c.saldo -= rev;
            if (rev < credito) avisoDeuda = `El cliente ya había abonado parte de esta deuda; se revirtieron ${D().dinero(rev)} de ${D().dinero(credito)}.`;
          }
        }
        v.estado = 'CANCELADA';
        v.canceladaPor = sesion.usuario;
        v.fechaCancelacion = D().fechaHoy();
        v.motivoCancelacion = lim(motivo);
        await store.guardar('productos', 'clientes', 'ventas');
        return { venta: v, aviso: avisoDeuda };
      },
    };

    // ---------------------------------------------------------------- Reportes
    const Reportes = {
      rango(desde, hasta) {
        requerirAdmin();
        if (!D().fechaValida(desde) || !D().fechaValida(hasta)) throw new PosError('Fechas inválidas.');
        if (D().claveFecha(desde) > D().claveFecha(hasta)) throw new PosError('La fecha inicial no puede ser posterior a la final.');
        return D().reporteRango(datos().ventas, datos().movimientos, desde, hasta);
      },
      productos(desde, hasta) {
        requerirAdmin();
        if (!D().fechaValida(desde) || !D().fechaValida(hasta)) throw new PosError('Fechas inválidas.');
        return D().rankingProductos(datos().ventas, datos().productos, desde, hasta);
      },
    };

    // ------------------------------------------------------------------ Nómina
    const Nomina = {
      trabajadores() { requerirAdmin(); return datos().trabajadores.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')); },
      trabajador(id) { return datos().trabajadores.find((t) => t.id === id) || null; },
      async crearTrabajador(nombre, pagoDiario) {
        requerirAdmin();
        if (!lim(nombre)) throw new PosError('El nombre es obligatorio.');
        validarMonto(pagoDiario, 'El pago diario');
        const t = { id: store.siguienteId('trabajador'), nombre: lim(nombre), pagoDiario, activo: true };
        datos().trabajadores.push(t);
        await store.guardar('trabajadores', 'contadores');
        return t;
      },
      async actualizarTrabajador(id, { nombre, pagoDiario, activo }) {
        requerirAdmin();
        const t = Nomina.trabajador(id);
        if (!t) throw new PosError('El trabajador no existe.');
        if (!lim(nombre)) throw new PosError('El nombre es obligatorio.');
        validarMonto(pagoDiario, 'El pago diario');
        Object.assign(t, { nombre: lim(nombre), pagoDiario, activo: !!activo });
        await store.guardar('trabajadores');
        return t;
      },
      /** turnos en centésimas: 100 = 1 turno, 50 = medio turno. El monto queda congelado. */
      async registrarAsistencia(idTrabajador, fecha, turnos = 100) {
        requerirAdmin();
        const t = Nomina.trabajador(idTrabajador);
        if (!t) throw new PosError('Seleccione un trabajador.');
        if (!t.activo) throw new PosError('El trabajador está inactivo.');
        if (!D().fechaValida(fecha)) throw new PosError('Fecha inválida (DD/MM/AAAA).');
        if (!Number.isInteger(turnos) || turnos <= 0 || turnos > 1000) throw new PosError('Los turnos deben estar entre 0.01 y 10.');
        if (datos().asistencias.some((a) => a.idTrabajador === t.id && a.fecha === fecha)) {
          throw new PosError(`${t.nombre} ya tiene asistencia registrada el ${fecha}.`);
        }
        const monto = Math.floor((t.pagoDiario * turnos + 50) / 100);
        const a = {
          id: store.siguienteId('asistencia'), idTrabajador: t.id, trabajador: t.nombre, fecha, turnos, monto,
          pagado: false, idMovimiento: 0, registradoPor: sesion.usuario,
        };
        datos().asistencias.push(a);
        await store.guardar('asistencias', 'contadores');
        return a;
      },
      asistencias({ idTrabajador = 0, soloPendientes = false } = {}) {
        requerirAdmin();
        return datos().asistencias
          .filter((a) => (!idTrabajador || a.idTrabajador === idTrabajador) && (!soloPendientes || !a.pagado))
          .sort((a, b) => D().claveFecha(b.fecha) - D().claveFecha(a.fecha) || b.id - a.id);
      },
      pendientePorTrabajador() {
        requerirAdmin();
        const m = new Map();
        for (const a of datos().asistencias) if (!a.pagado) m.set(a.idTrabajador, (m.get(a.idTrabajador) || 0) + a.monto);
        return m;
      },
      async eliminarAsistencia(id) {
        requerirAdmin();
        const a = datos().asistencias.find((x) => x.id === id);
        if (!a) throw new PosError('El registro no existe.');
        if (a.pagado) throw new PosError('No se puede eliminar una asistencia ya pagada.');
        datos().asistencias.splice(datos().asistencias.indexOf(a), 1);
        await store.guardar('asistencias');
      },
      /** Paga las asistencias indicadas; con vincularCaja descuenta el efectivo de la caja abierta. */
      async pagar(idsAsistencia, vincularCaja) {
        requerirAdmin();
        const lista = idsAsistencia.map((id) => datos().asistencias.find((a) => a.id === id));
        if (!lista.length || lista.some((a) => !a)) throw new PosError('Seleccione asistencias válidas.');
        if (lista.some((a) => a.pagado)) throw new PosError('Alguna asistencia ya está pagada.');
        const total = lista.reduce((s, a) => s + a.monto, 0);
        let mov = null;
        if (vincularCaja) {
          const ap = Caja.aperturaActual();
          if (!ap) throw new PosError('Abra la caja para vincular el pago como egreso, o pague sin vincular.');
          const r = Caja.resumenActual();
          if (total > r.efectivoEsperado) throw new PosError(`Solo hay ${D().dinero(r.efectivoEsperado)} de efectivo en caja.`);
          const nombres = [...new Set(lista.map((a) => a.trabajador))].join(', ');
          const concepto = `Nómina: ${nombres}`;
          mov = Caja._nuevoMov('NOMINA', concepto, total, 'EFECTIVO', lista.length === 1 ? lista[0].idTrabajador : 0, ap.id);
          datos().movimientos.push(mov);
        }
        for (const a of lista) { a.pagado = true; a.idMovimiento = mov ? mov.id : 0; }
        await store.guardar('asistencias', 'movimientos', 'contadores');
        return { total, movimiento: mov };
      },
    };

    // ---------------------------------------------------------------- Usuarios
    const Usuarios = {
      _construir(usuario, nombreCompleto, rol, password) {
        const u = lim(usuario);
        if (!u) throw new PosError('El nombre de usuario es obligatorio.');
        if (/[\s,"]/.test(u)) throw new PosError('El usuario no puede contener espacios, comas ni comillas.');
        if (String(password ?? '').length < 4) throw new PosError('La contraseña debe tener al menos 4 caracteres.');
        if (rol !== 'ADMIN' && rol !== 'CAJERO') throw new PosError('Rol inválido.');
        if (datos().usuarios.some((x) => x.usuario.toLowerCase() === u.toLowerCase())) throw new PosError(`El usuario "${u}" ya existe.`);
        const sal = H().generarSal();
        return { id: store.siguienteId('usuario'), usuario: u, nombre: lim(nombreCompleto) || u, rol, sal, hash: H().hashPassword(password, sal), activo: true };
      },
      todos() { requerirAdmin(); return datos().usuarios.slice().sort((a, b) => a.usuario.localeCompare(b.usuario)); },
      async crear(usuario, nombreCompleto, rol, password) {
        requerirAdmin();
        const u = Usuarios._construir(usuario, nombreCompleto, rol, password);
        datos().usuarios.push(u);
        await store.guardar('usuarios', 'contadores');
        return u;
      },
      _ultimoAdmin(u) {
        return u.rol === 'ADMIN' && u.activo && datos().usuarios.filter((x) => x.rol === 'ADMIN' && x.activo).length === 1;
      },
      async actualizar(id, { nombre, rol, activo }) {
        requerirAdmin();
        const u = datos().usuarios.find((x) => x.id === id);
        if (!u) throw new PosError('El usuario no existe.');
        if (!lim(nombre)) throw new PosError('El nombre es obligatorio.');
        if (rol !== 'ADMIN' && rol !== 'CAJERO') throw new PosError('Rol inválido.');
        if ((rol !== 'ADMIN' || !activo) && Usuarios._ultimoAdmin(u)) throw new PosError('Debe existir al menos un administrador activo.');
        if (u.id === sesion.id && !activo) throw new PosError('No puede desactivar su propio usuario.');
        Object.assign(u, { nombre: lim(nombre), rol, activo: !!activo });
        if (u.id === sesion.id) { sesion.nombre = u.nombre; sesion.rol = u.rol; }
        await store.guardar('usuarios');
        return u;
      },
      async restablecerPassword(id, nueva) {
        requerirAdmin();
        const u = datos().usuarios.find((x) => x.id === id);
        if (!u) throw new PosError('El usuario no existe.');
        if (String(nueva ?? '').length < 4) throw new PosError('La contraseña debe tener al menos 4 caracteres.');
        u.sal = H().generarSal();
        u.hash = H().hashPassword(nueva, u.sal);
        await store.guardar('usuarios');
      },
      /** Cualquier usuario puede cambiar su propia contraseña. */
      async cambiarMiPassword(actual, nueva) {
        requerirSesion();
        const u = datos().usuarios.find((x) => x.id === sesion.id);
        if (!u || !H().igualesTiempoConstante(H().hashPassword(String(actual ?? ''), u.sal), u.hash)) throw new PosError('La contraseña actual es incorrecta.');
        if (String(nueva ?? '').length < 4) throw new PosError('La nueva contraseña debe tener al menos 4 caracteres.');
        u.sal = H().generarSal();
        u.hash = H().hashPassword(nueva, u.sal);
        await store.guardar('usuarios');
      },
    };

    // ------------------------------------------------------------ Configuración
    const Config = {
      get() { return { ...store.config }; },
      async guardar(c) {
        requerirAdmin();
        const nombre = lim(c.nombre);
        if (!nombre) throw new PosError('El nombre del negocio es obligatorio.');
        const bp = c.descCumpleBp;
        if (!Number.isInteger(bp) || bp < 0 || bp > 10000) throw new PosError('El descuento de cumpleaños debe estar entre 0% y 100%.');
        store.config = { nombre, direccion: lim(c.direccion), telefono: lim(c.telefono), leyenda: lim(c.leyenda), descCumpleBp: bp };
        await store.guardar('config');
      },
      exportar() { requerirAdmin(); return store.exportar(); },
      async importar(obj) { requerirAdmin(); await store.importar(obj); sesion = null; },
      async reiniciar() { requerirAdmin(); await store.reiniciar(); sesion = null; },
      resumenDatos() {
        requerirAdmin();
        const d = datos();
        return { productos: d.productos.length, clientes: d.clientes.length, ventas: d.ventas.length, usuarios: d.usuarios.length, motor: store.adaptador ? store.adaptador.nombre : '?' };
      },
    };

    return { Auth, Productos, Inventario, Clientes, Caja, Ventas, Reportes, Nomina, Usuarios, Config, hayAdmin };
  }

  POS.PosError = PosError;
  POS.crearServicios = crearServicios;
  if (typeof module !== 'undefined' && module.exports) module.exports = { crearServicios, PosError };
})(typeof globalThis !== 'undefined' ? globalThis : window);
