'use strict';
/* Menú de clic derecho: se abre con la esquina justo en el puntero. */
let menu = null;
function cerrarMenu(devolver) {
  if (!menu) return;
  const m = menu; menu = null; m.nodo.remove();
  document.querySelector('[data-menu]')?.removeAttribute('data-menu');
  if (devolver && m.foco?.isConnected) m.foco.focus({ preventScroll: true });
}
// items: { texto, icono, atajo, hacer, marca, apagado } o null para una línea.
function abrirMenu(x, y, items, { titulo, origen, teclado } = {}) {
  cerrarMenu();
  const lista = items.filter((i, n, l) => i !== false && !(i === null && (n === 0 || !l.slice(n + 1).some(Boolean))));
  const nodo = h('div', { class: 'menu', role: 'menu', tabindex: -1, 'aria-label': titulo || t('Acciones') }, titulo && h('p', { class: 'corta' }, titulo),
    lista.map((i) => (i === null ? h('hr') : h('button', { role: i.marca == null ? 'menuitem' : 'menuitemcheckbox', 'aria-checked': i.marca == null ? null : String(!!i.marca), disabled: !!i.apagado, tabindex: -1, onclick: () => { cerrarMenu(true); i.hacer(); } },
      h('span', { class: 'ic' }, i.marca ? icono('ok', 16) : i.icono && icono(i.icono, 16)), h('span', {}, i.texto), i.atajo && h('kbd', {}, combo(i.atajo))))));
  menu = { nodo, foco: document.activeElement };
  document.body.append(nodo);
  origen?.setAttribute('data-menu', '');
  // Si no cabe hacia abajo o a la derecha, se abre hacia el otro lado desde el mismo punto.
  const { offsetWidth: an, offsetHeight: al } = nodo, W = innerWidth, H = innerHeight;
  const izq = x + an > W - 4 ? Math.max(4, x - an) : x, arr = y + al > H - 4 ? (y - al >= 4 ? y - al : Math.max(4, H - al - 4)) : y;
  nodo.style.left = `${izq}px`; nodo.style.top = `${arr}px`;
  nodo.style.transformOrigin = `${x - izq}px ${y - arr}px`;
  if (teclado) nodo.querySelector('button:not(:disabled)')?.focus(); else nodo.focus({ preventScroll: true });
}
function teclaMenu(e) {
  const b = [...menu.nodo.querySelectorAll('button:not(:disabled)')], i = b.indexOf(document.activeElement);
  if (e.key === 'Escape' || e.key === 'Tab') cerrarMenu(true);
  else if (e.key === 'ArrowDown') b[(i + 1) % b.length].focus();
  else if (e.key === 'ArrowUp') b[(i <= 0 ? b.length : i) - 1].focus();
  else if (e.key === 'Home') b[0].focus(); else if (e.key === 'End') b.at(-1).focus();
  else if (e.key === 'Enter' || e.key === ' ') { if (i >= 0) b[i].click(); }
  else return;
  e.preventDefault();
}
addEventListener('pointerdown', (e) => { if (menu && !menu.nodo.contains(e.target)) cerrarMenu(); }, true);
addEventListener('blur', () => cerrarMenu()); addEventListener('resize', () => cerrarMenu());
addEventListener('wheel', () => cerrarMenu(), { passive: true });

const ids = (l) => l.map((a) => a.id);
async function marcarImportado(l, si) {
  await intentar('marcar', ids(l), si);
  for (const a of l) { a.importado = si; if (si) S.sel.delete(a.id); }
  pintar();
}
const copiar = async (l, que) => { await pedir('copiarTexto', ids(l), que).then(() => avisar(t('Copiado al portapapeles')), () => {}); };

function menuFoto(g) {
  // Sobre algo seleccionado, importar y marcar valen también para toda la selección.
  const sel = visibles().filter((a) => S.sel.has(a.id)), varios = marcada(g) && sel.length > g.length;
  const l = varios ? sel : g, [a] = g, n = N.filtrarPares(l, E.ajustes.pares).length, mtp = fuente()?.clase === 'mtp';
  const dia = grupos.find((x) => x.fichas.some((f) => f[0].id === a.id));
  return [
    !V && { texto: a.tipo === 'video' ? t('Reproducir') : t('Ver en grande'), icono: a.tipo === 'video' ? 'video' : 'foto', atajo: 'Enter', hacer: () => abrirVisor(a.id) },
    { texto: t('Abrir con tu programa'), icono: 'abrir', hacer: () => intentar('abrir', a.id) },
    !mtp && { texto: t('Mostrar en su carpeta'), icono: 'carpeta', hacer: () => intentar('mostrar', a.id) },
    a.importado && { texto: t('Mostrar la copia en el computador'), icono: 'disco', hacer: () => intentar('mostrarCopia', a.id) },
    null,
    varios && { texto: t('Importar solo este'), icono: 'bajar', apagado: !!E.trabajando, hacer: () => { if (V) cerrarVisor(); empezar(N.filtrarPares(g, E.ajustes.pares)); } },
    { texto: t('Importar {0}', cuantos(n, t('archivo'), t('archivos'))), icono: 'bajar', apagado: !!E.trabajando, hacer: () => { if (V) cerrarVisor(); empezar(N.filtrarPares(l, E.ajustes.pares)); } },
    { texto: varios ? t('Marcar {0} como ya importados', num(l.length)) : l.every((x) => x.importado) ? t('Marcar como no importado') : t('Marcar como ya importado'), icono: 'ok', hacer: () => { const si = varios || !l.every((x) => x.importado); if (V) cerrarVisor(); marcarImportado(l, si); } },
    null,
    { texto: marcada(g) ? t('Quitar de la selección') : t('Seleccionar'), icono: 'caja', atajo: 'Space', hacer: () => { marcar(g, !marcada(g)); if (V) rotular(); } },
    !V && { texto: t('Seleccionar solo este'), hacer: () => { marcar(visibles(), false); marcar(g, true); } },
    !V && dia && { texto: t('Seleccionar todo el día'), icono: 'dia', hacer: () => marcar(dia.l, true) },
    null,
    a.tipo !== 'video' && { texto: t('Copiar imagen'), icono: 'copiar', hacer: () => pedir('copiarImagen', a.id).then(() => avisar(t('Copiado al portapapeles')), () => {}) },
    { texto: t('Copiar nombre'), hacer: () => copiar(g, 'nombre') },
    !mtp && { texto: t('Copiar ruta'), hacer: () => copiar(g, 'ruta') },
  ];
}
function menuDia(g) {
  const nuevas = g.l.filter((a) => !a.importado);
  return [
    { texto: t('Seleccionar todo el día'), icono: 'dia', hacer: () => marcar(g.l, true) },
    { texto: t('Quitar el día de la selección'), hacer: () => marcar(g.l, false) },
    { texto: t('Seleccionar solo este día'), hacer: () => { marcar(visibles(), false); marcar(g.l, true); } },
    null,
    { texto: t('Importar lo nuevo de este día'), icono: 'bajar', apagado: !nuevas.length || !!E.trabajando, hacer: () => empezar(N.filtrarPares(nuevas, E.ajustes.pares)) },
  ];
}
function menuVista() {
  const A = E.ajustes, vis = visibles();
  return [
    { texto: t('Seleccionar todo'), icono: 'caja', atajo: 'Mod+A', hacer: () => marcar(vis, true) },
    { texto: t('No seleccionar nada'), atajo: 'Mod+D', hacer: () => marcar(vis, false) },
    { texto: t('Invertir la selección'), atajo: 'Mod+I', hacer: invertir },
    null,
    { texto: t('Solo sin importar'), marca: S.nuevas, atajo: 'N', hacer: () => { S.nuevas = !S.nuevas; pintar(); } },
    { texto: t('Juntar RAW y JPG'), marca: A.agruparPares, atajo: 'G', hacer: () => ajustar({ agruparPares: !A.agruparPares }) },
    { texto: t('Primero lo más antiguo'), marca: A.orden === 'antiguas', hacer: () => ajustar({ orden: A.orden === 'antiguas' ? 'nuevas' : 'antiguas' }) },
    null,
    { texto: t('Leer de nuevo'), icono: 'recargar', atajo: 'F5', hacer: () => abrirFuente(S.fuente, true) },
    { texto: t('Detalles del equipo'), icono: 'info', atajo: 'D', apagado: fuente()?.clase === 'mtp', hacer: () => ir('equipo') },
  ];
}
function menuEquipo(f) {
  const d = S.datos.get(f.id), nuevas = d?.archivos?.filter((a) => !a.importado) || [], aqui = async (fn) => { await abrirFuente(f.id); fn(); };
  return [
    { texto: t('Ver archivos'), icono: 'foto', hacer: () => abrirFuente(f.id) },
    f.clase !== 'mtp' && { texto: t('Detalles del equipo'), icono: 'info', apagado: f.ausente, hacer: () => aqui(() => ir('equipo')) },
    ...(f.clase === 'mtp' ? [] : f.tarjetas.map((c) => ({ texto: f.tarjetas.length > 1 ? t(MAC() ? 'Abrir {0} en Finder' : 'Abrir {0} en el explorador', c.letra || c.nombre) : t(MAC() ? 'Abrir en Finder' : 'Abrir en el explorador'), icono: 'carpeta', apagado: f.ausente, hacer: () => intentar('abrirTarjeta', f.id, c.id) }))),
    null,
    { texto: t('Importar lo nuevo'), icono: 'bajar', apagado: !nuevas.length || !!E.trabajando, hacer: () => aqui(() => empezar(N.filtrarPares(nuevas, E.ajustes.pares))) },
    !f.propia && { texto: t('Importar solo al conectar'), marca: f.auto, hacer: () => intentar('ajustarDispositivo', f.id, { auto: !f.auto }) },
    null,
    { texto: t('Leer de nuevo'), icono: 'recargar', apagado: f.ausente, hacer: () => abrirFuente(f.id, true) },
    !f.propia && { texto: t('Cambiar nombre'), icono: 'lapiz', hacer: () => aqui(() => $('#renombrar')?.click()) },
    f.propia ? { texto: t('Quitar de la lista'), icono: 'x', hacer: () => intentar('quitarFuente', f.id) } : { texto: t('Expulsar de forma segura'), icono: 'expulsar', apagado: E.trabajando === f.id, hacer: () => extraer(f) },
  ];
}
document.addEventListener('contextmenu', (e) => {
  if (e.target.closest('input:not([type=checkbox]):not([type=radio]):not([type=range]), dialog, .cargando')) return; // campos de texto: menú del sistema
  e.preventDefault();
  if (menu?.nodo.contains(e.target)) return;
  // Con el teclado (tecla Menú o Mayús+F10) no hay puntero: se abre sobre el elemento enfocado.
  const teclado = e.button !== 2 && !e.ctrlKey, r = e.target.getBoundingClientRect();
  const x = teclado ? r.left + Math.min(24, r.width / 2) : e.clientX, y = teclado ? r.top + Math.min(24, r.height / 2) : e.clientY;
  const en = (sel) => e.target.closest(sel);
  let el, items, titulo;
  if (V) { if (!en('.escena')) return; items = menuFoto(V.l[V.i]); titulo = V.l[V.i][0].nombre; }
  else if ((el = en('.foto'))) { items = menuFoto(el.fotos); titulo = el.querySelector('p').textContent; }
  else if ((el = en('.cabeza-dia'))) { const g = el.closest('.dia').grupo; items = menuDia(g); titulo = dia(g.l[0].fecha); }
  else if ((el = en('[data-equipo]'))) { const f = E.fuentes.find((z) => z.id === el.dataset.equipo); if (!f) return; items = menuEquipo(f); titulo = f.nombre; }
  else if ((el = en('[data-importacion]'))) { const id = el.dataset.importacion; items = [{ texto: t('Abrir carpeta'), icono: 'carpeta', hacer: () => intentar('abrirImportacion', id) }]; }
  else if (en('.titulo, .equipo') && fuente()) { items = menuEquipo(fuente()); titulo = fuente().nombre; }
  else if (en('#centro') && S.vista === 'fuente' && datos()?.archivos?.length) items = menuVista();
  else return;
  abrirMenu(x, y, items, { titulo, origen: el, teclado });
});
