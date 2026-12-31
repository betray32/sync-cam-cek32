// Retrato del equipo conectado: qué cámara es, con qué lente y cómo se ha usado.
const ARGS = ['-fast2', '-Model', '-LensModel', '-LensID', '-FNumber', '-ISO', '-FocalLength', '-ExposureTime', '-DateTimeOriginal'];
const MAX = 240;
const cache = new Map();

const numero = (v) => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 ? n : null; };
const segundos = (v) => { const [a, b] = String(v ?? '').split('/').map(Number); return numero(b ? a / b : a); };
const texto = (v) => (v == null || /^(unknown|n\/a|----)/i.test(String(v)) ? null : String(v));

// Una toma en RAW+JPG cuenta una vez; si hay muchas, se reparte la muestra.
function muestra(lista, max = MAX) {
  const tomas = new Map();
  for (const a of lista) if (a.tipo !== 'video' && (!tomas.has(a.par) || a.tipo === 'img')) tomas.set(a.par, a);
  const l = [...tomas.values()];
  return { total: l.length, elegidas: l.length <= max ? l : Array.from({ length: max }, (_, i) => l[Math.floor((i * l.length) / max)]) };
}

async function detallar(lista, tarjetas, leer) {
  const { total, elegidas } = muestra(lista);
  const tomas = (await Promise.all(elegidas.map(async (a) => {
    const clave = `${a.ruta}|${a.tamano}|${a.fecha}`;
    if (!cache.has(clave)) {
      try {
        const e = await leer(a.ruta, ARGS), d = e.DateTimeOriginal;
        cache.set(clave, {
          f: numero(e.FNumber), iso: numero(e.ISO), focal: numero(e.FocalLength), seg: segundos(e.ExposureTime), lente: texto(e.LensModel || e.LensID),
          hora: d?.year ? d.hour + d.minute / 60 : new Date(a.fecha).getHours() + new Date(a.fecha).getMinutes() / 60,
        });
      } catch { return null; }
    }
    return cache.get(clave);
  }))).filter(Boolean);
  if (cache.size > 5000) cache.clear();

  const ultima = lista.find((a) => a.tipo === 'raw') || lista.find((a) => a.tipo === 'img');
  const e = ultima ? await leer(ultima.ruta).catch(() => ({})) : {};
  const firmware = /v(?:er\.?)?\s*([\d.]+)/i.exec(String(e.Software || e.FirmwareVersion || ''))?.[1] || null;
  const lentes = new Map();
  for (const x of tomas) if (x.lente) lentes.set(x.lente, (lentes.get(x.lente) || 0) + 1);
  return {
    camara: { modelo: texto(e.Model), marca: texto(e.Make), firmware, disparos: numero(e.ShutterCount || e.ImageCount), bateria: /%/.test(String(e.BatteryLevel)) ? parseFloat(e.BatteryLevel) : null, fecha: ultima?.fecha || null },
    lentes: [...lentes].sort((a, b) => b[1] - a[1]).map(([nombre, n]) => ({ nombre, n })),
    tomas: tomas.map(({ lente, ...x }) => x), total,
    videos: lista.filter((a) => a.tipo === 'video').map((a) => { const d = new Date(a.fecha); return d.getHours() + d.getMinutes() / 60; }),
    tarjetas: tarjetas.map((c) => {
      const usa = (t) => lista.filter((a) => a.tarjeta === c.id && a.tipo === t).reduce((s, a) => s + a.tamano, 0);
      const p = { img: usa('img'), raw: usa('raw'), video: usa('video') };
      return { id: c.id, letra: c.letra || null, uso: c.uso, total: c.total || 0, libre: c.libre || 0, ...p, otros: c.total ? Math.max(0, c.total - c.libre - p.img - p.raw - p.video) : 0 };
    }),
  };
}
module.exports = { detallar, muestra };
