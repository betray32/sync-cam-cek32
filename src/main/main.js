const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, dialog, shell, protocol, nativeImage, clipboard, powerSaveBlocker } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { Readable } = require('node:stream');
const { Almacen } = require('./almacen');
const { detallar } = require('./detalles');
const { Dispositivos, pareceCamara } = require('./dispositivos');
const { escanear, usoDe } = require('./escaner');
const { importar } = require('./importador');
const { Miniaturas } = require('./miniaturas');
const mtp = require('./mtp');
const I = require('../shared/idiomas');
const { t } = I;
const MAC = process.platform === 'darwin';

app.setAppUserModelId('com.cek32.synccam');
protocol.registerSchemesAsPrivileged([{ scheme: 'synccam', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
else iniciar();

function iniciar() {
  let ventana, bandeja, turnos = new Map(), saliendo = false, avisoBandeja = false, trabajo = null;
  let almacen, dispositivos, minis;
  const archivos = new Map(); // id -> archivo; la interfaz nunca maneja rutas propias
  const traidos = new Map(); // id -> ruta local de un archivo MTP
  const porFuente = new Map();
  const icono = (n) => path.join(__dirname, '../../build', n);
  const temporal = path.join(os.tmpdir(), 'synccam-mtp');
  const enviar = (c, d) => { if (ventana && !ventana.isDestroyed()) ventana.webContents.send(c, d); };

  const carpetaComoFuente = (ruta) => ({
    id: 'dir-' + crypto.createHash('sha1').update(ruta.toLowerCase()).digest('hex').slice(0, 12),
    clase: pareceCamara(ruta) ? 'camara' : 'carpeta', nombre: path.basename(ruta) || ruta, propia: true, tarjetas: [{ id: 'carpeta', raiz: ruta, nombre: path.basename(ruta) || ruta }], ausente: !fs.existsSync(ruta),
  });
  function fuentes() {
    const lista = [...dispositivos.fuentes.values(), ...almacen.ajustes.carpetas.map(carpetaComoFuente)];
    return lista.map((f) => {
      const p = almacen.ajustes.dispositivos[f.id] || {};
      return { ...f, original: f.nombre, nombre: p.alias || (f.clase === 'camara' && !f.propia && p.modelo) || t(f.nombre), modelo: p.modelo || null, auto: !!p.auto };
    });
  }
  const buscar = (id) => fuentes().find((f) => f.id === id);
  const estado = () => ({
    ajustes: almacen.ajustes, fuentes: fuentes(), unidades: dispositivos.unidades,
    imagenes: app.getPath('pictures'), sistema: MAC ? '/' : (process.env.SystemDrive || 'C:').toUpperCase(), so: process.platform,
    importaciones: almacen.importaciones, trabajando: trabajo?.fuente || null, version: app.getVersion(),
  });
  const refrescar = () => enviar('estado', estado());

  function mostrar(fuenteId) {
    if (!ventana || ventana.isDestroyed()) crearVentana();
    if (ventana.isMinimized()) ventana.restore();
    ventana.show(); ventana.focus();
    if (fuenteId) enviar('enfocar', fuenteId);
  }
  function avisar(title, body, alHacerClic) {
    if (!Notification.isSupported()) return;
    const n = new Notification({ title, body, icon: icono('icon.png') });
    n.on('click', alHacerClic || (() => mostrar()));
    n.show();
  }

  function crearVentana(oculta) {
    ventana = new BrowserWindow({
      width: 1360, height: 860, minWidth: 980, minHeight: 640, show: false, backgroundColor: '#1a1438', title: 'SyncCam', icon: MAC ? undefined : icono('icon.png'),
      ...(MAC ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 13 } } : { titleBarStyle: 'hidden', titleBarOverlay: { color: '#1a1438', symbolColor: '#c9bcf5', height: 40 } }),
      webPreferences: { preload: path.join(__dirname, '../preload.js'), sandbox: true, contextIsolation: true },
    });
    if (!MAC) ventana.removeMenu();
    ventana.loadFile(path.join(__dirname, '../renderer/index.html'));
    if (!oculta) ventana.once('ready-to-show', () => ventana.show());
    ventana.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    ventana.webContents.on('will-navigate', (e) => e.preventDefault());
    ventana.webContents.on('context-menu', (_, m) => { // los campos de texto usan el menú del sistema
      if (!m.isEditable) return;
      Menu.buildFromTemplate([{ role: 'cut', label: t('Cortar') }, { role: 'copy', label: t('Copiar') }, { role: 'paste', label: t('Pegar') }, { type: 'separator' }, { role: 'selectAll', label: t('Seleccionar todo') }]).popup({ window: ventana, x: m.x, y: m.y });
    });
    ventana.on('close', (e) => {
      if (saliendo || !almacen.ajustes.bandeja) return;
      e.preventDefault();
      // En Mac, ocultar una ventana a pantalla completa deja el espacio en negro: primero se sale.
      if (MAC && ventana.isFullScreen()) { ventana.once('leave-full-screen', () => ventana.hide()); ventana.setFullScreen(false); } else ventana.hide();
      if (!avisoBandeja) { avisoBandeja = true; avisar(t('SyncCam sigue atenta'), t('Está junto al reloj. Te avisará cuando conectes una cámara o un disco.')); }
    });
  }

  function recordar(id, cambios) {
    const d = almacen.ajustes.dispositivos;
    almacen.guardarAjustes({ dispositivos: { ...d, [id]: { ...d[id], ...cambios } } });
    refrescar();
  }

  const pintarBandeja = () => bandeja.setContextMenu(Menu.buildFromTemplate([{ label: t('Abrir SyncCam'), click: () => mostrar() }, { type: 'separator' }, { label: t('Salir'), click: () => app.quit() }]));

  function pintarMenu() {
    if (!MAC) return;
    const r = (role, label) => ({ role, label }), raya = { type: 'separator' };
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: 'SyncCam', submenu: [r('about', t('Acerca de SyncCam')), raya, r('hide', t('Ocultar SyncCam')), r('hideOthers', t('Ocultar los demás')), r('unhide', t('Mostrar todo')), raya, r('quit', t('Salir de SyncCam'))] },
      { label: t('Archivo'), submenu: [r('close', t('Cerrar ventana'))] },
      { label: t('Edición'), submenu: [r('undo', t('Deshacer')), r('redo', t('Rehacer')), raya, r('cut', t('Cortar')), r('copy', t('Copiar')), r('paste', t('Pegar')), r('selectAll', t('Seleccionar todo'))] },
      { label: t('Ventana'), role: 'window', submenu: [r('minimize', t('Minimizar')), r('zoom', t('Ampliar')), r('togglefullscreen', t('Pantalla completa')), raya, r('front', t('Traer todo al frente'))] },
    ]));
  }

  async function leerFuente(id, senal) {
    const f = buscar(id);
    if (!f || f.ausente) throw new Error(t('El dispositivo ya no está conectado.'));
    let { archivos: lista, tarjetas } = await escanear(f, { excluir: [almacen.ajustes.raiz, almacen.ajustes.respaldo], senal, avance: (n) => enviar('escaneo', { id, n }) });
    if (almacen.ajustes.omitirProxies) lista = lista.filter((a) => !a.proxy);
    for (const viejo of porFuente.get(id) || []) archivos.delete(viejo);
    await Promise.all(lista.map(async (a) => {
      a.id = crypto.createHash('sha1').update(id + a.ruta).digest('hex').slice(0, 16);
      a.fuente = id;
      a.importado = await almacen.importado(a);
      archivos.set(a.id, a);
    }));
    porFuente.set(id, lista.map((a) => a.id));
    const foto = f.clase === 'camara' && lista.find((a) => a.tipo !== 'video');
    if (foto) minis.fechaYModelo(foto.ruta, foto).then(({ modelo }) => { if (modelo) recordar(id, { modelo: String(modelo) }); });
    return { lista, tarjetas };
  }
  const publico = ({ id, nombre, tipo, ext, tamano, fecha, par, importado, tarjeta }) => ({ id, nombre, tipo, ext, tamano, fecha, par, importado, tarjeta });

  async function lanzar(id, ids, evento) {
    if (trabajo) throw new Error(t('Ya hay una importación en curso.'));
    const f = buscar(id);
    if (!f) throw new Error(t('El dispositivo ya no está conectado.'));
    if (dispositivos.soltando.has(id)) throw new Error(t('{0} se está soltando.', f.nombre));
    const ajustes = structuredClone(almacen.ajustes);
    if (!ajustes.raiz) throw new Error(t('Elige primero la unidad de destino.'));
    if (ajustes.respaldo && path.resolve(ajustes.respaldo).toLowerCase() === path.resolve(ajustes.raiz).toLowerCase()) throw new Error(t('La segunda copia debe ir a una carpeta distinta del destino.'));
    const lista = ids.map((i) => archivos.get(i)).filter((a) => a && a.fuente === id);
    const protegidas = [...dispositivos.fuentes.values()].filter((x) => x.clase === 'camara').flatMap((x) => x.letras.map((l) => (MAC ? l : l + '\\')));
    const vigilia = ajustes.despierto ? powerSaveBlocker.start('prevent-app-suspension') : null;
    const ctrl = new AbortController();
    let terminado;
    trabajo = { ctrl, fuente: id, fin: new Promise((ok) => { terminado = ok; }) };
    refrescar();
    try {
      const r = await importar({
        fuente: f, archivos: lista, ajustes, evento, dispositivo: f.nombre, almacen, senal: ctrl.signal, protegidas,
        leerDatos: (ruta, a) => minis.fechaYModelo(ruta, a),
        avance: (e) => { trabajo.carpeta = e.carpeta; enviar('progreso', { ...e, fuente: id }); ventana?.setProgressBar(e.bytesTotal ? e.bytes / e.bytesTotal : 0); },
      });
      if (r.carpetas.length) {
        almacen.importaciones.unshift({ id: crypto.randomUUID(), dispositivo: f.nombre, evento, ...r, errores: r.errores.length });
      }
      almacen.guardarHistorial();
      for (const a of lista) a.importado = await almacen.importado(a);
      const limpio = !r.cancelado && !r.errores.length;
      if (limpio && ajustes.abrirAlTerminar && r.carpetas[0]) abrirCarpetas(r.carpetas).catch(() => {});
      if (limpio && ajustes.expulsarAlTerminar && f.letras?.length) { r.expulsado = (await dispositivos.expulsar(f)).ok; r.lector = f.lector; }
      if (!ventana?.isFocused() && !r.cancelado) {
        avisar(r.errores.length ? t('La importación terminó con problemas') : t('Importación lista'), t('{0} archivos copiados desde {1}.', r.copiados, f.nombre), () => mostrar(id));
      }
      enviar('fin', { fuente: id, anterior: almacen.anterior(lista.filter((a) => a.importado)), ...r, importados: lista.filter((a) => a.importado).map((a) => a.id) });
      return r;
    } catch (e) {
      enviar('progreso', null); // sin esto el panel quedaría esperando para siempre
      throw e;
    } finally {
      if (vigilia !== null) powerSaveBlocker.stop(vigilia);
      trabajo = null;
      terminado();
      if (ventana && !ventana.isDestroyed()) ventana.setProgressBar(-1);
      refrescar();
      dispositivos.medirEspacio().then(refrescar);
    }
  }

  // Con varias carpetas (una por día) se muestran todas, no solo la primera.
  async function abrirCarpetas(l) {
    const c = (l || []).find((x) => fs.existsSync(x));
    if (c && l.length > 1) return shell.showItemInFolder(c);
    if (!c || await shell.openPath(c)) throw new Error(t('La carpeta ya no está en su lugar o su disco no está conectado.'));
  }

  async function importarSolo(id) {
    await new Promise((ok) => setTimeout(ok, 5000)); // da tiempo a que aparezcan todas las tarjetas
    while (trabajo) await new Promise((ok) => setTimeout(ok, 1000));
    const g = buscar(id);
    if (!g) return;
    try {
      const lista = (await leerFuente(id)).lista.filter((a) => !a.importado);
      if (!lista.length) return;
      avisar(t('{0}: dispositivo conectado', g.nombre), t('Importando {0} archivos nuevos.', lista.length), () => mostrar(id));
      enviar('enfocar', id);
      await lanzar(id, lista.map((a) => a.id), '');
    } catch (e) { avisar(t('No se pudo importar solo'), e.message, () => mostrar(id)); }
  }

  async function alConectar(f, primera) {
    const g = buscar(f.id);
    if (!g) return;
    if (g.auto && almacen.ajustes.raiz) {
      // Las tarjetas de una cámara pueden aparecer por separado: una sola importación a la vez por equipo.
      if (turnos.has(f.id)) { turnos.set(f.id, true); return; }
      do { turnos.set(f.id, false); await importarSolo(f.id); } while (turnos.get(f.id));
      turnos.delete(f.id);
      return;
    }
    if (almacen.ajustes.alConectar === 'mostrar') { if (primera) enviar('enfocar', f.id); else mostrar(f.id); }
    else if (almacen.ajustes.alConectar === 'avisar' && !primera) avisar(t('{0}: dispositivo conectado', g.nombre), t('Haz clic para ver los archivos.'), () => mostrar(f.id));
  }

  // Ruta local legible: en MTP trae el archivo a una carpeta temporal.
  async function local(a) {
    if (!a) throw new Error(t('Archivo desconocido.'));
    const f = buscar(a.fuente);
    if (f?.clase !== 'mtp') return a.ruta;
    if (!traidos.has(a.id)) {
      const p = mtp.traer(f.raiz, a, temporal);
      traidos.set(a.id, p);
      p.catch(() => traidos.delete(a.id));
    }
    return traidos.get(a.id);
  }

  const TIPOS = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska' };
  async function servir(ruta, pedido) {
    const { size } = await fs.promises.stat(ruta);
    const cab = { 'Content-Type': TIPOS[path.extname(ruta).slice(1).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
    const m = /^bytes=(\d+)-(\d*)$/.exec(pedido.headers.get('range') || '');
    let ini = 0, fin = size - 1, status = 200;
    if (m) {
      ini = Number(m[1]); fin = m[2] ? Math.min(Number(m[2]), fin) : fin; status = 206;
      if (ini > fin) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
      cab['Content-Range'] = `bytes ${ini}-${fin}/${size}`;
    }
    cab['Content-Length'] = String(fin - ini + 1);
    return new Response(Readable.toWeb(fs.createReadStream(ruta, { start: ini, end: fin })), { status, headers: cab });
  }

  function canales() {
    // Los errores viajan como dato para que la interfaz muestre el mensaje limpio.
    const h = (canal, fn) => ipcMain.handle(canal, async (_, ...a) => { try { return { ok: true, valor: await fn(...a) }; } catch (e) { return { ok: false, error: e.message }; } });
    h('estado', estado);
    h('ajustar', (c) => {
      almacen.guardarAjustes(c);
      if ('iniciarConWindows' in c && app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!c.iniciarConWindows, ...(!MAC && { args: ['--oculto'] }) });
      refrescar();
    });
    h('elegirCarpeta', async (titulo) => {
      const r = await dialog.showOpenDialog(ventana, { title: titulo, properties: ['openDirectory', 'createDirectory'] });
      return r.canceled ? null : r.filePaths[0];
    });
    h('agregarFuente', async () => {
      const r = await dialog.showOpenDialog(ventana, { title: t('Elige una carpeta o disco con fotos'), properties: ['openDirectory'] });
      if (r.canceled) return null;
      const ruta = r.filePaths[0];
      if (!almacen.ajustes.carpetas.some((c) => c.toLowerCase() === ruta.toLowerCase())) almacen.guardarAjustes({ carpetas: [...almacen.ajustes.carpetas, ruta] });
      refrescar();
      return carpetaComoFuente(ruta).id;
    });
    h('quitarFuente', (id) => { almacen.guardarAjustes({ carpetas: almacen.ajustes.carpetas.filter((c) => carpetaComoFuente(c).id !== id) }); refrescar(); });
    h('ajustarDispositivo', (id, c) => {
      recordar(id, { ...('alias' in c && { alias: String(c.alias).trim().slice(0, 60) }), ...('auto' in c && { auto: !!c.auto }) });
    });
    h('escanear', async (id) => { const r = await leerFuente(id); return { archivos: r.lista.map(publico), tarjetas: r.tarjetas, anterior: almacen.anterior(r.lista.filter((a) => a.importado)) }; });
    h('datos', async (id) => {
      const a = archivos.get(id);
      const m = await minis.datos(await local(a));
      const tx = (v) => (v == null ? null : String(v));
      return {
        camara: tx(m.Model || m.DeviceModelName), lente: tx(m.LensModel || m.LensID || m.Lens), apertura: tx(m.FNumber || m.Aperture),
        velocidad: tx(m.ExposureTime || m.ShutterSpeed), iso: tx(m.ISO), focal: tx(m.FocalLength),
        ancho: m.ImageWidth || null, alto: m.ImageHeight || null, duracion: tx(m.Duration), cuadros: tx(m.VideoFrameRate), codec: tx(m.CompressorName || m.VideoCodec || m.CompressorID),
      };
    });
    h('abrir', async (id) => { const e = await shell.openPath(await local(archivos.get(id))); if (e) throw new Error(t('No hay un programa instalado para abrir este archivo.')); });
    h('mostrar', async (id) => shell.showItemInFolder(await local(archivos.get(id))));
    h('detalles', async (id) => {
      const f = buscar(id);
      if (!f || f.ausente) throw new Error(t('El dispositivo ya no está conectado.'));
      if (f.clase === 'mtp') return null;
      if (!porFuente.has(id)) await leerFuente(id);
      await dispositivos.medirEspacio();
      const lista = porFuente.get(id).map((i) => archivos.get(i)).filter(Boolean);
      const tarjetas = f.tarjetas.map((c) => ({ ...c, uso: usoDe(lista.filter((a) => a.tarjeta === c.id)) }));
      return detallar(lista, tarjetas, (ruta, args) => minis.datos(ruta, args));
    });
    h('velocidad', async (id) => {
      if (trabajo) throw new Error(t('Espera a que termine la importación.'));
      const f = buscar(id);
      const lista = (porFuente.get(id) || []).map((i) => archivos.get(i)).filter(Boolean).sort((a, b) => b.tamano - a.tamano);
      if (!f || f.clase === 'mtp' || !lista.length) throw new Error(t('No hay un archivo para medir la velocidad.'));
      const r = await dispositivos.velocidad(lista[0].ruta);
      if (!r?.bytes) throw new Error(t('No se pudo medir la velocidad.'));
      return r.bytes / (r.ms / 1000);
    });
    h('marcar', async (ids, si) => {
      const lista = ids.map((i) => archivos.get(i)).filter(Boolean);
      almacen.marcar(lista, !!si);
      for (const a of lista) a.importado = !!si;
    });
    h('copiarTexto', async (ids, que) => {
      const l = ids.map((i) => archivos.get(i)).filter(Boolean);
      clipboard.writeText(l.map((a) => (que === 'ruta' ? a.ruta : a.nombre)).join('\n'));
    });
    h('copiarImagen', async (id) => {
      const a = archivos.get(id), ruta = await local(a);
      const img = nativeImage.createFromPath(a.tipo === 'raw' ? await minis.previa(a, ruta) : ruta);
      if (img.isEmpty()) throw new Error(t('Esta imagen no se puede copiar.'));
      clipboard.writeImage(img);
    });
    h('abrirTarjeta', async (id, letra) => {
      const f = buscar(id), c = f?.tarjetas.find((x) => x.id === letra) || f?.tarjetas[0];
      if (!c?.raiz || await shell.openPath(c.raiz)) throw new Error(t('El dispositivo ya no está conectado.'));
    });
    h('importar', (id, ids, evento) => lanzar(id, ids, String(evento || '').slice(0, 80)));
    h('salir', () => { setImmediate(() => app.quit()); });
    h('cambiarIdioma', (i) => { almacen.guardarAjustes({ idioma: i === 'es' ? 'es' : 'en' }); I.usar(i); pintarBandeja(); pintarMenu(); setImmediate(() => ventana.webContents.reload()); });
    h('cancelar', () => trabajo?.ctrl.abort());
    h('expulsar', (id, completo) => { if (trabajo?.fuente === id) throw new Error(t('Espera a que termine la importación.')); const f = buscar(id); if (!f) throw new Error(t('El dispositivo ya no está conectado.')); return dispositivos.expulsar(f, completo === true); });
    h('abrirImportacion', async (id) => {
      const i = almacen.importaciones.find((x) => x.id === id) || (id === 'ultima' && almacen.importaciones[0]);
      await abrirCarpetas(i?.carpetas);
    });
    h('abrirDestino', () => abrirCarpetas(trabajo ? [trabajo.carpeta].filter(Boolean) : almacen.importaciones[0]?.carpetas));
    h('mostrarCopia', (id) => {
      const r = almacen.copiados.get(Almacen.clave(archivos.get(id)));
      if (!r || !path.isAbsolute(r) || !fs.existsSync(r)) throw new Error(t('No encontré la copia. Puede que la hayas movido o que su disco no esté conectado.'));
      shell.showItemInFolder(r);
    });
  }

  app.on('second-instance', () => mostrar());
  app.on('activate', () => mostrar()); // clic en el Dock
  app.on('window-all-closed', () => { if (!almacen.ajustes.bandeja) app.quit(); });
  app.on('before-quit', (e) => {
    saliendo = true;
    if (!trabajo) return;
    e.preventDefault(); // espera a que se borre el archivo a medio copiar
    trabajo.fin.then(() => app.quit());
    trabajo.ctrl.abort();
  });
  app.on('will-quit', () => { dispositivos?.detener(); minis?.cerrar(); fs.rmSync(temporal, { recursive: true, force: true }); });

  app.whenReady().then(() => {
    const dir = app.getPath('userData');
    almacen = new Almacen(dir);
    I.usar(almacen.ajustes.idioma);
    minis = new Miniaturas(path.join(dir, 'miniaturas'));
    dispositivos = new Dispositivos();
    dispositivos.on('cambio', refrescar);
    dispositivos.on('conectado', alConectar);
    dispositivos.iniciar(); // en paralelo con la ventana, para ganar tiempo
    protocol.handle('synccam', async (pedido) => {
      const u = new URL(pedido.url);
      const a = archivos.get(u.pathname.slice(1));
      if (!a) return new Response(null, { status: 404 });
      try {
        if (u.host === 'mini') {
          if (buscar(a.fuente)?.clase === 'mtp') return new Response(null, { status: 404 });
          return await servir(await minis.miniatura(a), pedido);
        }
        const ruta = await local(a);
        return await servir(a.tipo === 'raw' ? await minis.previa(a, ruta) : ruta, pedido);
      } catch { return new Response(null, { status: 404 }); }
    });
    canales();
    pintarMenu();
    crearVentana(MAC ? app.getLoginItemSettings().wasOpenedAtLogin : process.argv.includes('--oculto'));
    bandeja = new Tray(MAC ? nativeImage.createFromBuffer(fs.readFileSync(icono('tray.png')), { scaleFactor: 2 }) : nativeImage.createFromPath(icono('tray.png')).resize({ width: 16, height: 16 }));
    bandeja.setToolTip('SyncCam');
    pintarBandeja();
    bandeja.on('click', () => mostrar());
  });
}
