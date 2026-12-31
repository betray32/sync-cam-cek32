const { contextBridge, ipcRenderer } = require('electron');
const metodos = ['estado', 'ajustar', 'elegirCarpeta', 'agregarFuente', 'quitarFuente', 'escanear', 'datos', 'abrir', 'mostrar',
  'importar', 'cancelar', 'expulsar', 'abrirImportacion', 'ajustarDispositivo', 'cambiarIdioma', 'salir', 'detalles', 'velocidad', 'marcar', 'copiarTexto', 'copiarImagen', 'abrirTarjeta', 'abrirDestino', 'mostrarCopia'];
const eventos = ['estado', 'escaneo', 'progreso', 'fin', 'enfocar'];
const api = {};
for (const m of metodos) api[m] = (...a) => ipcRenderer.invoke(m, ...a);
api.en = (e, fn) => { if (eventos.includes(e)) ipcRenderer.on(e, (_, d) => fn(d)); };
contextBridge.exposeInMainWorld('synccam', api);
