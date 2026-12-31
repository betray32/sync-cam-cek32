const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { leerPlist, equiposUsb, unidad, vigilar, expulsar } = require('../src/main/mac');
const { agrupar, claveFisica } = require('../src/main/dispositivos');

const plist = (disco, punto, extra = '') => `<plist><dict><key>BusProtocol</key><string>USB</string><key>Internal</key><false/><key>RemovableMedia</key><true/><key>MountPoint</key><string>${punto}</string><key>ParentWholeDisk</key><string>${disco}</string><key>TotalSize</key><integer>62259200000</integer><key>FreeSpace</key><integer>59800813568</integer><key>VolumeName</key><string>Fotos &amp; m&aacute;s</string>${extra}</dict></plist>`;

test('Mac: lee los datos de un volumen', () => {
  const i = leerPlist(plist('disk4', '/Volumes/Untitled', '<key>VolumeUUID</key><string>A-1</string>'));
  assert.equal(i.Internal, false); assert.equal(i.TotalSize, 62259200000); assert.match(i.VolumeName, /^Fotos & /);
  const u = unidad(i, new Map(), () => true);
  assert.deepEqual([u.raiz, u.usb, u.tipo, u.libre], ['/Volumes/Untitled', true, 2, 59800813568]);
});
test('Mac: dos ranuras del mismo equipo USB forman una sola cámara', () => {
  const datos = { SPUSBDataType: [{ _name: 'USB31Bus', _items: [{ _name: 'ILCE-7M4', serial_num: 'ABC123', location_id: '0x01100000', Media: [{ bsd_name: 'disk4', volumes: [{ bsd_name: 'disk4s1' }] }, { bsd_name: 'disk5' }] }, { _name: 'SSD', serial_num: 'ZZZ', location_id: '0x01200000', Media: [{ bsd_name: 'disk6' }] }] }] };
  const usb = equiposUsb(datos);
  assert.equal(usb.get('disk4'), usb.get('disk5')); assert.notEqual(usb.get('disk4'), usb.get('disk6'));
  const us = [['disk4', '/Volumes/Untitled'], ['disk5', '/Volumes/Untitled 1'], ['disk6', '/Volumes/SSD']].map(([d, p]) => unidad(leerPlist(plist(d, p)), usb, () => true));
  const grupos = new Map(); for (const u of us) { const k = claveFisica(u); grupos.set(k, [...(grupos.get(k) || []), u]); }
  assert.deepEqual([...agrupar(grupos).values()].map((f) => f.tarjetas.length), [2, 1]);
});
test('Mac: ignora instaladores .dmg y volúmenes sin montar', () => {
  const i = leerPlist(plist('disk9', '/Volumes/Instalador').replace('<string>USB</string>', '<string>Disk Image</string>'));
  assert.equal(unidad(i, new Map(), () => false), null);
  assert.equal(unidad({ TotalSize: 5 }, new Map(), () => true), null);
});
// En un Mac de verdad: una tarjeta exFAT virtual aparece, se reconoce y se expulsa.
test('Mac: detecta y expulsa una tarjeta', { skip: process.platform !== 'darwin', timeout: 60000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-')), dmg = path.join(dir, 'tarjeta.dmg'), nombre = 'SCPRUEBA';
  t.after(() => { try { execFileSync('hdiutil', ['detach', '-force', '/Volumes/' + nombre], { stdio: 'ignore' }); } catch { /* ya expulsada */ } fs.rmSync(dir, { recursive: true, force: true }); });
  fs.mkdirSync(path.join(dir, 'src/DCIM'), { recursive: true }); fs.writeFileSync(path.join(dir, 'src/DCIM/A.JPG'), 'jpg');
  execFileSync('hdiutil', ['create', '-size', '40m', '-fs', 'ExFAT', '-volname', nombre, '-srcfolder', path.join(dir, 'src'), '-format', 'UDRW', dmg]);
  let avisar; const visto = new Promise((ok) => { avisar = ok; });
  const detener = vigilar(({ unidades }) => { const u = unidades.find((x) => x.nombre === nombre); if (u) avisar(u); });
  t.after(detener);
  execFileSync('hdiutil', ['attach', dmg]);
  const u = await visto;
  assert.equal(u.usb, true); assert.ok(u.total > 0);
  const [f] = agrupar(new Map([['x', [u]]])).values();
  assert.equal(f.clase, 'camara');
  assert.equal(await expulsar([u.raiz]), true);
  assert.equal(fs.existsSync(u.raiz), false);
});
test('Mac: una tarjeta lenta en montarse aparece igual', { timeout: 20000 }, () => {
  // En otro proceso, porque aquí se simulan diskutil y /Volumes.
  const codigo = `const fs = require('fs'), cp = require('child_process'); let vez = 0;
    const pl = (m) => '<key>MountPoint</key><string>' + m + '</string><key>TotalSize</key><integer>64000000000</integer><key>Internal</key><false/>';
    cp.execFile = (c, a, o, f) => { const r = a.at(-1); if (/system_profiler/.test(c)) return f(null, '{}'); if (r === '/') return f(null, pl('/')); vez++; return vez === 1 ? f(new Error('sin montar'), '') : f(null, pl(r)); };
    fs.promises.readdir = async () => ['LENTA']; fs.promises.realpath = async (p) => p; fs.watch = () => ({ on() {}, close() {} });
    require(${JSON.stringify(path.resolve(__dirname, '../src/main/mac.js'))}).vigilar(({ unidades }) => { if (unidades.some((u) => u.raiz === '/Volumes/LENTA')) { console.log('vista'); process.exit(0); } });
    setTimeout(() => process.exit(1), 9000);`;
  assert.match(execFileSync(process.execPath, ['-e', codigo]).toString(), /vista/);
});
