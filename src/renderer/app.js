'use strict';
const N = window.Nombres, I = window.Idiomas, t = I.t;
const $ = (s) => document.querySelector(s);

function h(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (['checked', 'value', 'disabled', 'selected', 'hidden'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...hijos.flat().filter((x) => x != null && x !== false));
  return e;
}
const TRAZOS = {
  camara: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
  disco: 'M5 4h14v16H5zM8 16h4M16 16h.01', carpeta: 'M3 6h6l2 2h10v11H3z', sd: 'M6 3h8l4 4v14H6zM9 7v3M12 7v3M15 9v1',
  dos: 'M8 7V3h8l4 4v11h-4M4 7h8l4 4v10H4zM7 11v2M10 11v2', video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3z', foto: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M16 9h.01',
  expulsar: 'M5 15l7-9 7 9zM5 19h14', ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  salir: 'M12 3v9M7 6a8 8 0 1 0 10 0', mas: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', izq: 'M15 5l-7 7 7 7', der: 'M9 5l7 7-7 7', recargar: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6', ok: 'M5 12l5 5 9-10', lapiz: 'M4 20l1-4L16 5l3 3L8 19z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01', abrir: 'M10 5H5v14h14v-5M14 4h6v6M20 4l-9 9', bajar: 'M12 4v11M7 11l5 5 5-5M5 20h14', caja: 'M4 4h16v16H4zM8 12l3 3 5-6', dia: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', copiar: 'M9 9h11v11H9zM5 15H4V4h11v1', rayo: 'M13 3L5 14h6l-1 7 8-11h-6z',
  teclado: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M8 14h8',
};
function icono(n, t = 20) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: t, height: t, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', TRAZOS[n]); s.append(p);
  return s;
}
const num = (n) => n.toLocaleString(I.region());
function peso(b) { const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (b >= 1000 && i < 4) { b /= 1000; i++; } return `${b.toLocaleString(I.region(), { maximumFractionDigits: b < 10 && i > 1 ? 1 : 0 })} ${u[i]}`; }
const cuantos = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`;
function tiempo(ms) { const s = Math.max(1, Math.round(ms / 1000)); return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`; }
function dia(ms) {
  const f = new Date(ms); f.setHours(0, 0, 0, 0); const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const d = Math.round((hoy - f) / 864e5);
  if (d === 0) return t('Hoy'); if (d === 1) return t('Ayer');
  const fecha = f.toLocaleDateString(I.region(), { weekday: 'long', day: 'numeric', month: 'long', ...(f.getFullYear() !== hoy.getFullYear() && { year: 'numeric' }) });
  return fecha[0].toUpperCase() + fecha.slice(1);
}

let E; // estado del proceso principal
const S = { vista: 'fuente', fuente: null, datos: new Map(), tarjeta: null, tipo: null, nuevas: false, sel: new Set(), evento: '', progreso: null, fin: null, ancla: null };
let relojAviso;
function avisar(texto) { clearTimeout(relojAviso); $('#aviso').replaceChildren(h('div', {}, texto)); relojAviso = setTimeout(() => $('#aviso').replaceChildren(), 5000); }
async function pedir(m, ...a) { const r = await synccam[m](...a); if (!r.ok) { avisar(r.error); throw new Error(r.error); } return r.valor; }
const intentar = (m, ...a) => pedir(m, ...a).catch(() => {});
const ajustar = (c) => intentar('ajustar', c);

const fuente = () => E.fuentes.find((f) => f.id === S.fuente);
const datos = () => S.datos.get(S.fuente);
const NOMBRE_USO = { videos: 'Videos', fotos: 'Fotos', mixta: 'Fotos y videos', vacia: 'Sin fotos ni videos' };

function visibles() {
  const d = datos(); if (!d?.archivos) return [];
  const l = d.archivos.filter((a) => (!S.tarjeta || a.tarjeta === S.tarjeta) && (!S.tipo || a.tipo === S.tipo) && (!S.nuevas || !a.importado));
  return E.ajustes.orden === 'antiguas' ? l.reverse() : l;
}
// Una toma en RAW+JPG se ve como una sola ficha; al filtrar por tipo, cada archivo va por su cuenta.
function fichas(l) {
  if (!E.ajustes.agruparPares || S.tipo) return l.map((a) => [a]);
  const mapa = new Map(), salida = [];
  for (const a of l) {
    const g = a.tipo !== 'video' && mapa.get(a.par);
    if (g && !g.some((x) => x.tipo === a.tipo)) { g.push(a); g.sort((x, y) => (x.tipo === 'img' ? 0 : 1) - (y.tipo === 'img' ? 0 : 1)); continue; }
    const n = [a]; salida.push(n); if (a.tipo !== 'video') mapa.set(a.par, n);
  }
  return salida;
}
const todasFichas = () => grupos.flatMap((g) => g.fichas);
const aMedias = (g) => !marcada(g) && g.some((a) => S.sel.has(a.id));
const marcada = (g) => g.every((a) => S.sel.has(a.id));
const elegidos = () => N.filtrarPares(visibles().filter((a) => S.sel.has(a.id)), E.ajustes.pares);

/* ---------- Lateral ---------- */
function pintarLateral() {
  const foco = document.activeElement?.dataset?.foco;
  const boton = (vista, ic, texto) => h('div', { class: 'fila', 'data-activa': S.vista === vista },
    h('button', { 'data-foco': vista, 'aria-current': S.vista === vista && 'page', onclick: () => ir(vista) }, icono(ic), texto));
  $('#lateral').replaceChildren(
    h('div', { class: 'marca' }, h('img', { src: 'img/cabeza.png', alt: '' }), 'SyncCam'),
    h('h2', {}, t('Dispositivos')),
    h('div', { class: 'lista' },
      E.fuentes.length ? E.fuentes.map((f) => {
        const activa = S.vista === 'fuente' && f.id === S.fuente;
        const suelta = soltarA(f), detalle = suelta ? t('Soltando…') : f.ausente ? t('No disponible') : f.tarjetas.length > 1 ? `${f.tarjetas.length} ${f.clase === 'camara' || f.lector ? t('tarjetas') : t('unidades')}`
          : f.tarjetas[0]?.letra ? MAC() ? f.tarjetas[0].letra : f.lector ? t('Lector, unidad {0}', f.tarjetas[0].letra) : t('Unidad {0}', f.tarjetas[0].letra) : f.propia ? f.tarjetas[0].raiz : f.clase === 'mtp' ? t('Conexión directa') : t('Sin tarjeta');
        const enlace = activa || (S.vista === 'equipo' && f.id === S.fuente);
        return h('div', { class: 'fila', 'data-activa': enlace, 'data-equipo': f.id, 'data-soltando': suelta },
          h('button', { 'data-foco': f.id, 'aria-current': activa && 'page', onclick: () => abrirFuente(f.id) },
            icono(f.propia ? 'carpeta' : f.clase === 'disco' ? 'disco' : 'camara'), h('span', { class: 'corta' }, f.nombre, h('small', { class: 'corta', title: detalle }, detalle))),
          f.propia ? h('button', { class: 'icono', title: t('Quitar de la lista'), 'aria-label': t('Quitar {0} de la lista', f.nombre), onclick: () => intentar('quitarFuente', f.id) }, icono('x', 16))
            : h('button', { class: 'icono', disabled: E.trabajando === f.id || suelta, title: E.trabajando === f.id ? t('Espera a que termine la importación.') : t('Expulsar de forma segura'), 'aria-label': t('Expulsar {0}', f.nombre), onclick: () => extraer(f) }, suelta ? h('i', { class: 'giro' }) : icono('expulsar', 18)));
      }) : h('p', { class: 'suave', style: 'padding:4px 8px' }, t('Nada conectado todavía.'))),
    h('div', { class: 'fila' }, h('button', { 'data-foco': 'agregar', onclick: agregar }, icono('mas'), t('Abrir una carpeta'))),
    boton('historial', 'reloj', t('Importaciones')), boton('ajustes', 'ajustes', t('Ajustes')));
  if (foco) document.querySelector(`#lateral [data-foco="${CSS.escape(foco)}"]`)?.focus();
}
async function agregar() { const id = await intentar('agregarFuente'); if (id) abrirFuente(id); }
// Soltar un equipo: el diafragma respira mientras el sistema termina de escribir y se abre cuando ya se puede desconectar.
const soltarA = (f) => S.soltar?.fase === 'soltando' && S.soltar.id === f.id;
const mirandoSoltar = () => S.soltar && S.vista === 'fuente' && S.fuente === S.soltar.id;
async function extraer(f, completo) {
  if (!f || f.propia || S.soltar?.fase === 'soltando' || (S.soltar?.fase === 'elegir' && S.soltar.id === f.id && completo === undefined)) return;
  if (E.trabajando === f.id) return avisar(t('Espera a que termine la importación.'));
  if (V) cerrarVisor();
  const s = S.soltar = { id: f.id, nombre: completo ? t('el lector') : f.lector ? t('la tarjeta') : f.nombre === t('Cámara') ? t('la cámara') : f.nombre, camara: f.clase !== 'disco' && !completo, lector: f.lector && !completo, completo, fase: f.separable && completo === undefined ? 'elegir' : 'soltando' };
  if (S.fuente !== f.id) { S.fuente = f.id; S.tarjeta = null; S.tipo = null; S.nuevas = false; S.fin = null; S.evento = ''; }
  S.vista = 'fuente'; pintar();
  if (s.fase === 'elegir') return;
  const [r] = await Promise.all([intentar('expulsar', f.id, !!completo), new Promise((ok) => setTimeout(ok, 1500))]); // que la animación se alcance a ver
  if (S.soltar !== s) return;
  s.fase = r?.ok ? 'listo' : 'ocupado'; s.manual = r?.manual;
  if (!mirandoSoltar()) { avisar(textoSoltar(s)[0] + '. ' + textoSoltar(s)[1]); return terminarSoltar(); }
  pintar();
  if (s.fase === 'listo') setTimeout(() => { if (S.soltar === s) terminarSoltar(); }, 6000);
}
function terminarSoltar() {
  const mirando = mirandoSoltar(); S.soltar = null;
  if (mirando && !fuente()) { S.fuente = null; const otra = E.fuentes.find((f) => !f.ausente); if (otra) return abrirFuente(otra.id); }
  pintar();
}
const textoSoltar = (s) => s.fase === 'elegir' ? [t('¿Qué quieres sacar?'), t('Si sacas solo la tarjeta, algunos lectores no leen otra hasta que los reconectas.')] : s.fase === 'soltando' ? [t('Soltando {0}…', s.nombre), s.lector ? t('No saques la tarjeta todavía.') : t('No desconectes el dispositivo.')]
  : s.fase === 'listo' ? [t('Listo'), s.manual ? t('No hay nada copiándose. Ya puedes apagar la cámara y desconectarla.') : s.lector ? t('Ya puedes sacar la tarjeta.') : s.camara ? t('Ya puedes apagar y desconectar {0}.', s.nombre) : t('Ya puedes desconectar {0}.', s.nombre)]
    : [t('{0} está en uso', s.nombre), t('Cierra las ventanas y programas que usan sus archivos e inténtalo otra vez.')];
function pintarSoltar(c) {
  const s = S.soltar; let z = c.querySelector('.soltar');
  if (!z || z.dataset.id !== s.id) {
    const dia = diafragma('img/zorro.webp', 'zorro'); dia.append(h('span', { class: 'sello' }, icono('ok', 38)));
    z = h('section', { class: 'vacio soltar', 'data-id': s.id }, dia, h('div', { role: 'status' }, h('h1', {}), h('p', {})), h('div', { class: 'acciones' }));
    c.replaceChildren(z);
  }
  const antes = z.dataset.fase; if (antes === s.fase) return;
  z.dataset.fase = s.fase;
  const [titulo, texto] = textoSoltar(s); z.querySelector('h1').textContent = titulo[0].toUpperCase() + titulo.slice(1); z.querySelector('p').textContent = texto;
  z.querySelector('.acciones').replaceChildren(...(s.fase === 'elegir' ? [h('button', { class: 'boton principal', onclick: () => extraer(fuente(), true) }, icono('expulsar', 18), t('El lector completo')), h('button', { class: 'boton', onclick: () => extraer(fuente(), false) }, t('Solo la tarjeta')), h('button', { class: 'boton texto', onclick: terminarSoltar }, t('Volver'))]
    : s.fase === 'ocupado' ? [h('button', { class: 'boton principal', onclick: () => { const f = fuente(); S.soltar = null; if (f) extraer(f, s.completo); else pintar(); } }, t('Intentar otra vez')), h('button', { class: 'boton texto', onclick: terminarSoltar }, t('Volver'))]
    : s.fase === 'listo' ? [h('button', { class: 'boton', onclick: terminarSoltar }, t('Entendido'))] : []));
  if (s.fase !== 'soltando') z.querySelector('.acciones button').focus();
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now(), desde = z.abierto ?? 0.3, meta = { listo: 1, ocupado: 0.08, elegir: 0.3 }[s.fase];
  const hojas = (x) => { z.abierto = x; abrirHojas(z, x); z.querySelector('#avance').setAttribute('stroke-dasharray', { soltando: '26 74', elegir: '0 100' }[s.fase] ?? '100 0'); };
  if (quieto) return hojas(meta ?? 0.4);
  const turno = z.turno = {}; // la animación anterior se detiene aquí
  const paso = (ahora) => {
    if (!z.isConnected || z.turno !== turno) return;
    const ms = ahora - t0, k = Math.min(1, ms / 650);
    if (meta !== undefined) { hojas(desde + (meta - desde) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(paso); return; }
    hojas(0.36 + (desde - 0.36) * (1 - k) + 0.16 * Math.sin(ms / 420) * k); requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
const dejarElegir = () => { if (S.soltar?.fase === 'elegir') S.soltar = null; }; // ir a otra parte es no elegir
function ir(vista) { dejarElegir(); S.vista = vista; pintar(); }
function irAjustes(pestana, fino) { S.pestana = pestana; if (fino) S.fino = true; ir('ajustes'); if (fino) $('#fino').scrollIntoView({ block: 'start' }); }
const MAC = () => E?.so === 'darwin';
const SEP = () => (MAC() ? '/' : '\\');

/* ---------- Fuente ---------- */
function firma(f) { return f.tarjetas.map((t) => t.id).join('|'); }
async function abrirFuente(id, forzar) {
  dejarElegir();
  if (S.fuente !== id) { S.fuente = id; S.tarjeta = null; S.tipo = null; S.nuevas = false; S.fin = null; S.evento = ''; }
  S.vista = 'fuente';
  const f = fuente();
  if (f && !f.ausente && (forzar || !S.datos.has(id) || S.datos.get(id).error || S.datos.get(id).firma !== firma(f))) leer(f);
  pintar();
}
async function leer(f) {
  const d = { firma: firma(f), leyendo: 0 };
  S.datos.set(f.id, d);
  const r = await synccam.escanear(f.id);
  if (S.datos.get(f.id) !== d) return; // hubo una lectura más nueva
  delete d.leyendo;
  if (!r.ok) d.error = r.error;
  else {
    Object.assign(d, r.valor);
    for (const a of d.archivos) if (a.importado || E.ajustes.alLeer === 'nada') S.sel.delete(a.id); else S.sel.add(a.id);
    if (S.fuente === f.id && !d.tarjetas.some((t) => t.id === S.tarjeta)) S.tarjeta = null;
  }
  if (S.fuente === f.id) pintar();
}

function pintarCentro() {
  const c = $('#centro');
  if (S.vista === 'ajustes') return pintarAjustes(c);
  if (S.vista === 'historial') return pintarHistorial(c);
  if (mirandoSoltar()) return pintarSoltar(c);
  const f = fuente();
  if (f && S.vista === 'equipo') return pintarEquipo(c, f);
  if (!f) {
    return c.replaceChildren(h('section', { class: 'vacio' }, h('picture', {}, h('source', { srcset: 'img/zorro.webp', media: '(prefers-reduced-motion: reduce)' }), h('img', { src: 'img/zorro-animado.webp', alt: t('El zorro de SyncCam') })),
      h('h1', {}, t('Conecta tu cámara')), h('p', {}, t('También sirve una SSD, un pendrive o una tarjeta en el lector. SyncCam los reconoce solos y te muestra lo que tienen.')),
      h('button', { class: 'boton', onclick: agregar }, icono('carpeta'), t('Abrir una carpeta'))));
  }
  const d = datos();
  const recargar = h('button', { class: 'icono', title: t('Leer de nuevo'), 'aria-label': t('Leer de nuevo'), onclick: () => abrirFuente(f.id, true) }, icono('recargar'));
  const nombre = h('h1', { class: 'corta' }, f.nombre);
  const editar = h('button', { class: 'icono', id: 'renombrar', title: t('Cambiar nombre'), 'aria-label': t('Cambiar nombre'), onclick: () => {
    const i = h('input', { class: 'campo', value: f.nombre, 'aria-label': t('Nombre del dispositivo'), maxlength: 60, style: 'font:700 22px Familjen;max-width:420px' });
    const listo = () => { if (i.isConnected && !i.hecho) { i.hecho = true; intentar('ajustarDispositivo', f.id, { alias: i.value }).then(pintarCentro); } };
    i.addEventListener('blur', listo);
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') listo(); if (e.key === 'Escape') { i.hecho = true; pintarCentro(); } });
    nombre.replaceWith(i); editar.remove(); i.select();
  } }, icono('lapiz', 17));
  const cabeza = (sub) => h('div', { class: 'titulo' }, h('div', {}, h('div', { style: 'display:flex;gap:6px;align-items:center' }, nombre, !f.propia && editar, f.clase !== 'mtp' && !f.ausente && h('button', { class: 'boton detalles', id: 'detalles', onclick: () => ir('equipo') }, icono('info', 16), t('Detalles'))), h('p', { class: 'suave corta' }, sub)),
    recargar, !f.propia && h('button', { class: 'boton', id: 'extraer', disabled: E.trabajando === f.id, onclick: () => extraer(f) }, icono('expulsar', 18), t('Expulsar')));

  if (f.ausente || d?.error || !d || d.leyendo != null || !d.archivos.length) {
    const [tit, p] = f.ausente ? [t('Esta carpeta no está disponible'), t('Conecta el disco donde está o quítala de la lista.')]
      : d?.error ? [t('No se pudo leer'), d.error] : !d || d.leyendo != null ? [t('Leyendo archivos'), d?.leyendo ? t('{0} encontrados', num(d.leyendo)) : t('Buscando fotos y videos…')]
        : [t('No hay fotos ni videos aquí'), t('Si la cámara tiene archivos, revisa que esté en modo Almacenamiento masivo o MTP.')];
    return c.replaceChildren(h('div', { class: 'cabeza' }, cabeza('')), h('section', { class: 'vacio' }, h('h1', {}, tit), h('p', { id: 'leyendo' }, p)));
  }

  const suma = (l) => l.reduce((s, a) => s + a.tamano, 0);
  const una = d.tarjetas.length === 1 && d.tarjetas[0];
  const enTarjeta = d.archivos.filter((a) => !S.tarjeta || a.tarjeta === S.tarjeta);
  const tarjeta = (id, ic, titulo, l) => h('button', { class: 'sd' + (id ? '' : ' juntas'), 'aria-pressed': String(S.tarjeta === id), onclick: () => { S.tarjeta = id; S.tipo = null; pintar(); } },
    h('span', {}, icono(ic, 28), h('b', { class: 'corta' }, titulo), h('small', { class: 'corta' }, `${cuantos(l.length, t('archivo'), t('archivos'))}, ${peso(suma(l))}`)));
  const usos = d.tarjetas.map((t) => t.uso);
  const cards = d.tarjetas.length > 1 && h('div', { class: 'tarjetas', role: 'group', 'aria-label': t('Tarjetas de memoria') },
    tarjeta(null, 'dos', t('Todas juntas'), d.archivos),
    d.tarjetas.map((x) => {
      const repetido = usos.filter((u) => u === x.uso).length > 1;
      return tarjeta(x.id, { videos: 'video', fotos: 'foto' }[x.uso] || 'sd', repetido ? `${t(NOMBRE_USO[x.uso])} (${x.letra || x.nombre})` : t(NOMBRE_USO[x.uso]), d.archivos.filter((a) => a.tarjeta === x.id));
    }));
  const cuenta = (x) => enTarjeta.filter((a) => a.tipo === x).length;
  const tipos = [[null, t('Todo'), enTarjeta.length], ['img', t('Fotos'), cuenta('img')], ['raw', t('RAW'), cuenta('raw')], ['video', t('Videos'), cuenta('video')]].filter(([x, , n]) => !x || n);
  const vis = visibles();
  const marcados = vis.filter((a) => S.sel.has(a.id)).length;
  const todos = h('input', { type: 'checkbox', checked: vis.length > 0 && marcados === vis.length, onchange: (e) => marcar(vis, e.target.checked) });
  todos.indeterminate = marcados > 0 && marcados < vis.length;
  const arriba = $('.rejilla')?.scrollTop || 0;
  const mismo = c.dataset.firma === [S.fuente, S.tarjeta, S.tipo, S.nuevas].join();
  c.dataset.firma = [S.fuente, S.tarjeta, S.tipo, S.nuevas].join();
  const rej = h('div', { class: 'rejilla' });
  c.replaceChildren(
    h('div', { class: 'cabeza' },
      cabeza(`${cuantos(d.archivos.length, t('archivo'), t('archivos'))}, ${peso(suma(d.archivos))}${una && una.uso !== 'mixta' ? `. ${t('Tarjeta usada para {0}', t(NOMBRE_USO[una.uso]).toLowerCase())}` : ''}`),
      cards,
      h('div', { class: 'barra' },
        h('label', { class: 'casilla' }, todos, h('span', { id: 'marcados' }, textoMarcados(marcados))),
        h('div', { class: 'tipos', role: 'group', 'aria-label': t('Tipo de archivo') }, tipos.map(([x, n, k]) => h('button', { 'aria-pressed': String(S.tipo === x), onclick: () => { S.tipo = x; pintar(); } }, `${n} ${num(k)}`))),
        h('label', { class: 'casilla' }, h('input', { type: 'checkbox', checked: S.nuevas, onchange: (e) => { S.nuevas = e.target.checked; pintar(); } }), t('Solo sin importar')),
        h('label', { class: 'casilla empuja', title: t('Tamaño de las miniaturas') }, icono('foto', 16), h('input', { type: 'range', min: 110, max: 340, value: E.ajustes.tamano, 'aria-label': t('Tamaño de las miniaturas'),
          oninput: (e) => { E.ajustes.tamano = Number(e.target.value); acomodar(); }, onchange: (e) => ajustar({ tamano: Number(e.target.value) }) })))),
    ...[avisoCopiado(d)].filter(Boolean), rej);
  llenarRejilla(rej, vis);
  if (mismo) rej.scrollTop = arriba;
}
// Al volver a conectar una cámara: qué ya se copió, dónde quedó y qué falta.
function avisoCopiado(d) {
  const nuevos = d.archivos.filter((a) => !a.importado).length, ya = d.archivos.length - nuevos;
  if (!ya || S.progreso || S.fin) return null;
  const c = d.anterior, donde = c && (c.carpetas.length > 1 ? cuantos(c.carpetas.length, t('carpeta'), t('carpetas')) : c.carpetas[0]);
  return h('div', { class: 'copiado', role: 'status', 'data-listo': !nuevos }, icono(nuevos ? 'bajar' : 'ok', 22),
    h('div', {}, h('b', {}, nuevos ? t('{0} sin copiar', cuantos(nuevos, t('archivo'), t('archivos'))) : t('Ya copiaste todo lo de este dispositivo')),
      h('p', { class: 'corta', title: c?.carpetas.join('\n') }, `${nuevos ? t('Los otros {0} ya los copiaste.', num(ya)) : `${cuantos(ya, t('archivo'), t('archivos'))}.`}${c ? ` ${t('Última copia: {0}, en {1}', new Date(c.fecha).toLocaleDateString(I.region(), { day: 'numeric', month: 'short' }), donde)}` : ''}`)),
    nuevos > 0 && h('button', { class: 'boton', 'aria-pressed': String(S.nuevas), onclick: () => { S.nuevas = !S.nuevas; pintar(); } }, S.nuevas ? t('Ver todo') : t('Ver solo lo nuevo')),
    c && h('button', { class: 'boton', onclick: () => intentar('abrirImportacion', c.id) }, icono('carpeta', 18), t('Abrir carpeta')));
}
const textoMarcados = (n) => (n ? cuantos(n, t('seleccionado'), t('seleccionados')) : t('Seleccionar todo'));

let grupos = [], mirador;
function llenarRejilla(rej, vis) {
  mirador?.disconnect();
  grupos = [];
  const mapa = new Map();
  for (const a of vis) { const k = new Date(a.fecha).toDateString(); if (!mapa.has(k)) mapa.set(k, []); mapa.get(k).push(a); }
  if (!vis.length) rej.append(h('p', { class: 'suave', style: 'padding:32px 0' }, t('Ya importaste todo lo de esta vista.')));
  for (const l of mapa.values()) {
    const caja = h('input', { type: 'checkbox', 'aria-label': t('Seleccionar {0}', dia(l[0].fecha)), onchange: (e) => marcar(l, e.target.checked) });
    const cuerpo = h('div');
    const g = { l, fichas: fichas(l), caja, cuerpo, sec: h('section', { class: 'dia' }, h('header', { class: 'cabeza-dia' }, h('label', { class: 'casilla' }, caja, h('h2', {}, dia(l[0].fecha))), h('span', { class: 'suave' }, cuantos(l.length, t('archivo'), t('archivos')))), cuerpo) };
    cuerpo.grupo = g; g.sec.grupo = g; grupos.push(g); rej.append(g.sec); estadoCaja(g);
  }
  // Solo existen en la página los días cercanos a lo que se está mirando.
  mirador = new IntersectionObserver((es) => {
    for (const e of es) {
      const g = e.target.grupo;
      if (e.isIntersecting && !g.lleno) { g.lleno = true; g.cuerpo.replaceChildren(...g.fichas.map(foto)); }
      else if (!e.isIntersecting && g.lleno && !g.cuerpo.contains(document.activeElement)) { g.lleno = false; g.cuerpo.replaceChildren(); }
    }
  }, { root: rej, rootMargin: '900px 0px' });
  acomodar();
  for (const g of grupos) mirador.observe(g.cuerpo);
}
function acomodar() {
  const rej = $('.rejilla'); if (!rej) return;
  const ancho = rej.clientWidth - parseFloat(getComputedStyle(rej).paddingLeft) - 12;
  const cols = Math.max(1, Math.floor((ancho + 10) / (E.ajustes.tamano + 10)));
  const alto = ((ancho - 10 * (cols - 1)) / cols) * 2 / 3 + 24;
  for (const g of grupos) {
    g.cuerpo.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    const filas = Math.ceil(g.fichas.length / cols);
    g.cuerpo.style.minHeight = `${filas * alto + (filas - 1) * 10}px`;
  }
}
new ResizeObserver(acomodar).observe($('#centro'));

function foto(g) {
  const [a] = g, si = marcada(g), ya = g.every((x) => x.importado), par = g.length > 1;
  const nombre = par ? a.nombre.replace(/\.[^.]+$/, '') : a.nombre;
  const e = h('div', { class: 'foto', 'data-id': a.id, 'data-sel': si, 'data-lista': ya });
  e.fotos = g;
  const img = h('img', { src: `synccam://mini/${a.id}`, alt: '', loading: 'lazy', draggable: 'false' });
  const hueco = h('span', { class: 'hueco' }, a.ext);
  img.addEventListener('load', () => hueco.remove()); img.addEventListener('error', () => img.remove());
  e.append(
    h('input', { type: 'checkbox', checked: si, 'aria-label': t('Seleccionar {0}', nombre), onclick: (ev) => {
      let l = [g];
      if (ev.shiftKey && S.ancla) { const v = todasFichas(), i = v.findIndex((x) => x[0].id === S.ancla), j = v.findIndex((x) => x[0].id === a.id); if (i >= 0 && j >= 0) l = v.slice(Math.min(i, j), Math.max(i, j) + 1); }
      S.ancla = a.id; marcar(l.flat(), ev.target.checked);
    } }),
    h('button', { class: 'ver', 'aria-label': t('Ver {0}', nombre), onclick: () => abrirVisor(a.id) }, hueco, img,
      (par || a.tipo !== 'img') && h('span', { class: `marca-tipo ${par ? 'par' : a.tipo}` }, par ? 'RAW + JPG' : a.tipo === 'raw' ? t('RAW') : t('Video')),
      ya && h('span', { class: 'ya' }, icono('ok', 13), t('Importado'))),
    h('p', { class: 'corta', title: g.map((x) => x.nombre).join(', ') }, nombre));
  e.firstChild.indeterminate = aMedias(g);
  return e;
}
function estadoCaja(g) {
  const n = g.l.filter((a) => S.sel.has(a.id)).length;
  g.caja.checked = n === g.l.length; g.caja.indeterminate = n > 0 && n < g.l.length;
}
function marcar(l, si) {
  for (const a of l) if (si) S.sel.add(a.id); else S.sel.delete(a.id);
  for (const e of document.querySelectorAll('.foto')) { const s = marcada(e.fotos); e.toggleAttribute('data-sel', s); e.firstChild.checked = s; e.firstChild.indeterminate = aMedias(e.fotos); }
  grupos.forEach(estadoCaja);
  const vis = visibles(), n = vis.filter((a) => S.sel.has(a.id)).length, todos = $('.barra input');
  if (todos) { todos.checked = n > 0 && n === vis.length; todos.indeterminate = n > 0 && n < vis.length; $('#marcados').textContent = textoMarcados(n); }
  if (!S.progreso) { S.fin = null; pintarDestino(); }
}

/* ---------- Destino ---------- */
const mismaUnidad = (r, l) => !!r && (MAC() ? (l === '/' ? !r.startsWith('/Volumes/') : r === l || r.startsWith(l + '/')) : r.slice(0, 2).toUpperCase() === l.toUpperCase());
const rutaUnidad = (u) => (u.letra.toUpperCase() === E.sistema ? E.imagenes : u.raiz);
const deCamara = () => E.fuentes.filter((f) => f.clase === 'camara' && !f.propia).flatMap((f) => f.letras);
function contexto(f) { return { fecha: Date.now(), dispositivo: f?.nombre || 'Camara', modelo: f?.modelo || f?.nombre || 'Camara', evento: S.evento }; }

function pintarDestino() {
  const z = $('#destino'), f = fuente(), d = datos();
  if (S.vista !== 'fuente') { z.hidden = true; return; }
  if (S.progreso) { z.hidden = false; return pintarProgreso(z); }
  if (S.fin) { z.hidden = false; return pintarFin(z); }
  if (!f || !d?.archivos?.length || mirandoSoltar()) { z.hidden = true; return; }
  z.hidden = false;
  const A = E.ajustes, l = elegidos(), total = l.reduce((s, a) => s + a.tamano, 0);
  const foco = document.activeElement?.id, cur = document.activeElement?.selectionStart, alto = z.querySelector('.cuerpo')?.scrollTop || 0;
  const propias = [...deCamara(), ...(f.letras || [])];
  const unidades = E.unidades.filter((u) => !propias.includes(u.letra));
  const elegida = unidades.find((u) => rutaUnidad(u).toLowerCase() === A.raiz?.toLowerCase()) || unidades.find((u) => mismaUnidad(A.raiz, u.letra));
  const especial = A.raiz && !(elegida && rutaUnidad(elegida).toLowerCase() === A.raiz.toLowerCase());
  const fmt = N.FORMATOS.some((x) => x.plantilla === A.formato);
  const corta = A.raiz && (/^\/Volumes\/[^/]+/.exec(A.raiz)?.[0] || A.raiz.slice(0, 2));
  const falta = !A.raiz ? t('Elige una unidad de destino.') : propias.some((l) => mismaUnidad(A.raiz, l)) ? t('{0} es de la cámara o de una de sus tarjetas. Elige otra unidad.', corta) : !elegida && /^([a-z]:|\/Volumes)/i.test(A.raiz) ? t('La unidad {0} no está conectada.', corta) : elegida && elegida.libre < total ? t('Faltan {0} libres en {1}', peso(total - elegida.libre), elegida.letra) : A.respaldo && A.respaldo.toLowerCase() === A.raiz.toLowerCase() ? t('La segunda copia debe ir a una carpeta distinta del destino.') : !l.length ? d.archivos.every((a) => a.importado) ? t('No hay nada nuevo. Selecciona algo si quieres copiarlo otra vez.') : t('Selecciona al menos un archivo.') : null;
  z.falta = falta; z.vacia = !l.length;
  z.replaceChildren(
    h('div', { class: 'cuerpo' },
      h('h2', {}, t('Copiar al computador')),
      h('section', {}, h('h3', {}, t('Unidad')), h('div', { class: 'unidades' }, unidades.map((u) => h('label', { class: 'unidad' },
        h('input', { type: 'radio', name: 'unidad', id: 'u' + u.letra.replace(/\W/g, '_'), checked: u === elegida, onchange: () => ajustar({ raiz: rutaUnidad(u) }) }),
        h('span', { class: 'corta' }, `${u.nombre || t('Disco local')} (${u.letra})`), h('small', {}, t('{0} libres', peso(u.libre))),
        h('span', { class: 'medidor' }, h('i', { class: u.libre / u.total < 0.1 && 'lleno', style: `width:${100 - (u.libre / u.total) * 100}%` }))))),
      especial && h('p', { class: 'suave corta', style: 'padding:6px 10px 0', title: A.raiz }, A.raiz),
      h('button', { class: 'boton texto', id: 'otra', onclick: async () => { const r = await intentar('elegirCarpeta', t('Elige la carpeta de destino')); if (r) ajustar({ raiz: r }); } }, icono('carpeta', 18), t('Elegir otra carpeta'))),
      h('section', { class: 'campos' },
        h('label', {}, h('span', {}, t('Nombre de la carpeta')), h('select', { class: 'campo', id: 'formato', onchange: (e) => (e.target.value ? ajustar({ formato: e.target.value }) : irAjustes('carpetas', true)) },
          N.FORMATOS.map((x) => h('option', { value: x.plantilla, selected: x.plantilla === A.formato }, x.id === 'album' ? t('Un nombre que elijas') : N.carpeta(x.plantilla, contexto(f)).join(SEP()))),
          !fmt && h('option', { value: A.formato, selected: true }, N.carpeta(A.formato, contexto(f)).join(SEP())), h('option', { value: '' }, t('Crear otro formato…')))),
        /\{event[o]?\}/.test(A.formato + A.nombreArchivo) && h('label', {}, h('span', {}, A.formato === '{evento}' ? t('Nombre del álbum') : t('Evento')), h('input', { class: 'campo', id: 'evento', value: S.evento, maxlength: 80, placeholder: t('Ej.: Cumpleaños en la playa'), oninput: (e) => { S.evento = e.target.value; pintarDestino(); } })),
        h('label', {}, h('span', {}, t('Orden por dentro')), h('select', { class: 'campo', id: 'dentro', onchange: (e) => { const o = N.ORDENES.find((x) => x.id === e.target.value); if (o) ajustar({ subVideos: o.subVideos, subImg: o.subImg, subRaw: o.subRaw }); else irAjustes('carpetas', true); } },
          N.ORDENES.map((o) => h('option', { value: o.id, selected: N.ordenDe(A) === o }, t(o.nombre))), h('option', { value: '', selected: !N.ordenDe(A) }, N.ordenDe(A) ? t('Crear otro orden…') : t('A tu medida'))))),
      h('section', {}, h('h3', {}, t('Así va a quedar')), arbol(l, f)),
      h('section', { class: 'campos' },
        h('label', {}, h('span', {}, t('Fotos con RAW y JPG')), h('select', { class: 'campo', id: 'pares', onchange: (e) => ajustar({ pares: e.target.value }) },
          [['ambos', t('Copiar los dos')], ['raw', t('Copiar solo el RAW')], ['jpg', t('Copiar solo el JPG')]].map(([v, x]) => h('option', { value: v, selected: A.pares === v }, x)))),
        h('label', { class: 'casilla' }, h('input', { type: 'checkbox', id: 'pordia', checked: A.fechaCarpeta === 'captura', onchange: (e) => ajustar({ fechaCarpeta: e.target.checked ? 'captura' : 'importacion' }) }), t('Una carpeta por cada día de fotos'))),
      !f.propia && h('label', { class: 'casilla' }, h('input', { type: 'checkbox', id: 'auto', checked: f.auto, onchange: (e) => intentar('ajustarDispositivo', f.id, { auto: e.target.checked }) }), t('Importar solo al conectar este dispositivo'))),
    h('footer', {}, falta && h('p', { class: 'suave' }, falta),
      h('button', { class: 'boton principal', id: 'importar', disabled: !!falta || !!E.trabajando, onclick: () => empezar() }, l.length ? t('Importar {0} ({1})', cuantos(l.length, t('archivo'), t('archivos')), peso(total)) : t('Importar'))));
  z.querySelector('.cuerpo').scrollTop = alto;
  if (foco && z.querySelector('#' + CSS.escape(foco))) { const x = z.querySelector('#' + CSS.escape(foco)); x.focus({ preventScroll: true }); if (x.id === 'evento') x.setSelectionRange(cur, cur); }
}
function arbol(l, f) {
  const A = E.ajustes, filas = [], ctx = contexto(f);
  const rama = (n, x, extra = '', clase = '') => filas.push(h('li', { style: `--n:${n}`, class: clase }, icono('carpeta', 18), h('span', { class: 'corta', title: x }, x), h('span', {}, extra)));
  // Varios días pueden caer en la misma carpeta (un álbum, por ejemplo): se cuentan carpetas, no días.
  const porDia = A.fechaCarpeta === 'captura' && l.length, deDia = new Map(), diaDe = (a) => new Date(a.fecha).setHours(0, 0, 0, 0);
  if (porDia) for (const a of l) if (!deDia.has(diaDe(a))) deDia.set(diaDe(a), N.carpeta(A.formato, { ...ctx, fecha: a.fecha }).join('/'));
  const destinos = [...new Set(deDia.values())];
  const partes = porDia ? destinos[0].split('/') : N.carpeta(A.formato, ctx);
  rama(0, A.raiz || t('Tu unidad'));
  partes.forEach((p, i) => rama(Math.min(i + 1, 3), p));
  const base = Math.min(partes.length + 1, 4), vistos = new Set();
  for (const [tipo, sub] of [['video', N.subcarpeta(A.subVideos, 'videos')], ['img', N.subcarpeta(A.subImg, 'img')], ['raw', N.subcarpeta(A.subRaw, 'img/raw')]]) {
    const k = l.filter((a) => a.tipo === tipo && (!porDia || deDia.get(diaDe(a)) === destinos[0])).length;
    if (!sub.length && k) filas.push(h('li', { style: `--n:${base}`, class: 'final' }, icono(tipo === 'video' ? 'video' : 'foto', 18), h('span', { class: 'corta' }, tipo === 'video' ? t('Videos sueltos') : tipo === 'img' ? t('Fotos sueltas') : t('RAW sueltos')), h('span', {}, num(k))));
    sub.forEach((s, i) => {
      const clave = sub.slice(0, i + 1).join('/'), fin = i === sub.length - 1;
      if (!fin && vistos.has(clave)) return;
      vistos.add(clave); rama(base + i, s, fin ? num(k) : '', fin ? 'final' + (k ? '' : ' cero') : '');
    });
  }
  return h('div', {}, h('ul', { class: 'arbol' }, filas), destinos.length > 1 && h('p', { class: 'suave', style: 'padding-top:8px' }, t('Y {0} según la fecha.', cuantos(destinos.length - 1, t('carpeta más'), t('carpetas más')))));
}

/* ---------- Importación ---------- */
async function empezar(archivos = elegidos()) {
  if (E.trabajando || S.progreso) return avisar(t('Ya hay una importación en curso.'));
  const falta = $('#destino').falta;
  if (falta && (archivos.length === 0 || !$('#destino').vacia)) return avisar(falta);
  if (S.vista !== 'fuente') { S.vista = 'fuente'; pintar(); }
  const l = archivos.map((a) => a.id);
  S.fin = null; S.progreso = { fase: 'preparando', hechos: 0, total: l.length, bytes: 0, bytesTotal: 0, ms: 0 };
  $('#destino').replaceChildren(); pintarDestino();
  try { await pedir('importar', S.fuente, l, S.evento); } catch { S.progreso = null; pintarDestino(); }
}
function diafragma(src, clase) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '-112 -112 224 224'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<defs><clipPath id="aro"><circle r="100"/></clipPath><linearGradient id="hoja" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#35f0e0"/><stop offset="1" stop-color="#1fb5cf"/></linearGradient></defs><g clip-path="url(#aro)"></g><circle r="105" fill="none" stroke="#32286b" stroke-width="5"/><circle id="avance" r="105" fill="none" stroke="#ff7a72" stroke-width="5" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90)"/>';
  for (let i = 0; i < 6; i++) { const p = document.createElementNS(ns, 'polygon'); p.setAttribute('fill', 'url(#hoja)'); p.setAttribute('stroke', '#1a1438'); p.setAttribute('stroke-width', '4'); s.querySelector('g').append(p); }
  return h('div', { class: 'diafragma' }, h('img', { src: src || 'img/zorro.webp', alt: '', class: clase }), s);
}
function abrirHojas(z, x) {
  const r = 6 + 98 * x, L = 230;
  const v = (i) => { const a = (i * Math.PI) / 3 + x * 0.7; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const lejos = (i) => { const [ax, ay] = v(i - 1), [bx, by] = v(i), d = Math.hypot(bx - ax, by - ay); return [bx + ((bx - ax) / d) * L, by + ((by - ay) / d) * L]; };
  z.querySelectorAll('polygon').forEach((p, i) => { p.setAttribute('points', [v(i), lejos(i + 1), lejos(i)].map((q) => q.join()).join(' ')); p.style.display = x >= 1 ? 'none' : ''; });
  const aro = z.querySelector('#avance');
  aro.setAttribute('stroke-dasharray', `${x * 100} 100`); aro.setAttribute('stroke', x >= 1 ? '#35f0e0' : '#ff7a72');
}
function pintarProgreso(z) {
  const p = S.progreso;
  if (!z.querySelector('#cifra')) {
    z.replaceChildren(h('div', { class: 'cuerpo' }, h('h2', {}, t('Copiando al computador')), h('div', { class: 'progreso' }, diafragma('img/zorro.webp', 'zorro'), h('p', { class: 'cifra', id: 'cifra' }), h('p', { id: 'van' }),
      h('dl', { class: 'datos' }, [t('Carpeta'), t('Archivo'), t('Copiado'), t('Velocidad'), t('Falta')].flatMap((x, i) => [h('dt', {}, x), h('dd', { id: 'p' + i })])))),
    h('footer', {}, h('p', { class: 'suave' }, t('No desconectes el dispositivo.')), 
      h('button', { class: 'boton', id: 'verdestino', disabled: true, onclick: () => intentar('abrirDestino') }, icono('carpeta', 18), t('Abrir carpeta')),
      h('button', { class: 'boton texto', onclick: (e) => { e.target.disabled = true; e.target.textContent = t('Cancelando…'); intentar('cancelar'); } }, t('Cancelar'))));
  }
  const x = p.bytesTotal ? Math.min(1, p.bytes / p.bytesTotal) : 0, vel = p.ms > 500 ? p.bytes / (p.ms / 1000) : 0;
  abrirHojas(z, Math.min(x, 0.999));
  if (p.actual && p.actual !== S.enVista && x > 0.02) {
    S.enVista = p.actual;
    const img = z.querySelector('.diafragma img'), n = new Image(), id = p.actual;
    n.onload = () => { if (img.isConnected) { img.className = ''; img.src = n.src; } };
    n.src = `synccam://mini/${id}`;
  }
  z.querySelector('#cifra').textContent = `${Math.floor(x * 100)}%`;
  z.querySelector('#van').textContent = p.fase === 'preparando' ? t('Preparando la copia') : t('{0} de {1}', num(p.hechos), cuantos(p.total, t('archivo'), t('archivos')));
  if (p.carpeta) z.querySelector('#verdestino').disabled = false;
  z.querySelector('#p0').title = p.carpeta || '';
  [p.carpeta ? nombreDe(p.carpeta) : t('Preparando'), p.nombre || '', t('{0} de {1}', peso(p.bytes), peso(p.bytesTotal)), vel ? `${peso(vel)}/s` : t('Calculando'), vel ? tiempo(((p.bytesTotal - p.bytes) / vel) * 1000) : t('Calculando')].forEach((x, i) => { z.querySelector('#p' + i).textContent = x; });
}
const nombreDe = (ruta) => ruta.split(/[\\/]/).filter(Boolean).pop();
function pintarFin(z) {
  const r = S.fin, f = fuente(), por = r.porTipo, mal = r.errores.length;
  const dia = diafragma('img/zorro.webp', 'zorro');
  z.replaceChildren(h('div', { class: 'cuerpo' }, h('div', { class: 'progreso' }, dia,
    h('h2', { style: 'font-size:24px' }, r.cancelado ? t('Importación cancelada') : mal ? t('Terminó con problemas') : r.copiados ? t('Tus archivos están listos') : t('Ya tenías todo copiado')),
    r.cancelado && h('p', { class: 'suave' }, t('Lo que alcanzó a copiarse quedó guardado. Lo demás sigue en el dispositivo.')),
    r.expulsado && h('p', {}, r.lector ? t('Ya puedes sacar la tarjeta.') : t('Dispositivo expulsado. Ya puedes desconectarlo.')),
    r.expulsado === false && h('p', { class: 'suave' }, t('No se pudo expulsar el dispositivo. Usa el botón Expulsar antes de desconectarlo.')),
    h('dl', { class: 'datos' }, r.carpetas.length > 0 && [h('dt', {}, t('Carpeta')), h('dd', { title: r.carpetas.join('\n') }, r.carpetas.length > 1 ? cuantos(r.carpetas.length, t('carpeta'), t('carpetas')) : nombreDe(r.carpetas[0]))], [[t('Fotos'), por.img], [t('RAW'), por.raw], [t('Videos'), por.video], [t('Ya estaban'), r.repetidos]].filter(([, n]) => n).flatMap(([a, n]) => [h('dt', {}, a), h('dd', {}, num(n))]),
      h('dt', {}, t('Copiado')), h('dd', {}, t('{0} en {1}', peso(r.bytes), tiempo(r.ms))), E.ajustes.verificar && r.copiados > 0 && [h('dt', {}, t('Verificación')), h('dd', {}, t('Copias idénticas al original'))]),
    mal > 0 && h('ul', { class: 'errores' }, r.errores.slice(0, 50).map((e) => h('li', {}, h('b', {}, e.nombre), e.motivo))))),
  h('footer', {}, r.carpetas.length > 0 && h('button', { class: 'boton principal', id: 'verdestino', onclick: () => intentar('abrirDestino') }, icono('carpeta', 18), t('Abrir carpeta')),
    f && !f.propia && !r.expulsado && h('button', { class: 'boton', disabled: soltarA(f), onclick: () => extraer(f) }, icono('expulsar', 18), f.lector ? t('Expulsar tarjeta') : t('Expulsar dispositivo')),
    h('button', { class: 'boton texto', onclick: () => { S.fin = null; pintar(); } }, t('Volver'))));
  abrirHojas(dia, r.cancelado ? 0.4 : 1);
}

/* ---------- Visor ---------- */
let V = null;
function abrirVisor(id) { V = { l: todasFichas(), foco: document.activeElement }; V.i = V.l.findIndex((g) => g.some((a) => a.id === id)); if (V.i < 0) { V = null; return; } $('#visor').hidden = false; pintarVisor(); }
// Sin esto el video seguiría abierto y el sistema no dejaría expulsar la cámara.
function soltarVideo() { Z = null; const v = $('#visor video'); if (v) { v.pause(); v.onerror = null; v.removeAttribute('src'); v.load(); } }
function cerrarVisor() { soltarVideo(); const f = V?.foco; V = null; $('#visor').hidden = true; $('#visor').replaceChildren(); f?.isConnected && f.focus(); }
function mover(n) { const i = V.i + n; if (i >= 0 && i < V.l.length) { V.i = i; pintarVisor(); } }
function pintarVisor() {
  soltarVideo();
  const g = V.l[V.i], [a] = g, src = `synccam://media/${a.id}`;
  const falla = () => m.replaceWith(h('p', {}, a.tipo === 'video' ? t('Este formato de video no se reproduce aquí. Ábrelo con tu programa.') : t('No hay vista previa para este archivo. Ábrelo con tu programa.')));
  const m = a.tipo === 'video' ? h('video', { src, controls: true, autoplay: true, onerror: falla, onloadedmetadata: () => { if (!m.videoWidth) falla(); } }) : h('img', { src, alt: a.nombre, onerror: falla });
  const lista = h('dl', { class: 'datos' }, h('dt', {}, t('Fecha')), h('dd', {}, new Date(a.fecha).toLocaleString(I.region(), { dateStyle: 'medium', timeStyle: 'short' })), h('dt', {}, t('Tamaño')), h('dd', {}, peso(g.reduce((s, x) => s + x.tamano, 0))));
  const sel = h('button', { class: 'boton', id: 'vsel', onclick: alternar });
  $('#visor').replaceChildren(
    h('div', { class: 'escena' }, m, h('button', { class: 'lado previo', 'aria-label': t('Anterior'), hidden: V.i === 0, onclick: () => mover(-1) }, icono('izq', 28)), h('button', { class: 'lado proximo', 'aria-label': t('Siguiente'), hidden: V.i === V.l.length - 1, onclick: () => mover(1) }, icono('der', 28))),
    h('div', { class: 'ficha' }, h('div', {}, h('h2', {}, g.length > 1 ? `${a.nombre.replace(/\.[^.]+$/, '')} (RAW + JPG)` : a.nombre), h('p', { class: 'suave' }, t('{0} de {1}', num(V.i + 1), num(V.l.length)))), lista,
      h('div', { class: 'acciones' }, sel, h('button', { class: 'boton', onclick: () => intentar('abrir', a.id) }, t('Abrir con tu programa')), h('button', { class: 'boton', onclick: () => intentar('mostrar', a.id) }, t('Mostrar en su carpeta')), h('button', { class: 'boton', onclick: cerrarVisor }, t('Cerrar')))));
  if (a.tipo !== 'video') m.addEventListener('load', () => { if (m.isConnected) prepararZoom(m.parentElement, m); }, { once: true });
  rotular(); sel.focus();
  synccam.datos(a.id).then((r) => {
    if (!r.ok || V?.l[V.i] !== g) return;
    const d = r.valor, seg = /^\d*\.?\d+$/.test(d.velocidad) ? `${d.velocidad} s` : d.velocidad && `${d.velocidad} s`;
    for (const [x, v] of [[t('Cámara'), d.camara], [t('Lente'), d.lente], [t('Apertura'), a.tipo !== 'video' && d.apertura && `f/${d.apertura}`], [t('Obturación'), a.tipo !== 'video' && seg], [t('ISO'), d.iso], [t('Focal'), d.focal], [t('Dimensiones'), d.ancho && `${d.ancho} × ${d.alto}`], [t('Duración'), a.tipo === 'video' && d.duracion && (/^[\d.]+( s)?$/.test(d.duracion) ? tiempo(parseFloat(d.duracion) * 1000) : d.duracion)], [t('Cuadros'), d.cuadros && t('{0} por segundo', d.cuadros)]]) if (v) lista.append(h('dt', {}, x), h('dd', {}, v));
  });
}
function alternar() { const g = V.l[V.i]; marcar(g, !marcada(g)); rotular(); }
function rotular() { const si = marcada(V.l[V.i]), b = $('#vsel'); b.textContent = si ? t('Quitar de la selección') : t('Seleccionar'); b.classList.toggle('principal', !si); }
/* ---------- Historial ---------- */
function pintarHistorial(c) {
  c.replaceChildren(h('div', { class: 'pagina' }, h('h1', {}, t('Importaciones')),
    S.progreso && h('div', { class: 'registro' }, h('div', {}, h('b', {}, t('Copiando ahora')), h('p', { class: 'suave corta' }, S.progreso.carpeta || t('Preparando'))), h('button', { class: 'boton', disabled: !S.progreso.carpeta, onclick: () => intentar('abrirDestino') }, icono('carpeta', 18), t('Abrir carpeta'))),
    E.importaciones.length ? E.importaciones.map((i) => h('div', { class: 'registro', 'data-importacion': i.id }, h('div', {}, h('b', { class: 'corta' }, i.carpetas[0].split(/[\\/]/).pop()), h('p', { class: 'suave corta', title: i.carpetas[0] }, i.carpetas[0]),
      h('p', { class: 'suave' }, `${i.dispositivo}, ${new Date(i.fecha).toLocaleString(I.region(), { dateStyle: 'medium', timeStyle: 'short' })}`),
      h('p', {}, `${cuantos(i.copiados, t('archivo copiado'), t('archivos copiados'))} (${peso(i.bytes)})${i.repetidos ? t(', {0} ya estaban', num(i.repetidos)) : ''}${i.errores ? t(', {0} con problemas', num(i.errores)) : ''}`)),
    h('button', { class: 'boton', onclick: () => intentar('abrirImportacion', i.id) }, t('Abrir carpeta'))))
      : h('p', { class: 'suave' }, t('Cuando importes algo, aquí vas a encontrar cuándo fue y dónde quedó.'))));
}

/* ---------- Ajustes ---------- */
// Las fichas se guardan en español y se muestran en el idioma elegido.
const FICHAS = ['{AAAA}', '{evento}', '{dispositivo}', '{modelo}'];
const verFormato = (p) => FICHAS.reduce((s, k) => s.replaceAll(k, t(k)), p);
const guardarFormato = (p) => FICHAS.reduce((s, k) => s.replaceAll(I.EN[k], k), p.trim()) || N.FORMATOS[0].plantilla;
// Dibuja en chico cómo se llena la carpeta con ese estilo.
function muestraEstilo(aj, ctx) {
  const filas = [], vistos = new Set(), partes = N.carpeta(aj.formato, ctx);
  const fila = (n, x, que, ic = 'carpeta') => filas.push(h('li', { style: `--n:${n}`, class: que && 'final' }, icono(ic, 16), h('span', { class: 'corta' }, x), que && ic === 'carpeta' && h('span', {}, que)));
  partes.forEach((p, i) => fila(i, p));
  const tipos = [[aj.subVideos, 'videos', t('Videos'), 'video'], [aj.subImg, 'img', 'JPG', 'foto'], [aj.subRaw, 'img/raw', 'RAW', 'foto']];
  for (const [s, r, que, ic] of tipos) {
    const sub = N.subcarpeta(s, r);
    if (!sub.length) fila(partes.length, ic === 'video' ? t('Videos sueltos') : que === 'JPG' ? t('Fotos sueltas') : t('RAW sueltos'), true, ic);
    sub.forEach((x, i) => { const k = sub.slice(0, i + 1).join('/'), fin = i === sub.length - 1; if (!fin && vistos.has(k)) return; vistos.add(k); fila(partes.length + i, x, fin && que); });
  }
  return h('ul', { class: 'arbol' }, filas);
}
function pintarAjustes(c) {
  const A = E.ajustes, arriba = c.querySelector('.pagina')?.scrollTop || 0, foco = document.activeElement?.id;
  const ctx = { ...contexto(fuente()), dispositivo: fuente()?.nombre || t('Sony de viaje'), modelo: 'ILCE-7M4', evento: S.evento || t('Playa') };
  const si = (k, x, s) => h('label', { class: 'opcion' }, h('input', { type: 'checkbox', id: 's-' + k, checked: A[k], onchange: (e) => ajustar({ [k]: e.target.checked }) }), h('span', {}, h('b', {}, x), s && h('small', {}, s)));
  const lista = (k, x, ops, s) => h('label', { class: 'opcion' }, h('span', {}, h('b', {}, x), s && h('small', {}, s)), h('select', { class: 'campo', id: 's-' + k, onchange: (e) => ajustar({ [k]: e.target.value }) }, ops.map(([v, n]) => h('option', { value: v, selected: A[k] === v }, n))));
  const propio = !N.FORMATOS.some((f) => f.plantilla === A.formato);
  const campo = h('input', { class: 'campo', id: 's-formato', value: verFormato(A.formato), 'aria-label': t('Formato propio'), spellcheck: 'false', oninput: () => { muestra.textContent = N.carpeta(campo.value, ctx).join(SEP()); }, onchange: () => ajustar({ formato: guardarFormato(campo.value) }) });
  const muestra = h('b', {}, N.carpeta(A.formato, ctx).join(SEP()));
  const pieza = (ficha, n) => h('button', { class: 'boton', onclick: () => { const p = campo.selectionStart ?? campo.value.length; campo.setRangeText(ficha, p, campo.selectionEnd ?? p, 'end'); campo.dispatchEvent(new Event('input')); ajustar({ formato: guardarFormato(campo.value) }); campo.focus(); } }, n);
  const sub = (k, x) => h('label', {}, h('span', {}, x), h('input', { class: 'campo', id: 's-' + k, value: A[k], spellcheck: 'false', onchange: (e) => ajustar({ [k]: e.target.value.trim() || { subVideos: 'videos', subImg: 'img', subRaw: 'img/raw' }[k] }) }));
  const PESTANAS = [['carpetas', 'carpeta', t('Carpetas')], ['archivos', 'foto', t('Archivos')], ['copia', 'ok', t('Copia')], ['conexion', 'camara', t('Conexión')], ['atajos', 'teclado', t('Atajos')]];
  const p = S.pestana ||= 'carpetas', cambia = S.pintada !== p; S.pintada = p;
  const elegir = (x) => { S.pestana = x; pintarAjustes(c); document.getElementById('p-' + x).focus(); };
  const pestanas = h('div', { class: 'pestanas', role: 'tablist', 'aria-label': t('Ajustes'), onkeydown: (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    e.preventDefault(); e.stopPropagation(); elegir(PESTANAS[(PESTANAS.findIndex(([x]) => x === p) + d + PESTANAS.length) % PESTANAS.length][0]);
  } }, PESTANAS.map(([x, ic, n]) => h('button', { role: 'tab', id: 'p-' + x, 'aria-selected': String(x === p), tabindex: x === p ? 0 : -1, onclick: () => elegir(x) }, icono(ic, 18), n)));
  const seccion = (titulo, ...x) => h('section', { class: 'seccion' }, h('h2', {}, titulo), ...x);
  const CONTENIDO = {
    carpetas: () => [h('section', { class: 'seccion ancha' }, h('h2', {}, t('Estilo de carpetas')),
      h('p', { class: 'suave' }, N.estiloDe(A) ? t('Elige cómo se llama la carpeta y cómo se llena. Abajo puedes cambiar cada parte.') : t('Estás usando tu propia combinación. Elige un estilo para reemplazarla.')),
      h('div', { class: 'estilos' }, N.ESTILOS.map((e) => h('label', { class: 'estilo' }, h('span', { class: 'titulo' }, h('input', { type: 'radio', name: 'estilo', id: 'e-' + e.id, checked: N.estiloDe(A) === e, onchange: () => ajustar({ ...e.aj }) }), h('b', {}, t(e.nombre))), muestraEstilo(e.aj, ctx), h('small', {}, t(e.nota)))))),
      h('details', { class: 'seccion', id: 'fino', open: S.fino || !N.estiloDe(A) ? '' : null, ontoggle: (e) => { S.fino = e.target.open; } }, h('summary', {}, h('b', {}, t('Ajustar a mano')), h('small', {}, t('El nombre, las subcarpetas y la fecha que se usa.'))),
        h('h3', {}, t('Nombre de la carpeta')),
      h('div', { class: 'formatos' }, N.FORMATOS.map((f) => h('label', {}, h('input', { type: 'radio', name: 'fmt', id: 'f-' + f.id, checked: f.plantilla === A.formato, onchange: () => ajustar({ formato: f.plantilla }) }), h('span', { class: 'corta' }, h('b', { class: 'corta' }, N.carpeta(f.plantilla, ctx).join(SEP())), h('small', {}, t(f.nombre)))))),
      h('div', { class: 'campos' }, h('h3', {}, propio ? t('Tu formato, en uso') : t('O arma el tuyo')), campo,
        h('div', { class: 'piezas' }, [[t('{AAAA}'), t('Año')], ['{MM}', t('Mes')], ['{DD}', t('Día')], ['{HH}', t('Hora')], [t('{evento}'), t('Evento')], [t('{dispositivo}'), t('Dispositivo')], [t('{modelo}'), t('Modelo')], ['/', t('Subcarpeta')]].map((p) => pieza(...p))),
        h('p', { class: 'suave' }, t('Va a quedar como '), muestra)),
        h('h3', {}, t('Dónde va cada cosa')), h('div', { class: 'tres' }, sub('subVideos', t('Videos')), sub('subImg', t('Fotos')), sub('subRaw', t('RAW'))), h('p', { class: 'suave' }, t('Escribe un punto para dejar los archivos sueltos en la carpeta principal.')),
        lista('fechaCarpeta', t('Fecha de la carpeta'), [['importacion', t('El día en que importas')], ['captura', t('El día en que se tomó cada foto')]]))],
    archivos: () => [seccion(t('Cómo ver tus archivos'), h('div', {},
      si('agruparPares', t('Juntar RAW y JPG de la misma toma'), t('Se ven como una sola foto y se seleccionan a la vez.')),
      si('omitirProxies', t('Ocultar los proxies de video'), t('Son las copias livianas que algunas Sony guardan junto a cada clip.')),
      lista('orden', t('Orden'), [['nuevas', t('Primero lo más nuevo')], ['antiguas', t('Primero lo más antiguo')]]),
      lista('alLeer', t('Al leer un dispositivo'), [['nuevos', t('Seleccionar lo que falta importar')], ['nada', t('No seleccionar nada')]]))),
    seccion(t('Al copiarlos'), h('div', {}, lista('nombreArchivo', t('Nombre de los archivos'), N.ARCHIVOS.map((x) => [x.plantilla, N.archivo(x.plantilla, ctx, 'DSC01234.ARW')])),
      lista('pares', t('Fotos con RAW y JPG'), [['ambos', t('Copiar los dos')], ['raw', t('Copiar solo el RAW')], ['jpg', t('Copiar solo el JPG')]])))],
    copia: () => [seccion(t('Seguridad'), h('p', { class: 'suave' }, t('SyncCam nunca borra ni cambia nada en tu cámara, y nunca sobrescribe un archivo tuyo.')),
      h('div', {}, si('verificar', t('Verificar cada copia'), t('Compara el contenido con el original antes de darla por buena.')),
        h('div', { class: 'opcion' }, h('span', {}, h('b', {}, t('Segunda copia')), h('small', {}, A.respaldo || t('Guarda lo mismo en otro disco, por si uno falla.'))),
          A.respaldo && h('button', { class: 'boton texto', onclick: () => ajustar({ respaldo: null }) }, t('Quitar')),
          h('button', { class: 'boton', onclick: async () => { const r = await intentar('elegirCarpeta', t('Elige dónde guardar la segunda copia')); if (r) ajustar({ respaldo: r }); } }, A.respaldo ? t('Cambiar') : t('Elegir carpeta'))),
        si('despierto', t('Mantener el equipo despierto mientras copia')))),
    seccion(t('Al terminar'), h('div', {}, si('abrirAlTerminar', t('Abrir la carpeta al terminar')), si('expulsarAlTerminar', t('Expulsar el dispositivo al terminar')), si('sonido', t('Avisar con un sonido al terminar'))))],
    conexion: () => [seccion(t('Al conectar'), h('div', {}, lista('alConectar', t('Cuando conectes un dispositivo'), [['mostrar', t('Abrir SyncCam y mostrar los archivos')], ['avisar', t('Solo avisarme')], ['nada', t('No hacer nada')]]))),
      seccion(t('Con el computador'), h('div', {}, si('iniciarConWindows', t('Iniciar con el computador'), t('Queda junto al reloj, atenta a tu cámara.')), si('bandeja', t('Seguir atenta al cerrar la ventana'))))],
    atajos: () => [seccionAtajos()],
  };
  c.replaceChildren(h('div', { class: 'fijo' }, h('div', { class: 'titular' }, h('h1', {}, t('Ajustes')), h('span', { class: 'suave' }, `SyncCam ${E.version}`)), pestanas), h('div', { class: 'pagina', role: 'tabpanel', 'aria-labelledby': 'p-' + p }, CONTENIDO[p]()));
  c.querySelector('.pagina').scrollTop = cambia ? 0 : arriba;
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
}

/* ---------- Barra superior ---------- */
function pintarBarra() {
  document.documentElement.lang = I.actual();
  $('#lateral').setAttribute('aria-label', t('Dispositivos')); $('#destino').setAttribute('aria-label', t('Destino')); $('#visor').setAttribute('aria-label', t('Vista del archivo'));
  const es = I.actual() === 'es';
  $('#barra').replaceChildren(
    h('button', { class: 'idioma', title: t('Cambiar idioma a inglés'), 'aria-label': t('Cambiar idioma a inglés'), onclick: () => cambiarIdioma(es ? 'en' : 'es') }, h('span', { 'data-si': !es }, 'EN'), h('span', { 'data-si': es }, 'ES')),
    h('button', { class: 'salir', title: t('Salir de SyncCam'), 'aria-label': t('Salir de SyncCam'), onclick: preguntarSalir }, icono('salir', 18)));
}
async function cambiarIdioma(i) {
  document.body.append(h('div', { class: 'cargando', role: 'status' }, h('img', { src: 'img/cabeza.png', alt: '' }), h('i'), h('p', {}, t('Cambiando idioma'))));
  sessionStorage.setItem('fuente', S.fuente || '');
  await new Promise((ok) => setTimeout(ok, 700)); // que el giro se alcance a ver
  await intentar('cambiarIdioma', i);
}
function preguntarSalir() {
  const d = h('dialog', { 'aria-labelledby': 'salir-t', onclose: () => d.remove() }, h('img', { src: 'img/cabeza.png', alt: '' }), h('h2', { id: 'salir-t' }, t('¿Salir de SyncCam?')),
    h('p', {}, E.trabajando ? t('Hay una importación en curso y se va a cancelar. Lo que ya se copió queda guardado.') : t('No reconocerá tu cámara hasta que la abras otra vez.')),
    h('div', {}, h('button', { class: 'boton', onclick: () => d.close() }, t('Cancelar')), h('button', { class: 'boton principal', id: 'salir-ok', onclick: () => intentar('salir') }, t('Salir'))));
  document.body.append(d); d.showModal();
}

// Dos notas suaves, hechas aquí mismo para no cargar un archivo de audio.
function sonar(bien) {
  const c = new AudioContext(), v = c.createGain(); v.connect(c.destination);
  v.gain.setValueAtTime(0.0001, c.currentTime); v.gain.exponentialRampToValueAtTime(0.12, c.currentTime + 0.03); v.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.7);
  (bien ? [659, 988] : [392, 330]).forEach((f, i) => { const o = c.createOscillator(); o.frequency.value = f; o.connect(v); o.start(c.currentTime + i * 0.13); o.stop(c.currentTime + 0.75); });
  setTimeout(() => c.close(), 1200);
}

/* ---------- Arranque ---------- */
function pintar() { pintarLateral(); pintarCentro(); pintarDestino(); }
synccam.en('estado', (e) => {
  const antes = E; E = e;
  if (!antes) return;
  for (const id of S.datos.keys()) if (!e.fuentes.some((f) => f.id === id) && !S.progreso) S.datos.delete(id);
  // Mientras se suelta un equipo, que desaparezca de la lista no cambia lo que se ve.
  if (S.soltar?.fase === 'listo' && e.fuentes.some((f) => f.id === S.soltar.id) && !antes.fuentes.some((f) => f.id === S.soltar.id)) { S.soltar = null; return abrirFuente(S.fuente || e.fuentes[0].id, true); }
  if (mirandoSoltar() && !['ocupado', 'elegir'].includes(S.soltar.fase)) { pintarLateral(); pintarDestino(); return; }
  if (['ocupado', 'elegir'].includes(S.soltar?.fase) && !e.fuentes.some((f) => f.id === S.soltar.id)) S.soltar = null;
  const f = fuente();
  if (!f && S.vista === 'equipo') S.vista = 'fuente';
  if (antes.ajustes.omitirProxies !== e.ajustes.omitirProxies) {
    for (const d of S.datos.values()) d.firma = '';
    if (f && !f.ausente && !S.progreso && S.datos.has(f.id)) leer(f);
  }
  if (['agruparPares', 'orden'].some((k) => antes.ajustes[k] !== e.ajustes[k])) document.querySelector('#centro').dataset.firma = '';
  if (!f && !S.progreso && !S.fin) { S.fuente = null; if (V) cerrarVisor(); if (e.fuentes[0] && !e.fuentes[0].ausente && S.vista === 'fuente') return abrirFuente(e.fuentes[0].id); }
  else if (f && !f.ausente && S.datos.has(f.id) && S.datos.get(f.id).firma !== firma(f) && !S.progreso) return abrirFuente(f.id);
  pintarLateral(); pintarDestino();
  if ($('#extraer')) $('#extraer').disabled = e.trabajando === S.fuente;
  const g = antes.fuentes.find((x) => x.id === f?.id);
  if (S.vista !== 'fuente' || !f || g?.nombre !== f.nombre || ['agruparPares', 'orden'].some((k) => antes.ajustes[k] !== e.ajustes[k])) pintarCentro();
});
synccam.en('enfocar', (id) => { if (!S.progreso && E?.fuentes.some((f) => f.id === id)) abrirFuente(id); });
synccam.en('escaneo', ({ id, n }) => { const d = S.datos.get(id); if (d?.leyendo != null) { d.leyendo = n; const p = $('#leyendo'); if (S.fuente === id && p) p.textContent = t('{0} encontrados', num(n)); } });
synccam.en('progreso', (p) => {
  const cambio = !p !== !S.progreso || p?.carpeta !== S.progreso?.carpeta;
  S.progreso = p; if (p) S.fin = null;
  if (S.vista === 'fuente') pintarDestino(); else if (S.vista === 'historial' && cambio) pintarCentro();
});
synccam.en('fin', (r) => {
  S.progreso = null; S.enVista = null; S.fin = r;
  if (E.ajustes.sonido && !r.cancelado) sonar(r.errores.length === 0);
  const ids = new Set(r.importados), d = S.datos.get(r.fuente);
  if (d && r.anterior) d.anterior = r.anterior;
  for (const a of d?.archivos || []) if (ids.has(a.id)) { a.importado = true; S.sel.delete(a.id); }
  pintar();
});
