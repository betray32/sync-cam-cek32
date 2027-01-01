const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { EN, t, usar } = require('../src/shared/idiomas');
const N = require('../src/shared/nombres');

const src = path.join(__dirname, '../src');
const codigo = fs.readdirSync(src, { recursive: true }).filter((f) => f.endsWith('.js') && !f.endsWith('idiomas.js')).map((f) => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');

test('todo texto tiene traducción al inglés', () => {
  const usados = [...codigo.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]);
  usados.push(...[...codigo.matchAll(/, n: '([^']+)'/g)].map((m) => m[1]));
  assert.ok(usados.length > 120, `solo ${usados.length} textos`);
  assert.deepEqual([...new Set([...usados, ...N.FORMATOS.map((f) => f.nombre), ...N.ORDENES.map((o) => o.nombre), ...N.ESTILOS.flatMap((e) => [e.nombre, e.nota])].filter((k) => !(k in EN)))], []);
});
test('los marcadores coinciden entre idiomas', () => {
  const m = (s) => (s.match(/\{\d\}/g) || []).sort().join();
  for (const [es, en] of Object.entries(EN)) assert.equal(m(es), m(en), es);
});
test('no quedan textos en español sin traducir en la interfaz', () => {
  const sueltos = codigo.split('\n').filter((l) => !/^\s*(\/\/|\{ id:|\{ g:|nombre: etiqueta)/.test(l)).flatMap((l) => [...l.replace(/\/\/ .*$/, '').replace(/\bt\('[^']*'/g, '').matchAll(/['`]([^'`]*[áéíóúñ¿¡][^'`]*)['`]/g)].map((x) => x[1]));
  assert.deepEqual(sueltos, []);
});
test('cambia de idioma', () => {
  usar('es'); assert.equal(t('Expulsar {0}', 'X'), 'Expulsar X');
  usar('en'); assert.equal(t('Expulsar {0}', 'X'), 'Eject X');
  assert.deepEqual(N.carpeta('{YYYY}-{MM} {event}', { fecha: new Date(2026, 0, 2), evento: 'Beach' }), ['2026-01 Beach']);
});
test('ningún texto conocido quedó fuera de t()', () => {
  const app = fs.readFileSync(path.join(src, 'renderer/app.js'), 'utf8').split('\n').filter((l) => !l.startsWith('const NOMBRE_USO')).join('\n').replace(/class: '[^']*'/g, '');
  assert.ok(!/class: t\(/.test(app));
  const fuera = Object.keys(EN).filter((k) => !k.startsWith('{')).filter((k) => !['Todo', 'video', 'videos', 'unidad', 'foto', 'fotos', 'carpeta', 'carpetas', 'archivos', 'RAW'].includes(k)).filter((k) => app.replaceAll(`t('${k}'`, '').includes(`'${k}'`));
  assert.deepEqual(fuera, []);
});
