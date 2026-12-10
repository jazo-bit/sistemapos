# SistemaPOS – Punto de Venta y Gestión Comercial

Aplicación para **Android** y **Windows** que funciona **sin internet**. Todos los datos se guardan en el propio dispositivo (IndexedDB) y no se pierden al cerrarla.

Módulos: Ventas (carrito, descuentos, pago mixto, cambio, ticket) · Inventario (alertas de stock bajo, entradas y mermas con bitácora) · Clientes (cumpleaños, historial, fiado y abonos) · Caja (apertura, gastos, retiros, corte con faltante/sobrante) · Reportes (utilidad real, más/menos vendidos, CSV) · Nómina diaria · Usuarios y roles · Respaldo.

---

## Cómo obtenerla

Hay tres caminos. El **A** no requiere compilar nada.

### A) Instalarla como app (PWA) — Android y Windows, sin compilar

0. Si descargó el proyecto desde GitHub, ejecute antes `node scripts/make-icons.js` (genera los iconos; requiere Node).
1. Publique la carpeta `www/` en cualquier hosting estático con **HTTPS** (Netlify Drop, GitHub Pages, Cloudflare Pages… basta arrastrar la carpeta).
2. **Android:** abra la dirección en Chrome → menú ⋮ → **Instalar aplicación**.
3. **Windows:** abra la dirección en Edge o Chrome → icono de instalar en la barra de direcciones → **Instalar**.

Queda con su icono, abre en ventana propia y trabaja sin conexión.

### B) APK de Android

**Sin instalar nada (recomendado):** suba esta carpeta a un repositorio de GitHub. La pestaña **Actions → “Compilar APK y EXE” → Run workflow** genera el archivo; descárguelo en *Artifacts* → `SistemaPOS-android-apk` → `app-debug.apk`. Cópielo al teléfono y ábralo (permita “instalar apps de origen desconocido” si se lo pide).

**En su computadora** (requiere Node 20+, JDK 21 y Android Studio con el SDK):

```bash
npm install
npx cap add android
npm run icons             # genera los iconos
npm run android:icons     # adapta los iconos a Android (opcional)
npx cap sync android
cd android && ./gradlew assembleDebug     # en Windows: gradlew.bat assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Para publicar en Google Play se necesita un APK/AAB **firmado** (Android Studio → *Build → Generate Signed Bundle / APK*).

### C) Windows (.exe)

- **Sin compilar:** doble clic en `Abrir-en-Windows.bat`. Abre la app en una ventana de Edge/Chrome (sin barra de direcciones).
- **Instalador y versión portable:** el mismo flujo de GitHub Actions entrega `SistemaPOS Setup *.exe` y `SistemaPOS-portable.exe` (artifact `SistemaPOS-windows`). En su PC: `npm install` y `npm run win` (resultado en `dist/`).

> Windows puede mostrar “SmartScreen” porque el instalador no está firmado con certificado de pago: *Más información → Ejecutar de todas formas*.

---

## Primer uso

1. Al abrir por primera vez cree la cuenta del **Administrador** y el nombre del negocio.
2. **Inventario → + Producto** para cargar su catálogo.
3. **Venta → Abrir caja** con el fondo inicial y comience a vender.
4. Al terminar el turno: **Caja → Hacer corte de caja** (cuente el efectivo y la app calcula la diferencia).

### Roles

| | Administrador | Cajero |
|---|---|---|
| Ventas, historial de tickets, abrir caja | ✔ | ✔ |
| Consultar precios y stock | ✔ (con costos y utilidad) | ✔ (sin costos) |
| Registrar clientes y abonos | ✔ | ✔ |
| Editar inventario, ajustes y mermas | ✔ | — |
| Cancelar ventas, gastos, retiros, corte de caja | ✔ | — |
| Reportes, nómina, usuarios, ajustes, respaldos | ✔ | — |

Todas las ventas, ajustes, gastos y abonos quedan vinculados al usuario que los hizo.

### Notas de operación

- **Dinero:** se maneja en centavos enteros (sin errores de redondeo).
- **Tickets:** se muestran al cobrar y se pueden **imprimir** o **descargar/compartir en .txt**; siempre se vuelven a consultar desde *Historial*. En Android, “Imprimir” abre el menú Compartir del sistema (desde ahí puede imprimir o guardar).
- **Crédito/fiado:** requiere elegir un cliente; el pago puede repartirse (p. ej. $300 en efectivo y $500 a crédito).
- **Cumpleaños:** al abrir la app y al elegir un cliente en caja se avisa; un botón aplica la promoción configurada (Ajustes, 10 % por defecto).
- **Nómina:** registre turnos (½, 1, 1½, 2) y pague; opcionalmente se descuenta como egreso del efectivo de la caja.

### Respaldo (importante)

Los datos viven **solo en el dispositivo**. Si desinstala la app o borra los datos del navegador/aplicación, se pierden. Use **Ajustes → Exportar respaldo** con regularidad y guarde el archivo fuera del dispositivo; **Restaurar respaldo** lo devuelve en otro equipo. Cada equipo tiene su propia base de datos (no se sincronizan entre sí).

---

## Desarrollo

```
www/                 la aplicación (HTML + CSS + JS, sin dependencias)
  js/domain.js       dinero, descuentos, totales, tickets, cortes, reportes
  js/services.js     reglas de negocio y permisos por rol
  js/store.js        almacenamiento (IndexedDB) y respaldos
  js/app.js, admin.js, ui.js   interfaz
electron/            ventana de escritorio (Windows)
capacitor.config.json  empaquetado Android
tests/core.test.js   pruebas del núcleo:  npm test
```

`npm test` ejecuta 17 pruebas de la lógica de negocio (ventas, stock, fiado, cortes, permisos, nómina, respaldo).

El código C++ del Paso 1 (modelos y persistencia en CSV) sigue disponible en `cpp-consola/` como versión de consola; esta app web es la que se empaqueta para Android y Windows.
