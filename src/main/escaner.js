const fs = require('node:fs');
const path = require('node:path');
const { t } = require('../shared/idiomas');
const mtp = require('./mtp');

const conj = (s) => new Set(s.split(' '));
const RAW = conj('arw sr2 srf raw cr2 cr3 crw nef nrw raf orf rw2 rwl dng pef srw x3f 3fr fff iiq gpr erf mrw');
const IMG = conj('jpg jpeg heic heif hif png tif tiff webp gif bmp avif');
const VID = conj('mp4 mov mxf avi mts m2ts mkv m4v braw r3d crm insv 360 3gp wmv webm');
const IGNORAR = conj('$recycle.bin node_modules thmbnl found.000');
IGNORAR.add('system volume information');

function tipoDe(nombre) {
  const e = path.extname(nombre).slice(1).toLowerCase();
  return RAW.has(e) ? 'raw' : IMG.has(e) ? 'img' : VID.has(e) ? 'video' : null;
}
const esProxy = (ruta) => /[\\/]M4ROOT[\\/]SUB[\\/]/i.test(ruta) || /S03\.MP4$/i.test(ruta);

// Para qué se usa una tarjeta, según lo que tiene adentro.
function usoDe(archivos) {
  if (!archivos.length) return 'vacia';
  const v = archivos.filter((a) => a.tipo === 'video' && !a.proxy).length;
  const total = archivos.filter((a) => !a.proxy).length || 1;
  return v / total >= 0.9 ? 'videos' : v / total <= 0.1 ? 'fotos' : 'mixta';
}

async function escanear(fuente, { excluir = [], avance, senal } = {}) {
  const salida = [];
  const tarjetas = new Map((fuente.tarjetas || []).map((t) => [t.id, { ...t }]));
  const terminar = () => {
    salida.sort((a, b) => b.fecha - a.fecha);
    for (const t of tarjetas.values()) t.uso = usoDe(salida.filter((a) => a.tarjeta === t.id));
    return { archivos: salida, tarjetas: [...tarjetas.values()] };
  };
  let ultimo = 0;
  const agregar = (a) => {
    a.ext = path.extname(a.nombre).slice(1).toUpperCase();
    a.proxy = esProxy(a.ruta);
    salida.push(a);
    const t = Date.now();
    if (t - ultimo > 150) { ultimo = t; avance?.(salida.length); }
  };
  if (fuente.clase === 'mtp') {
    await mtp.listar(fuente.raiz, (d) => {
      const tipo = tipoDe(d.nombre);
      if (tipo && !d.padres.some((p) => /THMBNL/i.test(p))) {
        // Cada almacenamiento de primer nivel es una tarjeta (o la memoria) de la cámara.
        const id = d.padres[0] || 'raiz';
        if (!tarjetas.has(id)) tarjetas.set(id, { id, nombre: d.almacen || 'Memoria' });
        agregar({ ...d, tipo, tarjeta: id, par: `${path.parse(d.nombre).name}|${new Date(d.fecha).toDateString()}`.toLowerCase() });
      }
    });
    return terminar();
  }
  const fuera = new Set(excluir.filter(Boolean).map((p) => path.resolve(p).toLowerCase()));
  const cola = [];
  let legibles = 0, falla;
  for (const t of tarjetas.values()) {
    try { await fs.promises.readdir(t.raiz); legibles++; cola.push([t, t.raiz]); } catch (e) { falla = e; }
  }
  if (!legibles) throw falla || new Error(t('El dispositivo no tiene una tarjeta que se pueda leer.'));
  const obrero = async ([t, dir]) => {
    let entradas;
    try { entradas = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
    const medios = [];
    for (const e of entradas) {
      if (e.name.startsWith('.')) continue;
      const ruta = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!IGNORAR.has(e.name.toLowerCase()) && !fuera.has(path.resolve(ruta).toLowerCase())) cola.push([t, ruta]);
      } else if (e.isFile()) {
        const tipo = tipoDe(e.name);
        if (tipo) medios.push([ruta, e.name, tipo]);
      }
    }
    for (let i = 0; i < medios.length; i += 32) {
      await Promise.all(medios.slice(i, i + 32).map(async ([ruta, nombre, tipo]) => {
        try {
          const s = await fs.promises.stat(ruta);
          if (s.size) {
            const par = path.join(path.relative(t.raiz, dir), path.parse(nombre).name).toLowerCase(); // igual en ambas tarjetas
            agregar({ ruta, nombre, tipo, tamano: s.size, fecha: s.mtimeMs, tarjeta: t.id, raiz: t.raiz, par });
          }
        } catch { /* desapareció mientras se leía */ }
      }));
    }
  };
  while (cola.length && !senal?.aborted) await Promise.all(cola.splice(0, 8).map(obrero));
  return terminar();
}
module.exports = { escanear, tipoDe, usoDe };
