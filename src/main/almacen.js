const fs = require('node:fs');
const path = require('node:path');
const { raizDe } = require('./dispositivos');

const POR_DEFECTO = {
  idioma: 'en',
  raiz: null,
  formato: 'Camara {AAAA}{MM}{DD}',
  fechaCarpeta: 'importacion', // o 'captura': una carpeta por día de toma
  subVideos: 'videos', subImg: 'img', subRaw: 'img/raw',
  nombreArchivo: '{nombre}',
  pares: 'ambos', // 'raw' | 'jpg'
  omitirProxies: true,
  verificar: true,
  respaldo: null,
  alConectar: 'mostrar', // 'avisar' | 'nada'
  expulsarAlTerminar: false,
  abrirAlTerminar: false,
  iniciarConWindows: false,
  bandeja: true,
  tamano: 180,
  agruparPares: true, // RAW y JPG de la misma toma en una sola ficha
  orden: 'nuevas', // 'antiguas'
  alLeer: 'nuevos', // qué queda seleccionado: 'nuevos' | 'nada'
  sonido: false,
  despierto: true, // no dejar que el equipo se suspenda mientras copia
  dispositivos: {}, // id -> { alias, auto }
  carpetas: [],
};

const MARCADO = '*'; // el usuario dijo que ya lo tenía

function leer(ruta, base) {
  try { return JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch { return base; }
}
function escribir(ruta, datos) {
  const tmp = ruta + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(datos));
  fs.renameSync(tmp, ruta);
}

class Almacen {
  constructor(dir) {
    fs.mkdirSync(dir, { recursive: true });
    this.fAjustes = path.join(dir, 'ajustes.json');
    this.fHistorial = path.join(dir, 'historial.json');
    this.ajustes = { ...POR_DEFECTO, ...leer(this.fAjustes, {}) };
    const h = leer(this.fHistorial, {});
    this.importaciones = h.importaciones || [];
    this.copiados = new Map(h.copiados || []); // clave -> ruta de destino
  }
  guardarAjustes(cambios) {
    for (const k of Object.keys(cambios)) if (k in POR_DEFECTO) this.ajustes[k] = cambios[k];
    escribir(this.fAjustes, this.ajustes);
    return this.ajustes;
  }
  guardarHistorial() {
    escribir(this.fHistorial, { importaciones: this.importaciones.slice(0, 200), copiados: [...this.copiados] });
  }
  marcar(lista, si) {
    for (const a of lista) if (si) { if (!this.copiados.has(Almacen.clave(a))) this.copiados.set(Almacen.clave(a), MARCADO); } else this.copiados.delete(Almacen.clave(a));
    this.guardarHistorial();
  }
  static clave(a) { return `${a.nombre}|${a.tamano}|${Math.floor(a.fecha / 2000)}`; }
  // La importación más reciente que contiene copias de estos archivos: ahí quedaron.
  anterior(lista) {
    const rutas = lista.map((a) => this.copiados.get(Almacen.clave(a))).filter((r) => r && r !== MARCADO);
    const i = rutas.length && this.importaciones.find((x) => x.carpetas?.some((c) => rutas.some((r) => r.startsWith(c + path.sep))));
    return i ? { id: i.id, fecha: i.fecha, carpetas: i.carpetas } : null;
  }
  // Cuenta como importado si la copia sigue ahí, o si su disco no está conectado.
  async importado(a) {
    const destino = this.copiados.get(Almacen.clave(a));
    if (!destino) return false;
    if (destino === MARCADO) return true;
    try { return (await fs.promises.stat(destino)).size === a.tamano; } catch {
      return !fs.existsSync(raizDe(destino));
    }
  }
}
module.exports = { Almacen, POR_DEFECTO };
