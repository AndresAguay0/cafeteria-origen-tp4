import {
  closeSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { isAbsolute, join, resolve } from 'node:path';
import type { AlmacenMarcas } from './registro-persistente';

type Creacion = Awaited<ReturnType<AlmacenMarcas['crearExclusiva']>>;
type Lectura = Awaited<ReturnType<AlmacenMarcas['leer']>>;
type Retiro = Awaited<ReturnType<AlmacenMarcas['retirarSiIgual']>>;

function tieneCodigo(error: unknown, codigo: string): boolean {
  return typeof error === 'object' && error !== null &&
    'code' in error && error.code === codigo;
}

function sincronizarDirectorio(directorio: string): void {
  // Las comprobaciones locales en Windows no acreditan
  // durabilidad operativa del perfil Linux.
  if (process.platform === 'win32') return;

  const fd = openSync(directorio, 'r');
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

export function crearAlmacenMarcasDisco(directorio: string): AlmacenMarcas {
  if (!isAbsolute(directorio)) {
    throw new Error('El almacén requiere una ruta absoluta.');
  }

  const raiz = resolve(directorio);
  const estado = lstatSync(raiz);

  if (!estado.isDirectory() || realpathSync(raiz) !== raiz) {
    throw new Error('Directorio de reserva no acreditado.');
  }

  if (process.platform !== 'win32' &&
      ((estado.mode & 0o077) !== 0 || estado.uid !== process.getuid?.())) {
    throw new Error('El directorio de reserva debe ser privado.');
  }

  function conOperacion<T>(
    clave: string,
    incierto: T,
    accion: (archivo: string) => T,
  ): T {
    if (typeof clave !== 'string' || clave.length === 0) return incierto;

    const hash = createHash('sha256').update(clave).digest('hex');
    const operacion = join(raiz, `${hash}.operacion`);
    const archivo = join(raiz, `${hash}.marca`);

    try {
      mkdirSync(operacion, { mode: 0o700 });
    } catch {
      return incierto;
    }

    try {
      sincronizarDirectorio(raiz);
      const resultado = accion(archivo);

      // Ante incertidumbre, la barrera permanece.
      if (resultado === incierto) return incierto;

      rmdirSync(operacion);
      return resultado;
    } catch {
      // Nunca eliminar automáticamente una barrera incierta.
      return incierto;
    }
  }

  function leerDocumento(archivo: string): string | undefined {
    let atributos;

    try {
      atributos = lstatSync(archivo);
    } catch (error) {
      if (tieneCodigo(error, 'ENOENT')) return undefined;
      throw error;
    }

    if (!atributos.isFile() || atributos.nlink !== 1 ||
        atributos.size > 65536) {
      throw new Error('Marca no acreditada.');
    }

    if (process.platform !== 'win32' &&
        ((atributos.mode & 0o077) !== 0 ||
          atributos.uid !== process.getuid?.())) {
      throw new Error('Permisos de marca incompatibles.');
    }

    return readFileSync(archivo, 'utf8');
  }

  return {
    async crearExclusiva(clave, documento) {
      return conOperacion<Creacion>(clave, 'incierta', archivo => {
        if (Buffer.byteLength(documento, 'utf8') > 65536) return 'incierta';

        let fd: number;
        try {
          fd = openSync(archivo, 'wx', 0o600);
        } catch (error) {
          if (tieneCodigo(error, 'EEXIST')) return 'ocupada';
          throw error;
        }

        try {
          writeFileSync(fd, documento, 'utf8');
          fsyncSync(fd);
        } finally {
          closeSync(fd);
        }

        sincronizarDirectorio(raiz);
        return 'creada';
      });
    },

    async leer(clave) {
      const incierta: Lectura = { estado: 'incierta' };

      return conOperacion<Lectura>(clave, incierta, archivo => {
        const documento = leerDocumento(archivo);
        return documento === undefined
          ? { estado: 'ausente' }
          : { estado: 'presente', documento };
      });
    },

    async retirarSiIgual(clave, documento, cancelacion) {
      if (cancelacion?.aborted) return 'no-coincide';

      return conOperacion<Retiro>(clave, 'incierta', archivo => {
        const actual = leerDocumento(archivo);

        if (actual !== documento || cancelacion?.aborted) {
          return 'no-coincide';
        }

        unlinkSync(archivo);
        sincronizarDirectorio(raiz);
        return 'retirada';
      });
    },
  };
}
