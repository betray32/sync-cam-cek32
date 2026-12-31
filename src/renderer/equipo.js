'use strict';
/* Detalles del equipo: la cámara se dibuja sola, su lente se abre al diafragma
   que más usas y las tarjetas muestran lo que llevan dentro. */
const NS = 'http://www.w3.org/2000/svg';
function s(tag, props = {}, ...hijos) { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) if (v != null) e.setAttribute(k, v); e.append(...hijos.flat().filter((x) => x != null && x !== false)); return e; }
// Como replaceChildren, pero sin escribir en pantalla los vacíos (undefined, false).
const poner = (e, ...hijos) => e.replaceChildren(...hijos.flat().filter((x) => x != null && x !== false));
const calma = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const TIPOS = [['raw', 'RAW'], ['img', 'Fotos'], ['video', 'Videos'], ['otros', 'Otros']];
const nf = (f) => f.toLocaleString(I.region(), { maximumFractionDigits: 1 });
const R = new Map(); // id -> último retrato leído

/* Iris de 9 hojas. x va de 0 (cerrado) a 1 (abierto). */
function crearIris(r) {
  const g = s('g', { 'clip-path': 'url(#vidrio)' }), hojas = Array.from({ length: 9 }, () => s('polygon', { class: 'hoja' }));
  g.append(...hojas);
  let x = 0.02, cuadro;
  const pintarIris = () => {
    const q = Math.max(3, r * x), v = (i) => { const a = (i * Math.PI * 2) / 9 + x * 0.9; return [Math.cos(a) * q, Math.sin(a) * q]; };
    const lejos = (i) => { const [ax, ay] = v(i - 1), [bx, by] = v(i), d = Math.hypot(bx - ax, by - ay); return [bx + ((bx - ax) / d) * r * 2.4, by + ((by - ay) / d) * r * 2.4]; };
    hojas.forEach((p, i) => p.setAttribute('points', [v(i), lejos(i + 1), lejos(i)].map((z) => z.map((n) => n.toFixed(1)).join()).join(' ')));
  };
  pintarIris();
  return { g, ir(meta) {
    cancelAnimationFrame(cuadro);
    if (calma()) { x = meta; return pintarIris(); }
    const de = x, t0 = performance.now(), paso = (n) => { const k = Math.min(1, (n - t0) / 420); x = de + (meta - de) * (1 - (1 - k) ** 3); pintarIris(); if (k < 1 && g.isConnected) cuadro = requestAnimationFrame(paso); };
    cuadro = requestAnimationFrame(paso);
  } };
}
const apertura = (f) => Math.max(0.09, Math.min(0.97, (1.8 / f) ** 0.62)); // f/1.8 casi abierto, f/22 un punto

function dibujarCamara(modelo, lente) {
  const iris = crearIris(74), pasos = [];
  const linea = (d, clase = '') => { const p = s('path', { d, class: 'trazo ' + clase, pathLength: 1 }); pasos.push(p); return p; };
  const marcas = Array.from({ length: 60 }, (_, i) => { const a = (i * Math.PI) / 30, l = i % 5 ? 4 : 8; return s('line', { x1: Math.cos(a) * 121, y1: Math.sin(a) * 121, x2: Math.cos(a) * (121 + l), y2: Math.sin(a) * (121 + l), class: 'marca-aro' }); });
  const svg = s('svg', { viewBox: '0 0 600 400', class: 'dibujo', role: 'img', 'aria-label': t('Dibujo de tu cámara') },
    s('defs', {}, s('clipPath', { id: 'vidrio' }, s('circle', { r: 74 })), s('path', { id: 'aro-texto', d: 'M-92 0A92 92 0 0 1 92 0' }),
      s('linearGradient', { id: 'cuerpo', x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: 0, 'stop-color': '#43378a' }), s('stop', { offset: 1, 'stop-color': '#231b4a' })),
      s('radialGradient', { id: 'fondo-lente' }, s('stop', { offset: 0, 'stop-color': '#35f0e0' }), s('stop', { offset: 0.55, 'stop-color': '#7c5cd6' }), s('stop', { offset: 1, 'stop-color': '#1a1438' }))),
    linea('M96 104V88h54v16M438 104V84h62v20M400 104V92h26v12', 'mandos'),
    linea('M66 104h142l24-54q4-8 13-8h112q9 0 13 8l24 54h140q30 0 30 30v196q0 30-30 30H66q-30 0-30-30V134q0-30 30-30z', 'cuerpo'),
    linea('M40 122q62-8 82 22 14 22 14 58v98q0 60-34 60H66q-30 0-30-30V134', 'agarre'),
    linea('M256 62h90l10 24H246z', 'visor-optico'),
    s('circle', { cx: 123, cy: 84, r: 12, class: 'disparador' }), s('circle', { cx: 176, cy: 130, r: 4, class: 'luz' }),
    s('text', { x: 536, y: 142, class: 'modelo', 'text-anchor': 'end' }, modelo.slice(0, 18)),
    s('g', { transform: 'translate(316 228)' },
      s('circle', { r: 134, class: 'montura' }), s('circle', { r: 128, class: 'barril' }), s('g', { class: 'enfoque' }, marcas), s('circle', { r: 114, class: 'aro-coral' }), s('circle', { r: 108, class: 'frente' }),
      lente && s('text', { class: 'grabado' }, s('textPath', { href: '#aro-texto', startOffset: '50%', 'text-anchor': 'middle' }, lente.slice(0, 34))),
      s('circle', { r: 76, fill: 'url(#fondo-lente)' }), iris.g, s('circle', { r: 75, class: 'borde-vidrio' }),
      s('path', { d: 'M-52-34A62 62 0 0 1-8-61', class: 'brillo' })));
  return { svg, iris };
}
function dibujarDisco(c) {
  const lleno = c?.total ? 1 - c.libre / c.total : 0;
  return { svg: s('svg', { viewBox: '0 0 600 400', class: 'dibujo', role: 'img', 'aria-label': t('Dibujo de tu disco') },
    s('defs', {}, s('linearGradient', { id: 'cuerpo', x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: 0, 'stop-color': '#43378a' }), s('stop', { offset: 1, 'stop-color': '#231b4a' }))),
    s('path', { d: 'M300 340v24q0 16 16 16h260', class: 'trazo cable', pathLength: 1 }), s('rect', { x: 282, y: 318, width: 36, height: 24, rx: 5, class: 'enchufe' }),
    s('rect', { x: 190, y: 30, width: 220, height: 290, rx: 34, class: 'trazo cuerpo', pathLength: 1 }), s('rect', { x: 214, y: 56, width: 172, height: 200, rx: 16, class: 'ventana' }),
    Array.from({ length: 24 }, (_, i) => s('rect', { x: 228 + (i % 4) * 38, y: 222 - Math.floor(i / 4) * 32, width: 30, height: 22, rx: 4, class: 'celda' + (i < Math.round(lleno * 24) || (i === 0 && lleno > 0) ? ' llena' : '') })),
    s('circle', { cx: 300, cy: 288, r: 6, class: 'luz' })) };
}

/* Columnas para una sola serie: al pasar por una se lee su valor. */
function columnas(titulo, grupos, { alMirar, vacio } = {}) {
  const max = Math.max(...grupos.map((g) => g.n)), total = grupos.reduce((a, g) => a + g.n, 0), top = grupos.find((g) => g.n === max);
  const lectura = h('p', { class: 'lectura' });
  const leer = (g) => { lectura.replaceChildren(h('b', {}, g.texto), ` ${t('en {0} de {1} fotos', num(g.n), num(total))}`); };
  if (!total) return h('section', { class: 'panel' }, h('h3', {}, titulo), h('p', { class: 'suave' }, vacio || t('Estas fotos no guardan ese dato.')));
  leer(top);
  const cols = grupos.map((g) => { const b = h('button', { class: 'col', 'data-max': g === top, 'aria-label': `${g.texto}: ${num(g.n)}` }, h('span', { class: 'pista' }, h('i', { style: `height:${g.n ? Math.max(3, (g.n / max) * 100) : 0}%` })), h('small', {}, g.eje || g.texto));
    const ver = () => { leer(g); alMirar?.(g); }, no = () => { leer(top); alMirar?.(top); };
    b.onmouseenter = ver; b.onfocus = ver; b.onmouseleave = no; b.onblur = no; return b; });
  return h('section', { class: 'panel' }, h('h3', {}, titulo), lectura, h('div', { class: 'cols' }, cols));
}
const contar = (l, clave) => { const m = new Map(); for (const x of l) if (x != null) { const k = clave(x); m.set(k, (m.get(k) || 0) + 1); } return m; };
const rangos = (l, cortes) => cortes.map((c, i) => ({ de: c, a: cortes[i + 1], n: l.filter((v) => v != null && v >= c && (cortes[i + 1] == null || v < cortes[i + 1])).length }));
const recortar = (g) => { const i = g.findIndex((x) => x.n), j = g.findLastIndex((x) => x.n); return i < 0 ? g : g.slice(Math.max(0, Math.min(i, j - 2)), Math.max(j, i + 2) + 1); };

/* El día en una franja: de noche a noche, una marca por cada toma. */
function franja(d) {
  const horas = Array.from({ length: 48 }, () => ({ foto: 0, video: 0 }));
  for (const x of d.tomas) horas[Math.min(47, Math.floor(x.hora * 2))].foto++;
  for (const v of d.videos) horas[Math.min(47, Math.floor(v * 2))].video++;
  const max = Math.max(...horas.map((x) => x.foto + x.video)), lectura = h('p', { class: 'lectura' });
  if (!max) return null;
  const reloj = (i) => new Date(2026, 0, 1, Math.floor(i / 2), (i % 2) * 30).toLocaleTimeString(I.region(), { hour: 'numeric', minute: '2-digit' });
  const mejor = horas.findIndex((x) => x.foto + x.video === max);
  const leer = (i) => lectura.replaceChildren(h('b', {}, reloj(i)), ` ${[horas[i].foto && cuantos(horas[i].foto, t('foto'), t('fotos')), horas[i].video && cuantos(horas[i].video, t('video'), t('videos'))].filter(Boolean).join(t(' y ')) || t('sin tomas')}`);
  leer(mejor);
  const alto = (n) => `height:${n ? Math.max(4, (n / max) * 100) : 0}%`;
  return h('section', { class: 'panel ancho' }, h('h3', {}, t('A qué hora disparas')), lectura,
    h('div', { class: 'franja', onmouseleave: () => leer(mejor) }, horas.map((x, i) => { const e = h('span', {}, h('i', { class: 'video', style: alto(x.video) }), h('i', { class: 'img', style: alto(x.foto) })); e.onmouseenter = () => leer(i); return e; })),
    h('div', { class: 'eje' }, [0, 12, 24, 36, 47].map((i) => h('small', {}, reloj(i)))),
    d.videos.length > 0 && d.tomas.length > 0 && h('p', { class: 'claves' }, h('span', { class: 'clave img' }, t('Fotos')), h('span', { class: 'clave video' }, t('Videos'))));
}

function memoria(c, i, d, f) {
  const usado = c.total ? c.total - c.libre : TIPOS.reduce((a, [k]) => a + c[k], 0), base = c.total || usado || 1;
  const partes = TIPOS.filter(([k]) => c[k] > 0);
  const lista = S.datos.get(f.id)?.archivos?.filter((a) => a.tarjeta === c.id && a.tipo !== 'video') || [], tomas = new Set(lista.map((a) => a.par)).size;
  const caben = tomas > 4 && c.total ? Math.floor(c.libre / (lista.reduce((a, x) => a + x.tamano, 0) / tomas)) : 0;
  const redondo = caben > 1000 ? Math.floor(caben / 100) * 100 : caben;
  return h('article', { class: 'memoria', style: `--i:${i}` }, h('div', { class: 'sd-grande', 'aria-hidden': 'true' }, h('div', { class: 'contactos' }, Array.from({ length: 7 }, () => h('i'))),
    h('div', { class: 'nivel' }, partes.map(([k]) => h('i', { class: k, style: `height:${Math.max(1.6, (c[k] / base) * 100)}%` }))), h('b', {}, c.total ? `${Math.round((usado / base) * 100)}%` : '')),
  h('div', {}, h('h3', {}, d.tarjetas.length > 1 || f.clase === 'camara' ? t(NOMBRE_USO[c.uso]) : f.nombre), h('p', { class: 'suave' }, c.total ? t('{0} libres de {1}', peso(c.libre), peso(c.total)) : peso(usado)),
    h('ul', {}, partes.map(([k, n]) => h('li', { class: 'clave ' + k }, h('span', {}, t(n)), h('span', {}, peso(c[k]))))),
    redondo > 0 && h('p', { class: 'caben' }, t('Caben unas {0} tomas más', num(redondo))),
    !f.propia && h('button', { class: 'boton texto', onclick: () => intentar('abrirTarjeta', f.id, c.id) }, icono('carpeta', 16), MAC() ? t('Abrir en Finder') : t('Abrir en el explorador'))));
}

function medidorVelocidad(f) {
  const caja = h('div', { class: 'dato velocidad' });
  const pintarV = (v, midiendo) => {
    const lento = v && v < 48e6;
    poner(caja, h('small', {}, t('Velocidad de lectura')), h('b', { class: !v && 'nada' }, midiendo ? t('Midiendo…') : v ? `${peso(v)}/s` : t('Sin medir')),
      v && !midiendo && h('p', {}, lento ? t('Es lo típico de USB 2.0. Con un cable y un puerto USB 3 podría ir más rápido.') : t('Buena conexión.')),
      h('button', { class: 'boton', disabled: !!midiendo || !!E.trabajando, onclick: async () => { pintarV(null, true); const r = await intentar('velocidad', f.id); f.v = r || null; const m = R.get(f.id); if (m) m.velocidad = r || null; pintarV(r); } }, icono('rayo', 16), v ? t('Medir otra vez') : t('Medir velocidad')));
  };
  pintarV(R.get(f.id)?.velocidad);
  return caja;
}

async function pintarEquipo(c, f) {
  const actual = c.querySelector('.equipo');
  if (actual?.dataset.equipo === f.id) { actual.querySelector('.portada h1').textContent = f.nombre; return; }
  delete c.dataset.firma;
  const camara = f.clase === 'camara', previo = R.get(f.id);
  const pag = h('div', { class: 'pagina equipo', 'data-equipo': f.id });
  const armar = (d) => {
    const lente = d?.lentes[0]?.nombre || '', dib = camara ? dibujarCamara(d?.camara.modelo || f.modelo || f.nombre, lente) : dibujarDisco(d?.tarjetas[0]);
    const k = d?.camara || {};
    const dato = (x, v, nota) => v && h('div', { class: 'dato' }, h('small', {}, x), h('b', {}, v), nota && h('p', {}, nota));
    const cuando = k.fecha && new Date(k.fecha).toLocaleString(I.region(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    poner(pag,
      h('button', { class: 'boton texto volver', onclick: () => ir('fuente') }, icono('izq', 16), t('Volver a los archivos')),
      h('header', { class: 'portada' }, h('div', { class: 'escenario' }, dib.svg),
        h('div', { class: 'quien' }, h('h1', {}, f.nombre), h('p', { class: 'suave' }, !d ? t('Conociendo tu equipo…') : [f.nombre !== k.modelo && k.modelo, k.firmware && t('firmware {0}', k.firmware), d.lentes[0]?.nombre].filter(Boolean).join(', ') || cuantos(f.tarjetas.length, t('unidad'), t('unidades'))),
          d && h('div', { class: 'fichas' }, camara && dato(t('Disparos del obturador'), k.disparos && num(k.disparos)), camara && dato(t('Batería'), k.bateria != null && `${Math.round(k.bateria)}%`, t('Al tomar la última foto, {0}', cuando)),
            dato(t('En este equipo'), cuantos(d.total, t('foto'), t('fotos')), d.videos.length ? cuantos(d.videos.length, t('video'), t('videos')) : null), medidorVelocidad(f)))));
    if (!d) return dib;
    const conF = d.tomas.map((x) => x.f), fs = [...contar(conF, (x) => x)].sort((a, b) => a[0] - b[0]);
    const af = fs.length > 9 ? fs.sort((a, b) => b[1] - a[1]).slice(0, 9).sort((a, b) => a[0] - b[0]) : fs;
    const ape = af.map(([v, n]) => ({ v, n, texto: `f/${nf(v)}`, eje: nf(v) }));
    const iso = recortar(rangos(d.tomas.map((x) => x.iso), [1, 200, 400, 800, 1600, 3200, 6400, 12800, 25600])).map((g) => ({ ...g, texto: `ISO ${num(Math.max(100, g.de === 1 ? 100 : g.de))}${g.a ? `–${num(g.a - 1)}` : '+'}`, eje: String(g.de === 1 ? 100 : g.de >= 1000 ? `${nf(g.de / 1000)}k` : g.de) }));
    const foc = recortar(rangos(d.tomas.map((x) => x.focal), [1, 16, 24, 28, 35, 50, 70, 85, 105, 135, 200, 300])).map((g) => ({ ...g, texto: `${g.de}${g.a ? `–${g.a - 1}` : '+'} mm`, eje: String(g.de) }));
    const fotos = d.tomas.length > 0;
    poner(pag, [...pag.childNodes], h('div', { class: 'memorias' }, d.tarjetas.map((x, i) => memoria(x, i, d, f))),
      fotos && h('div', { class: 'paneles' }, columnas(t('Diafragma'), ape, { alMirar: camara ? (g) => dib.iris.ir(apertura(g.v)) : null }), columnas(t('Sensibilidad'), iso), columnas(t('Distancia focal'), foc), franja(d),
        d.lentes.length > 1 && h('section', { class: 'panel ancho' }, h('h3', {}, t('Tus lentes')), h('ul', { class: 'lentes' }, d.lentes.slice(0, 6).map((l) => h('li', {}, h('span', { class: 'corta' }, l.nombre), h('span', { class: 'riel' }, h('i', { style: `width:${(l.n / d.lentes[0].n) * 100}%` })), h('span', {}, num(l.n))))))),
      fotos && d.tomas.length < d.total && h('p', { class: 'suave' }, t('Calculado con una muestra de {0} fotos.', num(d.tomas.length))));
    const top = ape.reduce((m, g) => (!m || g.n > m.n ? g : m), null);
    if (camara) setTimeout(() => dib.iris.ir(top ? apertura(top.v) : 0.6), calma() ? 0 : 500);
    return dib;
  };
  pag.toggleAttribute('data-entra', !previo);
  c.replaceChildren(pag);
  armar(previo?.d);
  const r = await synccam.detalles(f.id);
  if (!pag.isConnected) { if (r.ok && r.valor) R.set(f.id, { ...R.get(f.id), d: r.valor }); return; }
  if (!r.ok) { avisar(r.error); return; }
  const cambio = JSON.stringify(previo?.d) !== JSON.stringify(r.valor);
  R.set(f.id, { ...R.get(f.id), d: r.valor });
  if (cambio && r.valor) { const y = pag.scrollTop; pag.toggleAttribute('data-entra', false); armar(r.valor); pag.scrollTop = y; }
}
