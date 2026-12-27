// Reglas de nombres y carpetas. Lo usan el proceso principal y la interfaz,
// así la vista previa y la copia real nunca difieren.
(function (global) {
  const FORMATOS = [
    { id: 'camara', nombre: 'Cámara y fecha', plantilla: 'Camara {AAAA}{MM}{DD}' },
    { id: 'camara-guion', nombre: 'Cámara y fecha, con guion bajo', plantilla: 'Camara_{AAAA}{MM}{DD}' },
    { id: 'camera', nombre: 'Cámara y fecha, en inglés', plantilla: 'Camera {AAAA}{MM}{DD}' },
    { id: 'evento', nombre: 'Fecha y evento', plantilla: '{AAAA}-{MM}-{DD} {evento}' },
    { id: 'modelo', nombre: 'Modelo y fecha', plantilla: '{modelo} {AAAA}-{MM}-{DD}' },
    { id: 'dispositivo', nombre: 'Dispositivo y fecha', plantilla: '{dispositivo} {AAAA}{MM}{DD}' },
    { id: 'anio', nombre: 'Carpeta por año', plantilla: '{AAAA}/{AAAA}-{MM}-{DD} {evento}' },
    { id: 'anio-mes', nombre: 'Carpetas por año y mes', plantilla: '{AAAA}/{MM}/{DD}' },
  ];
  const ARCHIVOS = [
    { id: 'original', nombre: 'Nombre original', plantilla: '{nombre}' },
    { id: 'fecha', nombre: 'Fecha y nombre original', plantilla: '{AAAA}{MM}{DD}_{HH}{mm}{ss}_{nombre}' },
    { id: 'evento', nombre: 'Evento y nombre original', plantilla: '{evento}_{nombre}' },
  ];
  const RESERVADOS = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;
  const dos = (n) => String(n).padStart(2, '0');

  function limpiar(segmento) {
    let s = String(segmento)
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[\s_-]+|[\s_.-]+$/g, '');
    if (RESERVADOS.test(s)) s = '_' + s;
    return s.slice(0, 120).trim();
  }

  function expandir(plantilla, ctx) {
    const f = new Date(ctx.fecha);
    const v = {
      AAAA: String(f.getFullYear()), MM: dos(f.getMonth() + 1), DD: dos(f.getDate()),
      HH: dos(f.getHours()), mm: dos(f.getMinutes()), ss: dos(f.getSeconds()),
      dispositivo: ctx.dispositivo || 'Camara', modelo: ctx.modelo || ctx.dispositivo || 'Camara',
      evento: ctx.evento || '', nombre: ctx.nombre || '',
    };
    Object.assign(v, { YYYY: v.AAAA, device: v.dispositivo, model: v.modelo, event: v.evento, name: v.nombre });
    return plantilla.replace(/\{(\w+)\}/g, (t, k) => (k in v ? String(v[k]).replace(/[\\/]/g, ' ') : t));
  }

  // Devuelve segmentos seguros: ['2026', '2026-12-27 Playa']
  function carpeta(plantilla, ctx) {
    const partes = String(plantilla || '').split(/[\\/]+/).map((p) => limpiar(expandir(p, ctx))).filter(Boolean);
    return partes.length ? partes : [limpiar(expandir(FORMATOS[0].plantilla, ctx))];
  }

  function subcarpeta(ruta, respaldo) {
    const partes = String(ruta || '').split(/[\\/]+/).map(limpiar).filter(Boolean);
    return partes.length ? partes : respaldo.split('/');
  }

  function archivo(plantilla, ctx, nombreCompleto) {
    const i = nombreCompleto.lastIndexOf('.');
    const base = i > 0 ? nombreCompleto.slice(0, i) : nombreCompleto;
    const ext = i > 0 ? nombreCompleto.slice(i) : '';
    if (!plantilla || plantilla === '{nombre}') return nombreCompleto;
    let s = limpiar(expandir(plantilla, { ...ctx, nombre: base }));
    // Sin {nombre} varias fotos del mismo segundo chocarían: la copia agrega _2, _3…
    return (s || base) + ext;
  }

  // Fotos disparadas en RAW+JPG comparten carpeta y nombre base.
  function filtrarPares(archivos, modo) {
    if (modo !== 'raw' && modo !== 'jpg') return archivos;
    const pares = new Map();
    for (const a of archivos) {
      if (a.tipo !== 'img' && a.tipo !== 'raw') continue;
      const p = pares.get(a.par) || {};
      p[a.tipo] = true;
      pares.set(a.par, p);
    }
    const sobra = modo === 'raw' ? 'img' : 'raw';
    return archivos.filter((a) => {
      if (a.tipo !== sobra) return true;
      const p = pares.get(a.par);
      return !(p.img && p.raw);
    });
  }

  const api = { FORMATOS, ARCHIVOS, limpiar, expandir, carpeta, subcarpeta, archivo, filtrarPares };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Nombres = api;
})(typeof window !== 'undefined' ? window : globalThis);
