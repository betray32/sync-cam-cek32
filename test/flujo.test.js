const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { importar } = require('../src/main/importador');
const { escanear } = require('../src/main/escaner');
const { POR_DEFECTO } = require('../src/main/almacen');

async function caso(t) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-f-')); t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  fs.mkdirSync(d + '/cam/DCIM', { recursive: true }); fs.mkdirSync(d + '/pc');
  for (let i = 0; i < 3; i++) fs.writeFileSync(`${d}/cam/DCIM/F${i}.JPG`, 'x'.repeat(5000 + i));
  const fuente = { clase: 'camara', tarjetas: [{ id: 'Q:', letra: 'Q:', raiz: d + '/cam' }] };
  const { archivos } = await escanear(fuente);
  return { fuente, archivos, almacen: { copiados: new Map() }, ajustes: { ...POR_DEFECTO, raiz: path.join(d, 'pc') } };
}
test('reimportar con el disco lleno funciona si ya está todo copiado', async (t) => {
  const k = await caso(t); await importar(k);
  const real = fs.promises.statfs; fs.promises.statfs = async () => ({ bavail: 1, bsize: 4096 }); t.after(() => { fs.promises.statfs = real; });
  assert.equal((await importar(k)).repetidos, 3);
  await assert.rejects(importar({ ...k, almacen: { copiados: new Map() } }));
});
test('el avance informa la carpeta, y ya existe para poder abrirla', async (t) => {
  const k = await caso(t), vistas = new Set();
  const r = await importar({ ...k, avance: (e) => { if (e.carpeta) { assert.ok(fs.existsSync(e.carpeta)); vistas.add(e.carpeta); } } });
  assert.deepEqual([...vistas], r.carpetas);
});
test('álbum: nombre propio, videos sueltos, fotos y fotos/raw, junto a lo que ya había', async (t) => {
  const k = await caso(t), N = require('../src/shared/nombres'), cam = k.fuente.tarjetas[0].raiz, o = N.ORDENES.find((x) => x.id === 'album');
  fs.writeFileSync(cam + '/DCIM/F0.ARW', 'raw'); fs.writeFileSync(cam + '/DCIM/V.MP4', 'mp4');
  const album = path.join(k.ajustes.raiz, 'Viaje al sur'); fs.mkdirSync(path.join(album, 'fotos'), { recursive: true }); fs.writeFileSync(path.join(album, 'fotos/F0.JPG'), 'otra foto');
  const { archivos } = await escanear(k.fuente);
  const r = await importar({ ...k, archivos, evento: 'Viaje al sur', ajustes: { ...k.ajustes, formato: '{evento}', subVideos: o.subVideos, subImg: o.subImg, subRaw: o.subRaw } });
  assert.equal(r.errores.length, 0);
  const l = fs.readdirSync(album, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => path.relative(album, path.join(x.parentPath, x.name)).replaceAll(path.sep, '/')).sort();
  assert.deepEqual(l, ['V.MP4', 'fotos/F0.JPG', 'fotos/F0_2.JPG', 'fotos/F1.JPG', 'fotos/F2.JPG', 'fotos/raw/F0.ARW']);
  assert.equal(fs.readFileSync(path.join(album, 'fotos/F0.JPG'), 'utf8'), 'otra foto');
  assert.match(N.carpeta('{evento}', { fecha: Date.now(), evento: '' })[0], /^Camara \d{8}$/);
});
test('cada estilo de carpetas importa todo en su lugar', async (t) => {
  const N = require('../src/shared/nombres');
  const espera = { camara: ['img/F0.JPG', 'img/raw/F0.ARW', 'videos/V.MP4'], album: ['V.MP4', 'fotos/F0.JPG', 'fotos/raw/F0.ARW'], diario: ['fotos/F0.JPG', 'raw/F0.ARW', 'videos/V.MP4'], edicion: ['JPG/F0.JPG', 'RAW/F0.ARW', 'VIDEO/V.MP4'], junto: ['F0.ARW', 'F0.JPG', 'V.MP4'] };
  for (const e of N.ESTILOS) {
    const k = await caso(t), cam = k.fuente.tarjetas[0].raiz;
    fs.writeFileSync(cam + '/DCIM/F0.ARW', 'raw'); fs.writeFileSync(cam + '/DCIM/V.MP4', 'mp4');
    const { archivos } = await escanear(k.fuente);
    const r = await importar({ ...k, archivos, evento: 'Playa', ajustes: { ...k.ajustes, ...e.aj } });
    assert.equal(r.errores.length, 0); assert.equal(r.carpetas.length, 1);
    for (const f of espera[e.id]) assert.ok(fs.existsSync(path.join(r.carpetas[0], f)), `${e.id}: ${f}`);
  }
});
test('al volver a conectar se sabe qué se copió y en qué carpeta quedó', async (t) => {
  const k = await caso(t), { Almacen } = require('../src/main/almacen');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-a-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const uno = new Almacen(dir), r = await importar({ ...k, almacen: uno, archivos: k.archivos.slice(0, 2) });
  uno.importaciones.unshift({ id: 'i1', ...r }); uno.importaciones.unshift({ id: 'otra', fecha: 1, carpetas: [path.join(dir, 'otra')] }); uno.guardarHistorial();
  const otro = new Almacen(dir); // como al abrir la app otro día
  assert.deepEqual(await Promise.all(k.archivos.map((a) => otro.importado(a))), [true, true, false]);
  assert.equal(otro.anterior(k.archivos).id, 'i1'); assert.equal(otro.anterior(k.archivos.slice(2)), null);
  otro.marcar(k.archivos.slice(2), true); assert.equal(otro.anterior(k.archivos.slice(2)), null);
});
