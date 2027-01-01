const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const sistema = require(process.platform === 'darwin' ? './mac' : './win');

const MAC = process.platform === 'darwin';

const existe = (p) => { try { return fs.existsSync(p); } catch { return false; } };
const pareceCamara = (raiz) => ['DCIM', 'PRIVATE/M4ROOT', 'PRIVATE/AVCHD', 'AVF_INFO', 'CLIPS001'].some((d) => existe(path.join(raiz, d)));

// Una cámara con dos ranuras aparece como dos discos con el mismo número de
// serie USB; solo cambia el último tramo (la ranura). Eso permite unirlas.
function claveFisica(u) {
  const ultimo = String(u.pnp || '').split('\\').pop().replace(/&\d+$/, '');
  return (ultimo || u.serie || u.letra).replace(/[^\w&.-]/g, '_');
}

// Algunas Sony muestran, además de las tarjetas, una unidad interna diminuta (PMHOME).
const esServicio = (u) => /^PMHOME$/i.test(u.nombre) || (u.total < 256e6 && !pareceCamara(u.raiz || u.letra + '\\'));

// Un lector se queda conectado: de él solo se saca la tarjeta. Se reconoce por cómo se presenta al sistema.
const esLector = (pnp) => /^(SD|SDA|MMC)\\|PROD_[^&\\]*(CARD|READER|CRW|MRW|SD.?MMC|SDXC|MICROSD|CFEXPRESS|COMPACT.?FLASH)|VEN_GENERIC[^\\]*PROD_(STORAGE.?DEVICE|MASS.?STORAGE)/i.test(pnp || '');
// Sony también vende lectores y memorias: con su marca no basta para tratarlo como cámara.
const esCuerpo = (pnp, interna) => interna || !/VEN_SONY/i.test(pnp || '') || /PROD_(DSC|DSLR|ILCE|ILME|ILCA|SLT|NEX|ZV|HDR|FDR)/i.test(pnp);

function agrupar(grupos) {
  const salida = new Map();
  for (const [id, us] of grupos) {
    us.sort((a, b) => a.letra.localeCompare(b.letra));
    const raiz = (u) => u.raiz || u.letra + '\\';
    const interna = us.some((u) => /^PMHOME$/i.test(u.nombre));
    const camara = interna || us.some((u) => pareceCamara(raiz(u)));
    const lector = us[0].tipo === 2 && !interna && us.some((u) => u.lector || esLector(u.pnp));
    const utiles = us.length > 1 || interna ? us.filter((u) => !esServicio(u)) : us;
    const etiqueta = utiles.length === 1 && !/^(untitled|sin t[ií]tulo|no name)$/i.test(utiles[0].nombre) ? utiles[0].nombre : '';
    salida.set(id, {
      clase: camara ? 'camara' : 'disco', letras: us.map((u) => u.letra), extraible: us[0].tipo === 2, pnp: us[0].pnp || '', lector, separable: lector && !MAC && !/^(SD|SDA|MMC)\\/i.test(us[0].pnp || ''), entera: !lector && esCuerpo(us[0].pnp, interna),
      nombre: etiqueta || (lector ? 'Tarjeta de memoria' : camara ? 'Cámara' : us[0].tipo === 2 ? 'Memoria USB' : 'Disco externo'),
      tarjetas: utiles.map((u, i) => ({
        id: u.letra, raiz: raiz(u), letra: u.letra,
        nombre: utiles.length > 1 ? `${camara || lector ? 'Tarjeta' : 'Unidad'} ${i + 1}` : u.nombre || u.letra, total: u.total, libre: u.libre,
      })),
    });
  }
  return salida;
}

class Dispositivos extends EventEmitter {
  constructor() { super(); this.unidades = []; this.fuentes = new Map(); this.iniciales = null; this.soltando = new Map(); }

  iniciar() { this.detener = sistema.vigilar((d) => this.recibir(d)); }
  detener() {}

  recibir({ unidades, mtp }) {
    const principal = MAC ? '/' : (process.env.SystemDrive || 'C:').toUpperCase();
    const primera = this.iniciales === null;
    // Una unidad fija que aparece con la app abierta también es externa (Thunderbolt, por ejemplo).
    if (primera) this.iniciales = new Set(unidades.filter((u) => !u.usb).map((u) => u.letra));
    for (const l of this.iniciales) if (!unidades.some((u) => u.letra === l)) this.iniciales.delete(l);
    this.unidades = unidades;
    const grupos = new Map();
    for (const u of unidades) {
      if (u.letra.toUpperCase() === principal || this.iniciales.has(u.letra)) continue;
      const id = 'disp-' + claveFisica(u);
      if (!grupos.has(id)) grupos.set(id, []);
      grupos.get(id).push(u);
    }
    const nuevas = agrupar(grupos);
    for (const m of mtp) {
      const serie = Buffer.from(m.ruta).toString('base64url').slice(-40);
      nuevas.set('mtp-' + serie, { clase: 'mtp', raiz: m.ruta, nombre: m.nombre, tarjetas: [] });
    }
    const conectadas = [];
    for (const [id, f] of nuevas) { f.id = id; 
      const antes = this.fuentes.get(id);
      // La segunda tarjeta puede aparecer unos segundos después que la primera.
      if (!antes || f.tarjetas.some((t) => !antes.tarjetas.some((x) => x.id === t.id))) conectadas.push(f);
    }
    this.fuentes = nuevas;
    this.emit('cambio');
    for (const f of conectadas) this.emit('conectado', f, primera);
  }

  // El espacio libre cambia al copiar, sin que se conecte ni desconecte nada.
  async medirEspacio() {
    await Promise.all(this.unidades.map(async (u) => {
      try { const d = await fs.promises.statfs(u.raiz); u.libre = d.bavail * d.bsize; } catch { /* se desconectó */ }
    }));
    for (const f of this.fuentes.values()) for (const c of f.tarjetas) c.libre = this.unidades.find((u) => u.letra === c.letra)?.libre ?? c.libre;
  }

  // De un lector sale solo la tarjeta, salvo que se pida completo.
  async expulsar(f, completo = false) {
    if (!f.letras?.length) return { ok: true, manual: true };
    // Pedirlo dos veces espera la misma respuesta.
    if (!this.soltando.has(f.id)) this.soltando.set(f.id, sistema.expulsar(f.letras, { ...f, completo: completo && f.separable }).finally(() => this.soltando.delete(f.id)));
    const ok = await this.soltando.get(f.id);
    if (ok && this.fuentes.delete(f.id)) { this.unidades = this.unidades.filter((u) => !f.letras.includes(u.letra)); this.emit('cambio'); this.detener.mirar?.(); }
    return { ok };
  }
  velocidad(archivo) { return sistema.velocidad(archivo); }
}

// Carpeta de montaje de una ruta: H:\\ en Windows, /Volumes/Nombre en Mac.
const raizDe = (p) => (MAC ? (/^\/Volumes\/[^/]+/.exec(p)?.[0] || '/') : path.parse(p).root);
module.exports = { Dispositivos, pareceCamara, claveFisica, esLector, agrupar, raizDe };
