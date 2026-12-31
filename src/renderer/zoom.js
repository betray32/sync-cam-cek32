'use strict';
/* Zoom del visor: rueda hacia el puntero, arrastre, minimapa y porcentaje.
   100% es un píxel de la foto por cada píxel de la pantalla. */
let Z = null;
function prepararZoom(escena, img) {
  const total = () => (img.clientWidth / img.naturalWidth) * devicePixelRatio; // porcentaje cuando cabe entera
  const z = { k: 1, x: 0, y: 0 };
  const cifra = h('button', { class: 'porcentaje', title: t('Cambiar entre tamaño real y ajustar a la ventana'), onclick: () => z.alternar() });
  const menos = h('button', { 'aria-label': t('Alejar la foto'), title: t('Alejar la foto'), onclick: () => z.paso(1 / 1.4) }, '−');
  const mas = h('button', { 'aria-label': t('Acercar la foto'), title: t('Acercar la foto'), onclick: () => z.paso(1.4) }, '+');
  const marco = h('i'), mapa = h('div', { class: 'minimapa', hidden: true, 'aria-hidden': 'true' }, h('img', { src: img.src, alt: '', draggable: 'false' }), marco);
  escena.append(h('div', { class: 'zoom', role: 'group', 'aria-label': t('Zoom') }, menos, cifra, mas), mapa);

  const medidas = () => ({ W: escena.clientWidth, H: escena.clientHeight, w: img.clientWidth, h: img.clientHeight, cx: img.offsetLeft + img.clientWidth / 2, cy: img.offsetTop + img.clientHeight / 2 });
  const maximo = () => Math.max(4, 8 / total());
  // Si es más grande que la ventana la cubre entera, y si es más chica nunca se sale de ella.
  const dentro = (v, lado, L, c) => { const p = lado / 2 - c, q = L - lado / 2 - c; return Math.max(Math.min(p, q), Math.min(Math.max(p, q), v)); };
  const pintarZ = (suave) => {
    const m = medidas(); if (!m.w) return;
    const w = m.w * z.k, a = m.h * z.k;
    z.x = dentro(z.x, w, m.W, m.cx); z.y = dentro(z.y, a, m.H, m.cy);
    // En movimiento la tarjeta gráfica escala lo ya dibujado; al parar se redibuja nítida.
    escena.toggleAttribute('data-mueve', true); clearTimeout(z.quieta); z.quieta = setTimeout(() => escena.removeAttribute('data-mueve'), 180);
    escena.toggleAttribute('data-suave', !!suave); escena.toggleAttribute('data-cerca', z.k > 1);
    img.style.transform = `translate(${z.x}px, ${z.y}px) scale(${z.k})`;
    cifra.textContent = `${num(Math.round(total() * z.k * 100))}%`;
    menos.disabled = z.k <= 1; mas.disabled = z.k >= maximo() * 0.999;
    mapa.hidden = z.k <= 1;
    const izq = m.cx + z.x - w / 2, arr = m.cy + z.y - a / 2, tramo = (ini, lado, L) => { const p = Math.max(0, -ini / lado), q = Math.min(1, (L - ini) / lado); return [p * 100, (q - p) * 100]; };
    const [l, an] = tramo(izq, w, m.W), [r, al] = tramo(arr, a, m.H);
    Object.assign(marco.style, { left: `${l}%`, width: `${an}%`, top: `${r}%`, height: `${al}%` });
  };
  // px, py: el punto de la escena que debe quedarse quieto.
  z.a = (k, px, py, suave = true) => {
    const m = medidas(), n = Math.min(maximo(), Math.max(1, k)); px ??= m.W / 2; py ??= m.H / 2;
    const f = n / z.k; z.x = px - m.cx - (px - m.cx - z.x) * f; z.y = py - m.cy - (py - m.cy - z.y) * f; z.k = n;
    if (n === 1) z.x = z.y = 0;
    pintarZ(suave);
  };
  z.paso = (f) => z.a(z.k * f);
  z.ajustar = () => z.a(1);
  z.alternar = (px, py) => z.a(z.k > 1 ? 1 : total() < 0.95 ? 1 / total() : 2, px, py);
  z.repintar = () => pintarZ(false);

  const en = (e) => { const r = escena.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  escena.addEventListener('wheel', (e) => {
    if (!img.naturalWidth) return;
    e.preventDefault();
    const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    z.a(z.k * Math.exp(-Math.max(-300, Math.min(300, d)) * (e.ctrlKey ? 0.01 : 0.002)), ...en(e), Math.abs(d) >= 50);
  }, { passive: false });
  img.draggable = false;
  img.addEventListener('dblclick', (e) => z.alternar(...en(e)));
  const arrastrar = (el, mover) => el.addEventListener('pointerdown', (e) => {
    if (e.button || z.k <= 1) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId); escena.toggleAttribute('data-arrastra', true);
    let ant = [e.clientX, e.clientY]; mover(e, 0, 0);
    const sigue = (q) => { mover(q, q.clientX - ant[0], q.clientY - ant[1]); ant = [q.clientX, q.clientY]; };
    const fin = () => { el.removeEventListener('pointermove', sigue); escena.toggleAttribute('data-arrastra', false); };
    el.addEventListener('pointermove', sigue); el.addEventListener('lostpointercapture', fin, { once: true });
  });
  arrastrar(img, (_, dx, dy) => { z.x += dx; z.y += dy; pintarZ(false); });
  arrastrar(mapa, (e) => {
    const r = mapa.getBoundingClientRect(), m = medidas(), u = (e.clientX - r.left) / r.width - 0.5, v = (e.clientY - r.top) / r.height - 0.5;
    z.x = m.W / 2 - m.cx - u * m.w * z.k; z.y = m.H / 2 - m.cy - v * m.h * z.k; pintarZ(false);
  });
  Z = z; z.repintar();
}
window.addEventListener('resize', () => Z?.repintar());
