const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const N = require('../src/shared/nombres');
const { importar } = require('../src/main/importador');
const { escanear } = require('../src/main/escaner');
const { Almacen, POR_DEFECTO } = require('../src/main/almacen');
const { claveFisica, esLector, agrupar } = require('../src/main/dispositivos');

const fecha = new Date(2026, 11, 27, 9, 5, 3).getTime();
const nuevaDir = (t) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'synccam-t-')); t.after(() => fs.rmSync(d, { recursive: true, force: true })); return d; };
function tarjeta(dir) {
  const poner = (r, c) => { const p = path.join(dir, r); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c); fs.utimesSync(p, fecha / 1000, fecha / 1000); };
  poner('DCIM/100MSDCF/DSC1.ARW', 'raw-uno'); poner('DCIM/100MSDCF/DSC1.JPG', 'jpg-uno'); poner('DCIM/100MSDCF/DSC2.JPG', 'jpg-dos');
  poner('PRIVATE/M4ROOT/CLIP/C0001.MP4', 'video'); poner('PRIVATE/M4ROOT/THMBNL/C0001T01.JPG', 'mini'); poner('PRIVATE/M4ROOT/SUB/C0001S03.MP4', 'proxy');
  poner('notas.txt', 'x');
}
const arbol = (d) => fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(d, path.join(e.parentPath, e.name)).replaceAll('\\', '/')).sort();
const leer = async (f) => (await escanear(f)).archivos;
const una = (raiz) => ({ clase: 'camara', tarjetas: [{ id: 'A', raiz }] });
const base = (raiz, x = {}) => ({ ...POR_DEFECTO, raiz, ...x });

test('formatos de carpeta', () => {
  assert.deepEqual(N.carpeta('Camara {AAAA}{MM}{DD}', { fecha }), ['Camara 20261227']);
  assert.deepEqual(N.carpeta('{AAAA}/{AAAA}-{MM}-{DD} {evento}', { fecha }), ['2026', '2026-12-27']);
  assert.deepEqual(N.carpeta('{evento}', { fecha, evento: '../..\\C:' }), ['.. .. C'].map(N.limpiar));
  assert.ok(!N.carpeta('../{evento}/..', { fecha, evento: 'a/b' }).includes('..'));
  assert.deepEqual(N.carpeta('CON', { fecha }), ['_CON']);
  assert.equal(N.archivo('{AAAA}{MM}{DD}_{HH}{mm}{ss}_{nombre}', { fecha }, 'DSC1.ARW'), '20261227_090503_DSC1.ARW');
});

test('escanea medios y omite miniaturas de la cámara', async (t) => {
  const d = nuevaDir(t); tarjeta(d);
  const l = await leer(una(d));
  assert.deepEqual(l.map((a) => a.nombre).sort(), ['C0001.MP4', 'C0001S03.MP4', 'DSC1.ARW', 'DSC1.JPG', 'DSC2.JPG']);
  assert.equal(l.find((a) => a.nombre === 'C0001S03.MP4').proxy, true);
});

test('importa en videos, img e img/raw, con respaldo y sin duplicar', async (t) => {
  const d = nuevaDir(t), o = nuevaDir(t), r = nuevaDir(t); tarjeta(d);
  const archivos = (await leer(una(d))).filter((a) => !a.proxy);
  const almacen = new Almacen(nuevaDir(t));
  const op = { fuente: una(d), archivos, ajustes: base(o, { respaldo: r, fechaCarpeta: 'captura' }), almacen };
  const uno = await importar(op);
  const esperado = ['Camara 20261227/img/DSC1.JPG', 'Camara 20261227/img/DSC2.JPG', 'Camara 20261227/img/raw/DSC1.ARW', 'Camara 20261227/videos/C0001.MP4'];
  assert.equal(uno.copiados, 4); assert.deepEqual(uno.errores, []);
  assert.deepEqual(arbol(o), esperado); assert.deepEqual(arbol(r), esperado);
  assert.equal(fs.statSync(path.join(o, esperado[0])).mtimeMs, fecha);
  assert.equal(await almacen.importado(archivos[0]), true);
  const dos = await importar(op);
  assert.equal(dos.copiados, 0); assert.equal(dos.repetidos, 4); assert.deepEqual(arbol(o), esperado);
});

test('mismo nombre con otro contenido no sobrescribe', async (t) => {
  const d = nuevaDir(t), o = nuevaDir(t); tarjeta(d);
  const archivos = (await leer(una(d))).filter((a) => a.nombre === 'DSC2.JPG');
  const ajustes = base(o, { fechaCarpeta: 'captura' });
  fs.mkdirSync(path.join(o, 'Camara 20261227/img'), { recursive: true });
  fs.writeFileSync(path.join(o, 'Camara 20261227/img/DSC2.JPG'), 'jpg-XXX');
  await importar({ fuente: una(d), archivos, ajustes });
  assert.equal(fs.readFileSync(path.join(o, 'Camara 20261227/img/DSC2.JPG'), 'utf8'), 'jpg-XXX');
  assert.equal(fs.readFileSync(path.join(o, 'Camara 20261227/img/DSC2_2.JPG'), 'utf8'), 'jpg-dos');
});

test('RAW+JPG: conserva solo el elegido si hay pareja', async (t) => {
  const d = nuevaDir(t); tarjeta(d);
  const l = await leer(una(d));
  const n = (m) => N.filtrarPares(l, m).filter((a) => a.tipo !== 'video').map((a) => a.nombre).sort();
  assert.deepEqual(n('raw'), ['DSC1.ARW', 'DSC2.JPG']);
  assert.deepEqual(n('jpg'), ['DSC1.JPG', 'DSC2.JPG']);
});

test('cancelar no deja archivos parciales', async (t) => {
  const d = nuevaDir(t), o = nuevaDir(t);
  fs.writeFileSync(path.join(d, 'a.mp4'), Buffer.alloc(300e6, 7));
  const archivos = await leer(una(d));
  const c = new AbortController();
  const r = await importar({ fuente: una(d), archivos, ajustes: base(o), senal: c.signal, avance: (e) => { if (e.fase === 'copiando') setTimeout(() => c.abort(), 15); } });
  assert.equal(r.cancelado, true); assert.deepEqual(arbol(o), []);
});

// Ejercita el camino MTP (Shell de Windows) contra una carpeta local, sin cámara.
test('lectura y copia por el Shell', { skip: process.platform !== 'win32' }, async (t) => {
  const d = nuevaDir(t), o = nuevaDir(t); tarjeta(d);
  const fuente = { clase: 'mtp', raiz: d };
  const archivos = (await leer(fuente)).filter((a) => ['DSC1.ARW', 'C0001.MP4'].includes(a.nombre));
  assert.equal(archivos.length, 2);
  const r = await importar({ fuente, archivos, ajustes: base(o, { fechaCarpeta: 'captura' }) });
  assert.deepEqual(r.errores, []);
  assert.deepEqual(arbol(o), ['Camara 20261227/img/raw/DSC1.ARW', 'Camara 20261227/videos/C0001.MP4']);
});

test('dos tarjetas: reconoce el uso de cada una y une los pares', async (t) => {
  const fotos = nuevaDir(t), videos = nuevaDir(t), o = nuevaDir(t);
  const poner = (d, r, c) => { const p = path.join(d, r); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, c); };
  poner(fotos, 'DCIM/100MSDCF/DSC1.ARW', 'raw'); poner(videos, 'DCIM/100MSDCF/DSC1.JPG', 'jpg');
  for (let i = 0; i < 12; i++) poner(videos, `PRIVATE/M4ROOT/CLIP/C${i}.MP4`, 'v' + i);
  const fuente = { clase: 'camara', tarjetas: [{ id: 'X:', raiz: fotos }, { id: 'Y:', raiz: videos }] };
  const { archivos, tarjetas } = await escanear(fuente);
  assert.deepEqual(tarjetas.map((x) => x.uso), ['fotos', 'videos']);
  assert.equal(N.filtrarPares(archivos, 'raw').length, 13);
  const r = await importar({ fuente, archivos, ajustes: base(o) });
  assert.deepEqual(r.porTipo, { video: 12, img: 1, raw: 1 });
});

test('las ranuras de una misma cámara comparten clave', () => {
  const a = claveFisica({ pnp: 'USBSTOR\\DISK&VEN_SONY&PROD_SD&REV_1.00\\C7A0123&0' });
  assert.equal(a, claveFisica({ pnp: 'USBSTOR\\DISK&VEN_SONY&PROD_MS&REV_1.00\\C7A0123&1' }));
  assert.notEqual(a, claveFisica({ pnp: 'USBSTOR\\DISK&VEN_X\\OTRO&0' }));
});

test('de un lector se saca la tarjeta; una cámara se suelta entera', () => {
  const lector = 'USBSTOR\\DISK&VEN_GENERIC-&PROD_MULTI-CARD&REV_1.00\\20120501030900000&0', camara = 'USBSTOR\\DISK&VEN_SONY&PROD_DSC&REV_1.00\\D075&0', sony = 'USBSTOR\\DISK&VEN_SONY&PROD_MRW-G2&REV_1.00\\A1&0', memoria = 'USBSTOR\\DISK&VEN_SONY&PROD_STORAGE_MEDIA&REV_1.00\\B2&0';
  assert.deepEqual([lector, camara, sony, memoria, 'USBSTOR\\DISK&VEN_SANDISK&PROD_CRUZER_BLADE\\C&0', 'USBSTOR\\DISK&VEN_GENERIC&PROD_FLASH_DISK\\D&0'].map(esLector), [true, false, true, false, false, false]);
  const ver = (pnp, nombre = '') => agrupar(new Map([['x', [{ letra: 'Q:', raiz: 'Q:\\', tipo: 2, nombre, pnp, total: 64e9, libre: 1 }]]])).get('x');
  assert.deepEqual([lector, camara, sony, memoria].map((p) => [ver(p).lector, ver(p).entera]), [[true, false], [false, true], [true, false], [false, false]]);
  assert.equal(ver(lector).nombre, 'Tarjeta de memoria'); assert.equal(ver(lector, 'VIAJE').nombre, 'VIAJE');
});
