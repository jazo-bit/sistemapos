// Ventana de escritorio (Windows) para SistemaPOS. Carga la app local; no usa internet.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

if (!app.requestSingleInstanceLock()) { app.quit(); }

let ventana = null;

function crearVentana() {
  ventana = new BrowserWindow({
    width: 1280, height: 800, minWidth: 380, minHeight: 600,
    backgroundColor: '#0f766e', autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'resources', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  Menu.setApplicationMenu(null);
  ventana.loadFile(path.join(__dirname, '..', 'www', 'index.html'));

  // La app nunca navega fuera de sí misma: los enlaces externos se abren en el navegador.
  ventana.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  ventana.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) e.preventDefault(); });
  ventana.on('closed', () => { ventana = null; });
}

app.on('second-instance', () => { if (ventana) { if (ventana.isMinimized()) ventana.restore(); ventana.focus(); } });
app.whenReady().then(crearVentana);
app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) crearVentana(); });
