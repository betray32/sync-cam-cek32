const fs = require('node:fs');
const path = require('node:path');
const { t } = require('../shared/idiomas');
const crypto = require('node:crypto');
const { Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const N = require('../shared/nombres');
const { Almacen } = require('./almacen');
const mtp = require('./mtp');

const fsp = fs.promises;
const HWM = 4 * 1024 * 1024;

async function huella(ruta, senal) {
  const h = crypto.createHash('sha256');
  for await (const b of fs.createReadStream(ruta, { highWaterMark: HWM, signal: senal })) h.update(b);
  return h.digest('hex');
}

// Copia a un archivo parcial, comprueba y recién ahí le pone el nombre final.
// Nunca sobrescribe: si el nombre está ocupado por otro archivo, agrega _2, _3…
async function copiar(origen, destino, { tamano, fecha, verificar, senal, bytes }) {
  await fsp.mkdir(path.dirname(destino), { recursive: true });
  const { dir, name, ext } = path.parse(destino);
  let final = destino, propia;
  for (let n = 2; ; n++) {
    let s; try { s = await fsp.stat(final); } catch { break; }
    if (s.size === tamano) {
      propia ??= await huella(origen, senal);
      if (propia === await huella(final, senal)) { bytes?.(tamano); return { ruta: final, repetido: true }; }
    }
    final = path.join(dir, `${name}_${n}${ext}`);
  }
  const parcial = `${final}.${crypto.randomBytes(4).toString('hex')}.parcial`;
  const h = crypto.createHash('sha256');
  let escritos = 0;
  try {
    await pipeline(
      fs.createReadStream(origen, { highWaterMark: HWM }),
      new Transform({ highWaterMark: HWM, transform(b, _, ok) { if (verificar) h.update(b); escritos += b.length; bytes?.(b.length); ok(null, b); } }),
      fs.createWriteStream(parcial, { flags: 'wx', highWaterMark: HWM, flush: true }),
      { signal: senal },
    );
    if (escritos !== tamano) throw new Error(t('La copia quedó incompleta.'));
    if (verificar && h.digest('hex') !== await huella(parcial, senal)) throw new Error(t('La copia no coincide con el original.'));
    await fsp.utimes(parcial, new Date(fecha), new Date(fecha));
    senal?.throwIfAborted();
    await fsp.rename(parcial, final);
  } catch (e) {
    await fsp.rm(parcial, { force: true }).catch(() => {});
    throw e;
  }
  return { ruta: final, repetido: false };
}

function explicar(e) {
  if (e.code === 'ENOSPC') return t('No queda espacio en el destino.');
  if (e.code === 'EACCES' || e.code === 'EPERM') return t('No hay permiso para escribir en esa carpeta.');
  if (e.code === 'ENOENT') return t('El archivo ya no está en el dispositivo.');
  return e.message;
}

const dentroDe = (ruta, raiz) => { const r = path.relative(path.resolve(raiz).toLowerCase(), path.resolve(ruta).toLowerCase()); return !r || (!r.startsWith('..') && !path.isAbsolute(r)); };

async function importar({ fuente, archivos, ajustes, evento, dispositivo, almacen, leerDatos, avance, senal, protegidas = [] }) {
  // Las letras cambian: el destino guardado puede ser hoy una tarjeta de la cámara.
  const intocables = [...protegidas, ...(fuente.propia ? [] : (fuente.tarjetas || []).map((c) => c.raiz))];
  for (const d of [ajustes.raiz, ajustes.respaldo].filter(Boolean)) {
    if (intocables.some((r) => dentroDe(d, r))) throw new Error(t('{0} ahora es parte de la cámara. Elige otra carpeta para no escribir en ella.', d));
  }
  const inicio = Date.now();
  const lista = N.filtrarPares(archivos, ajustes.pares);
  const total = lista.reduce((s, a) => s + a.tamano, 0);
  const estado = { fase: 'preparando', hechos: 0, total: lista.length, bytes: 0, bytesTotal: total, actual: null };
  const avisar = (() => { let ult = 0; return (ya) => { const n = Date.now(); if (ya || n - ult > 100) { ult = n; avance?.({ ...estado, ms: n - inicio }); } }; })();
  avisar(true);

  // Lo que ya está copiado en ese destino no vuelve a ocupar espacio.
  const yaEsta = (a, raiz) => { const r = almacen?.copiados.get(Almacen.clave(a)); return !!r && path.isAbsolute(r) && dentroDe(r, raiz) && fs.existsSync(r); };
  for (const raiz of [ajustes.raiz, ajustes.respaldo].filter(Boolean)) {
    try { await fsp.mkdir(raiz, { recursive: true }); } catch (e) {
      // mkdir sobre la raíz de una unidad existente puede fallar con EPERM
      if (!fs.existsSync(raiz)) throw new Error(t('No se puede usar {0}. Revisa que el disco esté conectado.', raiz));
    }
    const d = await fsp.statfs(raiz);
    const libre = d.bavail * d.bsize;
    if (libre < total && libre < lista.reduce((s, a) => s + (raiz === ajustes.raiz && yaEsta(a, raiz) ? 0 : a.tamano), 0)) throw new Error(t('No hay espacio suficiente en {0}. Libera espacio o elige otro destino.', raiz));
  }

  const plantilla = ajustes.formato + ajustes.nombreArchivo;
  const exif = ajustes.fechaCarpeta === 'captura' || /\{model(o)?\}/.test(plantilla) || /\{(AAAA|YYYY|MM|DD|HH|mm|ss)\}/.test(ajustes.nombreArchivo);
  const subs = {
    video: N.subcarpeta(ajustes.subVideos, 'videos'), img: N.subcarpeta(ajustes.subImg, 'img'), raw: N.subcarpeta(ajustes.subRaw, 'img/raw'),
  };
  const res = { copiados: 0, repetidos: 0, errores: [], carpetas: new Set(), bytes: 0, cancelado: false, porTipo: { video: 0, img: 0, raw: 0 } };
  const tmp = path.join(ajustes.raiz, `.synccam-${process.pid}-${inicio}`);

  estado.fase = 'copiando';
  for (const a of lista) {
    if (senal?.aborted) break;
    estado.actual = a.id; estado.nombre = a.nombre;
    avisar(true);
    const antes = estado.bytes;
    let local = a.ruta;
    try {
      if (fuente.clase === 'mtp') local = await mtp.traer(fuente.raiz, a, tmp, senal);
      const datos = exif && leerDatos ? await leerDatos(local, a) : {};
      const tomada = datos.fecha || a.fecha;
      const ctx = { evento, dispositivo, modelo: datos.modelo };
      const partes = N.carpeta(ajustes.formato, { ...ctx, fecha: ajustes.fechaCarpeta === 'captura' ? tomada : inicio });
      const rel = path.join(...subs[a.tipo], N.archivo(ajustes.nombreArchivo, { ...ctx, fecha: tomada }, a.nombre));
      const base = path.join(ajustes.raiz, ...partes);
      const tamano = (await fsp.stat(local)).size;
      if (estado.carpeta !== base) { await fsp.mkdir(base, { recursive: true }); estado.carpeta = base; avisar(true); }
      const op = { tamano, fecha: a.fecha, verificar: ajustes.verificar, senal };
      const r = await copiar(local, path.join(base, rel), { ...op, bytes: (n) => { estado.bytes += n; avisar(); } });
      if (ajustes.respaldo) await copiar(r.ruta, path.join(ajustes.respaldo, ...partes, path.dirname(rel), path.basename(r.ruta)), op);
      almacen?.copiados.set(Almacen.clave(a), r.ruta);
      res.carpetas.add(base);
      if (r.repetido) res.repetidos++; else { res.copiados++; res.porTipo[a.tipo]++; res.bytes += tamano; }
    } catch (e) {
      if (senal?.aborted) break;
      res.errores.push({ nombre: a.nombre, motivo: explicar(e) });
      if (e.code === 'ENOSPC') break;
      if (fuente.clase !== 'mtp' && !fs.existsSync(a.raiz)) {
        res.errores.push({ nombre: t('Importación detenida'), motivo: t('El dispositivo se desconectó. Conéctalo otra vez para copiar lo que falta.') });
        break;
      }
    } finally {
      if (local !== a.ruta) await fsp.rm(path.dirname(local), { recursive: true, force: true }).catch(() => {});
    }
    estado.bytes = antes + a.tamano;
    estado.hechos++;
    avisar();
  }
  await fsp.rm(tmp, { recursive: true, force: true }).catch(() => {});
  res.cancelado = !!senal?.aborted;
  res.carpetas = [...res.carpetas];
  res.ms = Date.now() - inicio;
  res.fecha = inicio;
  return res;
}
module.exports = { importar, copiar, huella };
