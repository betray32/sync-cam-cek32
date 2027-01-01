// macOS: los volúmenes aparecen en /Volumes. diskutil da los detalles y
// system_profiler dice qué discos pertenecen al mismo equipo USB.
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');

const correr = (cmd, args) => new Promise((ok) => {
  execFile(cmd, args, { maxBuffer: 32e6, timeout: 60000 }, (e, salida) => ok({ bien: !e, salida: String(salida || '') }));
});

function leerPlist(xml) {
  const o = {};
  const texto = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  for (const m of xml.matchAll(/<key>([^<]*)<\/key>\s*(?:<string>([^<]*)<\/string>|<integer>(-?\d+)<\/integer>|<(true|false)\s*\/>)/g)) {
    if (!(m[1] in o)) o[m[1]] = m[2] != null ? texto(m[2]) : m[3] != null ? Number(m[3]) : m[4] === 'true';
  }
  return o;
}

// Discos (disk4, disk5…) de cada equipo USB: dos ranuras de una cámara comparten equipo.
function equiposUsb(datos) {
  const mapa = new Map();
  const mirar = (n, clave) => {
    if (Array.isArray(n)) return n.forEach((x) => mirar(x, clave));
    if (!n || typeof n !== 'object') return;
    const propia = n.serial_num || n.location_id ? `${n.serial_num || ''}-${n.location_id || ''}` : clave;
    if (n.bsd_name && clave) mapa.set(n.bsd_name.replace(/s\d+$/, ''), clave);
    for (const v of Object.values(n)) if (v && typeof v === 'object') mirar(v, propia);
  };
  mirar(datos, null);
  return mapa;
}

function unidad(info, usb, pareceCamara) {
  const raiz = info.MountPoint;
  if (!raiz || !info.TotalSize) return null;
  const imagen = info.BusProtocol === 'Disk Image' || info.VirtualOrPhysical === 'Virtual';
  if (raiz !== '/' && imagen && info.BusProtocol === 'Disk Image' && !pareceCamara(raiz)) return null; // instaladores .dmg
  const externa = raiz !== '/' && (info.Internal === false || !!info.RemovableMedia || !!info.Ejectable || info.BusProtocol === 'Secure Digital');
  const disco = info.ParentWholeDisk || info.DeviceIdentifier || '';
  return {
    letra: raiz, raiz, tipo: externa ? 2 : 3, nombre: info.VolumeName || path.posix.basename(raiz), serie: info.VolumeUUID || info.DiskUUID || '',
    pnp: externa ? usb.get(disco) || info.VolumeUUID || disco : disco, total: info.TotalSize,
    libre: info.APFSContainerFree || info.FreeSpace || 0, usb: externa,
    lector: externa && (info.BusProtocol === 'Secure Digital' || /card|reader|\bCRW\b|MRW-/i.test(info.MediaName || '')),
  };
}

async function leerUnidades() {
  const { pareceCamara } = require('./dispositivos');
  const nombres = await fs.promises.readdir('/Volumes').catch(() => []);
  const rutas = ['/'];
  for (const n of nombres) {
    const p = '/Volumes/' + n;
    try { if (!n.startsWith('.') && (await fs.promises.realpath(p)) !== '/') rutas.push(p); } catch { /* se fue */ }
  }
  const infos = await Promise.all(rutas.map(async (r) => leerPlist((await correr('/usr/sbin/diskutil', ['info', '-plist', r])).salida)));
  let usb = new Map();
  if (rutas.length > 1) {
    try { usb = equiposUsb(JSON.parse((await correr('/usr/sbin/system_profiler', ['-json', 'SPUSBDataType'])).salida)); } catch { /* sin datos USB */ }
  }
  // Sin punto de montaje, la carpeta ya existe pero el disco aún no termina de montarse.
  return { unidades: infos.map((i) => unidad(i, usb, pareceCamara)).filter(Boolean), pendientes: infos.some((i) => !i.MountPoint) };
}

function vigilar(recibir) {
  let antes = null, vista = null, intentos = 0, detenido = false, ocupado = false, espera, mirador;
  const revisar = async () => {
    if (ocupado || detenido) return;
    ocupado = true;
    try {
      const firma = (await fs.promises.readdir('/Volumes')).sort().join('|');
      if (firma !== vista) { vista = firma; intentos = 0; }
      if (firma !== antes) {
        const { unidades, pendientes } = await leerUnidades();
        if (detenido) return;
        // Un disco de red nunca da esos datos: se insiste unas pocas veces y se sigue.
        if (pendientes && ++intentos < 6) { clearTimeout(espera); espera = setTimeout(revisar, 1500); } else antes = firma;
        recibir({ unidades, mtp: [] });
      }
    } catch { /* se reintenta en la próxima vuelta */ } finally { ocupado = false; }
  };
  const pronto = () => { clearTimeout(espera); espera = setTimeout(revisar, 700); }; // el volumen tarda un poco en montarse
  try { mirador = fs.watch('/Volumes', pronto); mirador.on('error', () => {}); } catch { /* queda la revisión periódica */ }
  const reloj = setInterval(revisar, 5000);
  revisar();
  return () => { detenido = true; clearInterval(reloj); clearTimeout(espera); mirador?.close(); };
}

async function expulsar(rutas) {
  let bien = true;
  for (const r of rutas) if (fs.existsSync(r)) bien = (await correr('/usr/sbin/diskutil', ['eject', r])).bien && bien;
  return bien && !rutas.some((r) => fs.existsSync(r));
}

async function velocidad(archivo) {
  const f = await fs.promises.open(archivo, 'r');
  try {
    const b = Buffer.alloc(4 * 1024 * 1024), inicio = performance.now(); let bytes = 0;
    while (performance.now() - inicio < 2500) { const { bytesRead } = await f.read(b, 0, b.length); if (!bytesRead) break; bytes += bytesRead; }
    return { bytes, ms: performance.now() - inicio };
  } finally { await f.close(); }
}
module.exports = { vigilar, expulsar, velocidad, leerPlist, equiposUsb, unidad };
