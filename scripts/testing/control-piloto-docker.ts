import type { Readable, Writable } from 'node:stream';
import { platform } from 'node:process';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import { conectarSesionControl, type SesionControlVerificable } from './sesion-control';
import { abrirSondaPostgresPreflight, crearPuertosPgSondaPreflight } from './sonda-postgres-preflight';
import { crearPuertosPostgresSesionControl } from './transporte-postgres-sesion-control';

const maxMensaje = 32 * 1024;
const clave = [0x454245, 1] as const;

function fallo(): Error {
  return new Error('El canal del control piloto no pudo confirmarse.');
}

export function objeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

export async function* mensajesPiloto(entrada: Readable): AsyncGenerator<unknown> {
  entrada.setEncoding('utf8');
  let pendiente = '';
  for await (const fragmento of entrada) {
    if (typeof fragmento !== 'string') throw fallo();
    const lineas = fragmento.split('\n');
    for (let i = 0; i < lineas.length; i++) {
      pendiente += lineas[i];
      if (Buffer.byteLength(pendiente) > maxMensaje) throw fallo();
      if (i === lineas.length - 1) break;
      yield JSON.parse(pendiente) as unknown;
      pendiente = '';
    }
  }
  if (pendiente !== '') throw fallo();
}

export function escribirPiloto(salida: Writable, mensaje: object): Promise<void> {
  const texto = JSON.stringify(mensaje);
  if (Buffer.byteLength(texto) > maxMensaje) return Promise.reject(fallo());
  return new Promise((resolve, reject) => salida.write(texto + '\n', error => error ? reject(fallo()) : resolve()));
}

// La entrada procede del proceso del host unido a stdin mediante Docker. El
// servicio no escucha en la red y no acepta comandos SQL ni credenciales por RPC.
export async function servirControlPiloto(entrada: Readable, salida: Writable, entorno: NodeJS.ProcessEnv): Promise<void> {
  const passwordExplicita = entorno.DB_PASSWORD;
  if (entorno.NODE_ENV !== 'test' || entorno.DB_USER !== 'origen_test_app' ||
    entorno.DB_NAME !== 'origen_test' || entorno.DB_PORT !== '5432' || entorno.DB_HOST !== 'db-test' ||
    !passwordExplicita || passwordExplicita.trim() !== passwordExplicita) throw fallo();
  const password: string = passwordExplicita;

  let sesion: SesionControlVerificable | undefined;
  let sondeado: string | undefined;
  let siguiente = 1;
  let cerrado = false;
  async function atender(mensaje: Record<string, unknown>): Promise<object> {
    if (mensaje.tipo === 'inicio') {
      if (siguiente !== 2 || platform !== 'linux') throw fallo();
      return { listo: true };
    }
    if (siguiente <= 2 || cerrado) throw fallo();
    const inventario: InventarioDocker | undefined = objeto(mensaje.inventario) ? mensaje.inventario : undefined;
    switch (mensaje.tipo) {
      case 'sonda': {
        if (!inventario || sesion || sondeado) throw fallo();
        const sonda = await abrirSondaPostgresPreflight(inventario, { usuario: 'origen_test_app', password }, crearPuertosPgSondaPreflight());
        let resultado;
        try {
          const observada = await sonda.observarSesion();
          const catalogo = await sonda.leerCatalogo();
          if (!observada || catalogo?.esquemaVerificado !== true || catalogo.catalogoVacio !== true) throw fallo();
          resultado = { observada, catalogo };
        } finally {
          if (await sonda.cerrar() !== 'confirmado') throw fallo();
        }
        sondeado = JSON.stringify(inventario);
        return resultado;
      }
      case 'abrir': {
        if (!inventario?.destino || !inventario.ruta || !sondeado ||
          sesion || JSON.stringify(inventario) !== sondeado ||
          inventario.ruta.host !== entorno.DB_HOST || inventario.destino.base !== entorno.DB_NAME) throw fallo();
        sesion = await conectarSesionControl({
          destino: inventario.destino, ruta: inventario.ruta, usuario: 'origen_test_app', password,
        }, crearPuertosPostgresSesionControl(inventario));
        return { valido: await sesion.validarDestino(inventario.destino), backend: sesion.identidadBackend() };
      }
      case 'bloquear':
        if (!sesion) throw fallo();
        return { propio: await sesion.intentarBloqueo(clave) };
      case 'vigilar':
        if (!sesion) throw fallo();
        await sesion.verificarBloqueo();
        return { vigente: !sesion.perdida.aborted };
      case 'liberar':
        if (!sesion) throw fallo();
        await sesion.liberarBloqueo();
        return { liberado: true };
      case 'cerrar':
        if (!sesion) throw fallo();
        await sesion.cerrar();
        sesion = undefined;
        cerrado = true;
        return { cerrado: true };
      default: throw fallo();
    }
  }
  try {
    for await (const mensaje of mensajesPiloto(entrada)) {
      if (!objeto(mensaje) || mensaje.id !== siguiente++) throw fallo();
      try {
        const resultado = await atender(mensaje);
        await escribirPiloto(salida, { id: mensaje.id, ok: true, resultado });
      } catch {
        await escribirPiloto(salida, { id: mensaje.id, ok: false });
        throw fallo();
      }
    }
  } finally {
    if (sesion) await sesion.cerrar().catch(() => { throw fallo(); });
  }
}

if (require.main === module) {
  void servirControlPiloto(process.stdin, process.stdout, process.env).catch(() => {
    process.stderr.write('No se pudo mantener el control piloto.\n');
    process.exitCode = 1;
  }).finally(() => process.stdin.destroy());
}
