'use strict';
/* Atajos de teclado. Esta tabla manda: de aquí salen las teclas, los menús y el mapa de Ajustes. */
function invertir() { const v = visibles(), si = v.filter((a) => !S.sel.has(a.id)); marcar(v, false); marcar(si, true); }
const tamanoMini = (d) => { const n = Math.max(110, Math.min(340, E.ajustes.tamano + d)); E.ajustes.tamano = n; const r = $('.barra input[type=range]'); if (r) r.value = n; acomodar(); clearTimeout(tamanoMini.r); tamanoMini.r = setTimeout(() => ajustar({ tamano: n }), 300); };
const filtrar = (x) => { if (x && !datos().archivos.some((a) => a.tipo === x && (!S.tarjeta || a.tarjeta === S.tarjeta))) return; S.tipo = x; pintar(); };
const fichaEn = () => document.activeElement?.closest?.('.foto');
const enArchivos = () => S.vista === 'fuente' && !V && !!datos()?.archivos?.length;
const hayEquipo = () => !!fuente() && !V;

function moverFoco(dx, dy) {
  const todas = [...document.querySelectorAll('.foto')], act = fichaEn();
  if (!act) return todas[0]?.querySelector('.ver').focus();
  let sig;
  if (dx) sig = todas[todas.indexOf(act) + dx];
  else {
    const r = act.getBoundingClientRect(); let mejor = Infinity;
    for (const f of todas) {
      const q = f.getBoundingClientRect(), v = (q.top - r.top) * dy;
      if (v < r.height / 2) continue;
      const costo = v * 4 + Math.abs(q.left - r.left);
      if (costo < mejor) { mejor = costo; sig = f; }
    }
  }
  if (sig) { sig.querySelector('.ver').focus({ preventScroll: true }); sig.scrollIntoView({ block: 'nearest' }); }
}

const hayDestino = () => !V && !!(S.progreso ? S.progreso.carpeta : E.importaciones.length);

const ATAJOS = [
  { g: 'archivos', k: 'Space', n: 'Seleccionar o quitar', si: () => V || fichaEn(), f: () => { if (V) alternar(); else { const x = fichaEn(); marcar(x.fotos, !marcada(x.fotos)); } } },
  { g: 'archivos', k: 'Enter', n: 'Ver en grande', si: fichaEn, f: () => abrirVisor(fichaEn().dataset.id) },
  { g: 'archivos', k: 'ArrowLeft', n: 'Anterior', si: () => V || enArchivos(), f: () => (V ? mover(-1) : moverFoco(-1, 0)) },
  { g: 'archivos', k: 'ArrowRight', n: 'Siguiente', si: () => V || enArchivos(), f: () => (V ? mover(1) : moverFoco(1, 0)) },
  { g: 'archivos', k: 'ArrowUp', n: 'Fila de arriba', si: enArchivos, f: () => moverFoco(0, -1) },
  { g: 'archivos', k: 'ArrowDown', n: 'Fila de abajo', si: enArchivos, f: () => moverFoco(0, 1) },
  { g: 'archivos', k: 'Mod+A', n: 'Seleccionar todo', si: enArchivos, f: () => marcar(visibles(), true) },
  { g: 'archivos', k: 'Mod+D', n: 'No seleccionar nada', si: enArchivos, f: () => marcar(visibles(), false) },
  { g: 'archivos', k: 'Mod+I', n: 'Invertir la selección', si: enArchivos, f: invertir },
  { g: 'vista', k: '1', n: 'Ver todo', si: enArchivos, f: () => filtrar(null) },
  { g: 'vista', k: '2', n: 'Ver solo fotos', si: enArchivos, f: () => filtrar('img') },
  { g: 'vista', k: '3', n: 'Ver solo RAW', si: enArchivos, f: () => filtrar('raw') },
  { g: 'vista', k: '4', n: 'Ver solo videos', si: enArchivos, f: () => filtrar('video') },
  { g: 'vista', k: 'N', n: 'Solo sin importar', si: enArchivos, f: () => { S.nuevas = !S.nuevas; pintar(); } },
  { g: 'vista', k: 'G', n: 'Juntar RAW y JPG', si: enArchivos, f: () => ajustar({ agruparPares: !E.ajustes.agruparPares }) },
  { g: 'vista', k: '+', n: 'Miniaturas más grandes', si: enArchivos, f: () => tamanoMini(30) },
  { g: 'vista', k: '-', n: 'Miniaturas más chicas', si: enArchivos, f: () => tamanoMini(-30) },
  { g: 'visor', k: '+', n: 'Acercar la foto', si: () => Z, f: () => Z.paso(1.4) },
  { g: 'visor', k: '-', n: 'Alejar la foto', si: () => Z, f: () => Z.paso(1 / 1.4) },
  { g: 'visor', k: '0', n: 'Ver la foto entera', si: () => Z, f: () => Z.ajustar() },
  { g: 'equipo', k: 'Mod+Enter', n: 'Importar', si: enArchivos, f: () => empezar() },
  { g: 'equipo', k: 'C', n: 'Abrir la carpeta de la copia', si: hayDestino, f: () => intentar('abrirDestino') },
  { g: 'equipo', k: 'Mod+E', n: 'Extraer de forma segura', si: hayEquipo, f: () => extraer(fuente()) },
  { g: 'equipo', k: 'F5', n: 'Leer de nuevo', si: hayEquipo, f: () => abrirFuente(S.fuente, true) },
  { g: 'equipo', k: 'D', n: 'Detalles del equipo', si: hayEquipo, f: () => { if (fuente().clase !== 'mtp' && !fuente().ausente) ir(S.vista === 'equipo' ? 'fuente' : 'equipo'); } },
  { g: 'equipo', k: 'Mod+O', n: 'Abrir una carpeta', si: () => !V, f: () => agregar() },
  { g: 'equipo', k: 'Mod+H', mac: 'Mod+Y', n: 'Importaciones', si: () => !V, f: () => ir('historial') },
  { g: 'equipo', k: 'Mod+,', n: 'Ajustes', si: () => !V, f: () => ir('ajustes') },
  { g: 'equipo', k: 'F1', n: 'Mapa de atajos', si: () => !V, f: () => { ir('ajustes'); $('#atajos').scrollIntoView({ block: 'start' }); } },
  { g: 'equipo', k: 'Escape', n: 'Cerrar o volver', si: () => V || S.vista !== 'fuente', f: () => { if (V) cerrarVisor(); else ir('fuente'); } },
];
const teclaDe = (a) => (MAC() && a.mac) || a.k;
const NOMBRES = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Escape: 'Esc' };
const nombreTecla = (k) => (k === 'Space' ? t('Espacio') : k === 'Mod' ? (MAC() ? '⌘' : 'Ctrl') : NOMBRES[k] || k);
const combo = (k) => k.split(/\+(?=.)/).map(nombreTecla).join(MAC() ? ' ' : '+');
const combinacion = (e) => ((MAC() ? e.metaKey : e.ctrlKey) ? 'Mod+' : '') + (e.key === ' ' ? 'Space' : e.key === '=' ? '+' : e.key === '_' ? '-' : e.key.length === 1 ? e.key.toUpperCase() : e.key);

document.addEventListener('keydown', (e) => {
  if (!E || $('dialog') || $('.cargando')) return;
  if (menu) return teclaMenu(e);
  const el = e.target;
  if (V && e.key === 'Tab') {
    const b = [...$('#visor').querySelectorAll('button:not([hidden]),video')], i = b.indexOf(document.activeElement);
    e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); return;
  }
  if (e.altKey || (e.shiftKey && e.key.length > 1)) return;
  const c = combinacion(e), escribe = el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range])');
  if (escribe || el.matches('select')) { if (!/^(Mod\+(Enter|E|O|H|Y|,)|F\d)$/.test(c)) return; }
  if (el.matches('input[type=range]') && /^Arrow/.test(c)) return;
  if (el.matches('input[type=radio]') && /^(Arrow|Space)/.test(c)) return;
  if (el.tagName === 'VIDEO' && c !== 'Escape') return;
  // Enter y Espacio siguen siendo de los botones, salvo en una ficha o en la foto abierta.
  if ((c === 'Enter' || c === 'Space') && el.matches('button, input') && !(el.matches('.foto .ver') || (V && c === 'Space' && el.id === 'vsel'))) return;
  const a = ATAJOS.find((x) => teclaDe(x) === c && (!x.si || x.si()));
  if (!a) return;
  e.preventDefault();
  if (e.repeat && !/^Arrow|^[+-]$/.test(c)) return;
  a.f();
});

/* Mapa: un teclado donde se encienden las teclas que hacen algo. */
const TECLADO = [
  ['Escape', 'F1', 'F5'],
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '+'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Enter'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', 'ArrowUp'],
  ['Mod', 'Space', 'ArrowLeft', 'ArrowDown', 'ArrowRight'],
];
function seccionAtajos() {
  const de = (k) => ATAJOS.filter((a) => teclaDe(a).split(/\+(?=.)/).at(-1) === k);
  const leyenda = h('p', { class: 'leyenda', role: 'status' }, t('Pasa el cursor por una tecla encendida para ver qué hace.'));
  const encender = (a, si) => { for (const k of teclaDe(a).split(/\+(?=.)/)) mapa.querySelector(`[data-tecla="${CSS.escape(k)}"]`)?.toggleAttribute('data-viva', si); };
  const mostrar = (l) => { leyenda.replaceChildren(...l.flatMap((a) => [h('kbd', {}, combo(teclaDe(a))), h('span', {}, t(a.n))])); };
  const mapa = h('div', { class: 'teclado' }, TECLADO.map((fila) => h('div', {}, fila.map((k) => {
    const l = de(k), solo = k === 'Mod' || l.length;
    const x = h(l.length ? 'button' : 'span', { class: 'tecla', 'data-tecla': k, 'data-si': !!solo, 'data-grupo': l[0]?.g, 'aria-label': l.length ? l.map((a) => `${combo(teclaDe(a))}: ${t(a.n)}`).join('. ') : null }, nombreTecla(k));
    if (l.length) { const ver = () => { mostrar(l); l.forEach((a) => encender(a, true)); }, no = () => l.forEach((a) => encender(a, false)); x.onmouseenter = ver; x.onfocus = ver; x.onmouseleave = no; x.onblur = no; }
    return x;
  }))));
  const grupo = (g, titulo) => h('div', { 'data-grupo': g }, h('h3', {}, titulo), h('ul', {}, ATAJOS.filter((a) => a.g === g).map((a) => {
    const f = h('li', {}, h('span', {}, t(a.n)), h('kbd', {}, combo(teclaDe(a)))); f.onmouseenter = () => encender(a, true); f.onmouseleave = () => encender(a, false); return f;
  })));
  return h('section', { class: 'seccion atajos', id: 'atajos' }, h('h2', {}, t('Atajos de teclado')), mapa, leyenda,
    h('div', { class: 'grupos' }, grupo('archivos', t('Archivos')), grupo('vista', t('Vista')), grupo('visor', t('Foto abierta')), grupo('equipo', t('Equipo y app'))));
}
