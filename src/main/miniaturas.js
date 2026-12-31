const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { nativeImage } = require('electron');

const fsp = fs.promises;
let et;
// Se carga recién al usarla: así la ventana aparece antes.
const exiftool = () => {
  if (!et) {
    const { ExifTool, exiftoolPath } = require('exiftool-vendored');
    et = new ExifTool({ maxProcs: 3, taskTimeoutMillis: 20000, exiftoolPath: async () => (await exiftoolPath()).replace(/app\.asar(?!\.unpacked)/, 'app.asar.unpacked') });
  }
  return et;
};

function cola(limite) {
  let activos = 0; const espera = [];
  const sigue = () => { while (activos < limite && espera.length) { activos++; espera.pop()(); } }; // lo último pedido es lo visible
  return (fn) => new Promise((ok, mal) => {
    espera.push(() => fn().then(ok, mal).finally(() => { activos--; sigue(); }));
    sigue();
  });
}
const turno = cola(4);

class Miniaturas {
  constructor(dir) {
    this.dir = dir; this.curso = new Map();
    fs.mkdirSync(dir, { recursive: true });
    this.limpiar();
  }
  async limpiar() {
    const corte = Date.now() - 30 * 864e5;
    for (const f of await fsp.readdir(this.dir).catch(() => [])) {
      const p = path.join(this.dir, f);
      try { const s = await fsp.stat(p); if (s.isFile() && s.mtimeMs < corte) await fsp.rm(p); } catch { /* en uso */ }
    }
  }
  ruta(a, sufijo) {
    return path.join(this.dir, crypto.createHash('sha1').update(`${a.ruta}|${a.tamano}|${a.fecha}`).digest('hex') + sufijo);
  }
  unaVez(destino, fn) {
    if (fs.existsSync(destino)) return Promise.resolve(destino);
    if (!this.curso.has(destino)) this.curso.set(destino, fn().finally(() => this.curso.delete(destino)));
    return this.curso.get(destino);
  }
  // JPEG que la cámara guarda dentro del RAW, con la orientación correcta.
  previa(a, local = a.ruta) {
    const destino = this.ruta(a, '-previa.jpg');
    return this.unaVez(destino, async () => {
      const tmp = destino.replace('.jpg', '.tmp.jpg');
      const orden = ['extractPreview', 'extractJpgFromRaw', 'extractThumbnail'];
      let ok = false;
      for (const m of orden) {
        await fsp.rm(tmp, { force: true });
        try { await exiftool()[m](local, tmp); ok = (await fsp.stat(tmp)).size > 0; } catch { ok = false; }
        if (ok) break;
      }
      if (!ok) throw new Error('sin vista previa');
      const t = await exiftool().read(local, { readArgs: ['-Orientation#'] }).catch(() => ({}));
      if (Number(t.Orientation) > 1) await exiftool().write(tmp, { 'Orientation#': Number(t.Orientation) }, { writeArgs: ['-overwrite_original'] }).catch(() => {});
      await fsp.rename(tmp, destino);
      return destino;
    });
  }
  miniatura(a) {
    const destino = this.ruta(a, '.jpg');
    return this.unaVez(destino, () => turno(async () => {
      let img;
      if (a.tipo === 'raw') {
        const p = await this.previa(a).catch(() => null);
        if (p) img = await nativeImage.createThumbnailFromPath(p, { width: 480, height: 480 }).catch(() => null);
      }
      if (!img || img.isEmpty()) img = await nativeImage.createThumbnailFromPath(a.ruta, { width: 480, height: 480 }).catch(() => null);
      if ((!img || img.isEmpty()) && a.tipo === 'img') { const c = nativeImage.createFromPath(a.ruta); if (!c.isEmpty()) img = c.resize({ width: 480 }); }
      if (!img || img.isEmpty()) throw new Error('sin miniatura');
      await fsp.writeFile(destino, img.toJPEG(82));
      return destino;
    }));
  }
  async datos(ruta, args) { return args ? exiftool().read(ruta, { readArgs: args }) : exiftool().read(ruta); }
  async fechaYModelo(ruta, a) {
    try {
      const t = await exiftool().read(ruta);
      const d = a.tipo === 'video' ? null : t.DateTimeOriginal; // los videos guardan UTC; se usa la fecha del archivo
      const fecha = d?.year ? new Date(d.year, d.month - 1, d.day, d.hour, d.minute, d.second).getTime() : null;
      return { fecha, modelo: t.Model || t.DeviceModelName || null };
    } catch { return {}; }
  }
  async cerrar() { await et?.end(); }
}
module.exports = { Miniaturas };
