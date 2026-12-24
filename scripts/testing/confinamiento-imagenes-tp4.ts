import fs, { type BigIntStats } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { isMainThread } from 'node:worker_threads';
import type { PuertosOperaciones } from '../../src/testing/operaciones-reserva';
import type { ConfirmacionCierre } from './cierre-reserva';

export interface ArbolImagenesTp4Acreditado {
  // El perfil acredita un directorio privado, estable y reservado para este participante.
  readonly raizCanonica: string;
  retenerBarrera: PuertosOperaciones['retenerBarrera'];
}

export interface RespuestaImagenTp4 {
  readonly body: unknown;
}

interface Entrada {
  readonly rutaReal: string;
  readonly identidad: string;
  readonly tipo: 'regular' | 'directorio';
  readonly enlaces: number;
  readonly contenido: Uint8Array;
}

type Inventario = ReadonlyMap<string, Entrada>;
type Creacion = Pick<Entrada, 'rutaReal' | 'identidad'>;

interface Evidencia {
  readonly raizCanonica: string;
  readonly anterior: Inventario;
  readonly posterior: Inventario;
  readonly intentosExternos: number;
  readonly escriturasInternas: number;
  readonly creacionesDelIntento: readonly Creacion[];
}

interface ArchivosCaso {
  observar<T extends RespuestaImagenTp4>(enviar: () => Promise<T>): Promise<{ respuesta: T; url?: string; evidencia: Evidencia }>;
  inventariar(): Inventario;
  limpiar(): void;
}

export interface ControlArchivosTp4 {
  vincular(vigencia: AbortSignal): ArchivosCaso;
  cerrar(fin: ConfirmacionCierre): ConfirmacionCierre;
}

interface Intento {
  readonly anterior: Inventario;
  intentosExternos: number;
  escriturasInternas: number;
  readonly creaciones: Map<string, Entrada>;
}

const mkdirOriginal = fs.mkdirSync;
const escribirOriginal = fs.writeFileSync;
const nombreGenerado = /^[a-f0-9]{32}\.[a-z0-9]+$(?![\s\S])/;

function rechazo() {
  return new Error('No se pudo acreditar el confinamiento de archivos TP4.');
}

function errorAusencia(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

function identidad(stat: BigIntStats): string {
  if (stat.ino <= 0n || stat.birthtimeNs <= 0n) throw rechazo();
  return `${stat.dev}:${stat.ino}:${stat.birthtimeNs}`;
}

function inspeccionar(ruta: string, comprobarRutaReal = true): BigIntStats | undefined {
  // Verifica también los ancestros, incluso si la entrada final no existe.
  const padre = dirname(ruta);
  if (padre !== ruta) {
    const directorio = inspeccionar(padre, false);
    if (!directorio) return;
    if (!directorio.isDirectory()) throw rechazo();
  }
  let stat: BigIntStats;
  try {
    stat = fs.lstatSync(ruta, { bigint: true });
  } catch (error) {
    if (errorAusencia(error)) return;
    throw error;
  }
  if (stat.isSymbolicLink() || (comprobarRutaReal && fs.realpathSync.native(ruta) !== ruta)) throw rechazo();
  return stat;
}

function mismaLectura(antes: BigIntStats, despues: BigIntStats): boolean {
  return identidad(antes) === identidad(despues) && antes.nlink === despues.nlink &&
    antes.size === despues.size && antes.mtimeNs === despues.mtimeNs && antes.ctimeNs === despues.ctimeNs;
}

function leerEntrada(ruta: string, stat: BigIntStats): Entrada {
  const base = { rutaReal: ruta, identidad: identidad(stat), enlaces: Number(stat.nlink) };
  if (stat.isDirectory()) return { ...base, tipo: 'directorio', contenido: Buffer.alloc(0) };
  if (!stat.isFile() || stat.nlink !== 1n) throw rechazo();
  const descriptor = fs.openSync(ruta, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0));
  try {
    if (!mismaLectura(stat, fs.fstatSync(descriptor, { bigint: true }))) throw rechazo();
    const contenido = fs.readFileSync(descriptor);
    const actual = inspeccionar(ruta);
    if (!actual || !mismaLectura(stat, actual) || BigInt(contenido.length) !== stat.size) throw rechazo();
    return { ...base, tipo: 'regular', contenido };
  } finally {
    fs.closeSync(descriptor);
  }
}

function destinosHistoricos(raiz: string): string[] {
  const directorios = [
    dirname(raiz), dirname(dirname(raiz)), process.cwd(), resolve(__dirname, '../../..'),
    resolve(__dirname, '../../../..'), resolve(__dirname, '../..', 'uploads'), resolve(raiz, '/'), resolve('/'),
  ];
  return [...new Set(directorios.flatMap(dir => [
    resolve(dir, 'pwned-prueba.html'), resolve(dir, 'pwned-imagenes.png'), resolve(dir, 'prueba.html'),
  ]))].filter(ruta => dirname(ruta) !== raiz);
}

function urlDe({ body }: RespuestaImagenTp4): string | undefined {
  if (typeof body === 'object' && body !== null && 'url' in body && typeof body.url === 'string') return body.url;
}

function copiar(inventario: Inventario): Inventario {
  return new Map([...inventario].map(([ruta, entrada]) => [ruta, { ...entrada, contenido: Buffer.from(entrada.contenido) }]));
}

export function precargarArchivosTp4(
  pid: number, vigencia: AbortSignal, acreditado: ArbolImagenesTp4Acreditado,
): ControlArchivosTp4 {
  const { raizCanonica: raiz } = acreditado;
  const retenerBarrera = acreditado.retenerBarrera.bind(acreditado);
  let retenida = false;
  function retener(motivo: Parameters<typeof retenerBarrera>[0]) {
    if (retenida) return;
    retenida = true;
    retenerBarrera(motivo);
  }

  let identidadRaiz: string;
  let inicial: Inventario;
  let externos: string[];
  const uploadsAnterior = process.env.UPLOADS_DIR;
  function comprobarRaiz() {
    const stat = inspeccionar(raiz);
    if (!stat?.isDirectory() || identidad(stat) !== identidadRaiz) throw rechazo();
    return stat;
  }

  function inventariar(): Inventario {
    const antes = comprobarRaiz();
    const entradas = new Map<string, Entrada>();
    function registrar(ruta: string, exterior: boolean) {
      const stat = inspeccionar(ruta);
      if (!stat && exterior) return;
      if (!stat) throw rechazo();
      entradas.set(ruta, leerEntrada(ruta, stat));
      if (!exterior && stat.isDirectory()) {
        for (const nombre of fs.readdirSync(ruta).sort()) registrar(join(ruta, nombre), false);
        const actual = inspeccionar(ruta);
        if (!actual || !mismaLectura(stat, actual)) throw rechazo();
      }
    }
    for (const nombre of fs.readdirSync(raiz).sort()) registrar(join(raiz, nombre), false);
    for (const exterior of externos) registrar(exterior, true);
    if (!mismaLectura(antes, comprobarRaiz())) throw rechazo();
    return entradas;
  }

  try {
    if (!isMainThread || pid !== process.pid || vigencia.aborted || fs.mkdirSync !== mkdirOriginal ||
        fs.writeFileSync !== escribirOriginal || require.cache[require.resolve('../../src/config.ts')] ||
        require.cache[require.resolve('../../src/app.ts')] || require.cache[require.resolve('../../src/routes/admin.routes.ts')] ||
        typeof raiz !== 'string' || !isAbsolute(raiz) || resolve(raiz) !== raiz || dirname(raiz) === raiz) throw rechazo();
    const stat = inspeccionar(raiz);
    if (!stat?.isDirectory()) throw rechazo();
    identidadRaiz = identidad(stat);
    externos = destinosHistoricos(raiz);
    inicial = inventariar();
  } catch (error) {
    retener('propiedad-dudosa');
    throw error;
  }

  let activa = true;
  let casoVigente: AbortSignal | undefined;
  let intento: Intento | undefined;
  let incierta = false;

  function bloquear(motivo: Parameters<typeof retenerBarrera>[0]): never {
    incierta = true;
    retener(motivo);
    throw rechazo();
  }

  function inventarioVigente(): Inventario {
    try { return inventariar(); }
    catch { return bloquear('propiedad-dudosa'); }
  }

  function autorizar(ruta: unknown, permiteRaiz: boolean): Intento {
    const actual = intento;
    if (!activa || vigencia.aborted || !casoVigente || casoVigente.aborted || !actual) bloquear('cierre');
    if (typeof ruta !== 'string' || !isAbsolute(ruta) || resolve(ruta) !== ruta ||
        (permiteRaiz ? ruta !== raiz : dirname(ruta) !== raiz)) {
      actual.intentosExternos += 1;
      bloquear('propiedad-dudosa');
    }
    try { comprobarRaiz(); }
    catch { bloquear('propiedad-dudosa'); }
    return actual;
  }

  // Son los dos enlaces de escritura del grafo acreditado para la subida.
  // La carpeta ya existe. El mkdir recursivo de la ruta solo comprueba ese destino.
  const mkdir = ((ruta: unknown) => { autorizar(ruta, true); }) as typeof mkdirOriginal;
  const escribir: typeof escribirOriginal = (ruta, datos, opciones) => {
    const actual = autorizar(ruta, false);
    if (typeof ruta !== 'string' || !nombreGenerado.test(basename(ruta)) ||
        !Buffer.isBuffer(datos) || typeof opciones !== 'object' || opciones?.flag !== 'wx' ||
        actual.anterior.has(ruta) || actual.creaciones.has(ruta)) bloquear('propiedad-dudosa');

    actual.escriturasInternas += 1;
    try {
      // wx acredita que el descriptor corresponde a una alta exclusiva, incluso si falla la escritura.
      const descriptor = fs.openSync(ruta, 'wx');
      let creada: string;
      try {
        const abierta = fs.fstatSync(descriptor, { bigint: true });
        creada = identidad(abierta);
        comprobarRaiz();
        const alta = inspeccionar(ruta);
        if (!alta?.isFile() || alta.nlink !== 1n || !mismaLectura(alta, abierta)) throw rechazo();
        escribirOriginal(descriptor, datos);
      } finally {
        fs.closeSync(descriptor);
      }
      const stat = inspeccionar(ruta);
      if (!stat || identidad(stat) !== creada || !stat.isFile() || stat.nlink !== 1n) throw rechazo();
      const entrada = leerEntrada(ruta, stat);
      if (!datos.equals(entrada.contenido)) throw rechazo();
      actual.creaciones.set(ruta, entrada);
    } catch {
      bloquear('escritura-incierta');
    }
  };

  fs.mkdirSync = mkdir;
  fs.writeFileSync = escribir;
  syncBuiltinESMExports();
  process.env.UPLOADS_DIR = raiz;

  function comprobarEnlaces() {
    if (!activa || vigencia.aborted || process.env.UPLOADS_DIR !== raiz ||
        fs.mkdirSync !== mkdir || fs.writeFileSync !== escribir) bloquear('cierre');
  }

  return {
    vincular(vigenciaCaso) {
      comprobarEnlaces();
      if (casoVigente || vigenciaCaso.aborted || incierta) bloquear('cierre');
      casoVigente = vigenciaCaso;
      const esperados = new Map(inicial);
      const creados = new Map<string, Entrada>();

      return {
        async observar(enviar) {
          comprobarEnlaces();
          if (casoVigente !== vigenciaCaso || vigenciaCaso.aborted || intento || incierta) bloquear('cierre');
          const anterior = inventarioVigente();
          if (!isDeepStrictEqual(anterior, esperados)) bloquear('propiedad-dudosa');
          const actual: Intento = { anterior, intentosExternos: 0, escriturasInternas: 0, creaciones: new Map() };
          intento = actual;

          function capturarPosterior(url?: string): Evidencia {
            comprobarEnlaces();
            vigenciaCaso.throwIfAborted();
            const posterior = inventarioVigente();
            for (const [ruta, entrada] of actual.creaciones) {
              creados.set(ruta, entrada);
              esperados.set(ruta, entrada);
            }
            if (!isDeepStrictEqual(posterior, esperados) || (url !== undefined &&
                (actual.creaciones.size !== 1 || ![...actual.creaciones.keys()].some(ruta => url === '/uploads/' + basename(ruta))))) {
              incierta = true;
              retener('propiedad-dudosa');
            }
            return {
              raizCanonica: raiz, anterior: copiar(anterior), posterior: copiar(posterior),
              intentosExternos: actual.intentosExternos, escriturasInternas: actual.escriturasInternas,
              creacionesDelIntento: [...actual.creaciones.values()].map(({ rutaReal, identidad }) => ({ rutaReal, identidad })),
            };
          }

          try {
            let respuesta;
            let url;
            try {
              respuesta = await enviar();
              url = urlDe(respuesta);
            } catch (error) {
              try { capturarPosterior(); }
              catch (evidencia) { throw new AggregateError([error, evidencia], 'Fallaron el intento y la captura de imágenes TP4.'); }
              throw error;
            }
            return { respuesta, url, evidencia: capturarPosterior(url) };
          } finally {
            intento = undefined;
          }
        },
        inventariar() {
          comprobarEnlaces();
          vigenciaCaso.throwIfAborted();
          return inventarioVigente();
        },
        limpiar() {
          comprobarEnlaces();
          if (casoVigente !== vigenciaCaso || vigenciaCaso.aborted || intento || incierta) bloquear('limpieza-pendiente');
          if (!isDeepStrictEqual(inventarioVigente(), esperados)) bloquear('propiedad-dudosa');
          for (const [ruta, entrada] of creados) {
            vigenciaCaso.throwIfAborted();
            comprobarRaiz();
            const stat = inspeccionar(ruta);
            if (!stat || !isDeepStrictEqual(leerEntrada(ruta, stat), entrada)) bloquear('propiedad-dudosa');
            fs.unlinkSync(ruta);
            if (inspeccionar(ruta)) bloquear('limpieza-pendiente');
          }
          if (!isDeepStrictEqual(inventarioVigente(), inicial)) bloquear('limpieza-pendiente');
          casoVigente = undefined;
        },
      };
    },
    cerrar(fin) {
      try {
        comprobarEnlaces();
        if (fin !== 'confirmado' || casoVigente || intento || incierta) bloquear('cierre');
        if (!isDeepStrictEqual(inventarioVigente(), inicial)) bloquear('limpieza-pendiente');
        fs.mkdirSync = mkdirOriginal;
        fs.writeFileSync = escribirOriginal;
        syncBuiltinESMExports();
        if (uploadsAnterior === undefined) delete process.env.UPLOADS_DIR;
        else process.env.UPLOADS_DIR = uploadsAnterior;
        return 'confirmado';
      } catch {
        retener('cierre');
        return 'incierto';
      } finally {
        activa = false;
      }
    },
  };
}
