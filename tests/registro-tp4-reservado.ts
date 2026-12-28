import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { copiarInventarioAutorizado, type AlcanceSeguridad, type PuertosAdmisionSeguridad } from '../scripts/testing/admision-seguridad';
import type { SeleccionCalificada } from '../scripts/testing/bootstrap-reserva';
import type { PuertosTransporteHttpSeguridad } from '../scripts/testing/transporte-http-seguridad';
import { registroSeguridadCa31 } from '../scripts/testing/registro-seguridad-tp4';
import type { PuertosOperaciones } from '../src/testing/operaciones-reserva';
import { conCasoDiagnosticoTp4, vigenciaHttpReservada } from '../src/testing/vigencia-http-reservada';
import type { Sesion } from '../src/tipos';
import { prepararAutenticacionTp4Reservada, prepararComposicionCa31 } from './autenticacion-tp4-reservada';
import { crearDobleConexionTp4 } from './conexion-tp4-reservada';
import type { AccesosPedidosTp4 } from './pedidos-tp4-reservados';
import { prepararCookiesTp4Reservadas, prepararSesionTp4Reservada } from './sesion-tp4-reservada';

const cambio = 'adaptacion-tests-tp4-csrf-graphql';
const seguridad = 'tests/seguridad.test.ts';
const cookies = 'tests/seguridad-sesion-cookies.test.ts';

const registros = {
  sesion: {
    archivo: seguridad, bloque: 'Seguridad · Token CSRF GraphQL reservado',
    titulos: {
      'CA-66': 'CA-66: lee el token GraphQL sin modificar la sesión',
      'CA-67': 'CA-67: devuelve null y cancela la escritura sin sesión válida',
      'CA-70': 'CA-70: envía directamente las operaciones de sesión y los pedidos anónimos',
      'CA-71': 'CA-71: el logout invalida la sesión en el servidor',
    },
  },
  'crear-pedido': {
    archivo: seguridad, bloque: 'Seguridad · CSRF',
    titulos: { 'CA-72': 'CA-72: rechaza el alta sin token y confirma el pedido con token propio' },
  },
  'imagenes-ruta': {
    archivo: seguridad, bloque: 'Seguridad · Validación de entrada',
    titulos: {
      'CA-73': 'CA-73: rechazo de HTML con ambos nombres',
      'CA-74': 'CA-74: nombre peligroso con contenido permitido',
    },
  },
  administracion: {
    archivo: seguridad, bloque: 'Seguridad · Inyección de comandos',
    titulos: {
      'CA-75': 'CA-75: separador de comandos',
      'CA-76': 'CA-76: encadenamiento de comandos',
    },
  },
  'sesion-cookies': {
    archivo: cookies, bloque: 'Seguridad · Cookies mal codificadas',
    titulos: {
      'CA-1': 'CA-1: reconoce la sesión aunque haya otra cookie mal codificada',
      'CA-2': 'CA-2: trata una cookie sid mal codificada como una petición sin sesión',
      'CA-3': 'CA-3: sigue decodificando una cookie bien codificada',
    },
  },
} as const;

type Capacidad = keyof typeof registros;
type Ejecutar = () => Promise<void>;
type Definicion = { readonly archivo: string; readonly bloque: string; readonly titulos: Readonly<Record<string, string>> };
type Puertos = Omit<PuertosTransporteHttpSeguridad<
  { req: IncomingMessage; res: ServerResponse }, ReturnType<typeof import('supertest')>
>, 'crearCliente'> & { readonly almacenSesiones: Map<string, Sesion> };
type Operaciones = Pick<PuertosOperaciones, 'sesion' | 'retenerBarrera'>;

function esCapacidad(nombre: string): nombre is Capacidad {
  return Object.hasOwn(registros, nombre);
}

export function registroNodeTp4Reservado(seleccion?: SeleccionCalificada) {
  const ca31 = registroSeguridadCa31(seleccion);
  if (ca31) return ca31;
  if (seleccion?.cambio !== cambio || seleccion.capacidades.length !== 1) return;
  const [capacidad] = seleccion.capacidades;
  if (!esCapacidad(capacidad)) return;
  const { archivo, bloque, titulos }: Definicion = registros[capacidad];
  if (archivo !== seleccion.archivo || bloque !== seleccion.bloque) return;
  const casos = Object.entries(titulos).map(([criterio, titulo], indice) => ({
    titulo, numero: indice + 1,
    caso: { cambio, archivo, bloque, capacidad, criterio, tipo: 'caso' as const },
  }));
  return { archivo, bloque, casos };
}

interface RegistroActivo {
  readonly archivo: string;
  readonly bloque: string;
  readonly casos: readonly { titulo: string; ejecutar: Ejecutar }[];
}

const activo = new AsyncLocalStorage<RegistroActivo>();

export function tomarRegistroTp4Reservado(archivo: string): RegistroActivo | undefined {
  const vigencia = vigenciaHttpReservada.getStore();
  if (!vigencia) return;
  const registro = activo.getStore();
  assert.ok(!vigencia.aborted && registro?.archivo === archivo, 'Falta el registro reservado TP4 de este archivo.');
  return registro;
}

export function prepararRegistroTp4Reservado() {
  let doble: ReturnType<typeof crearDobleConexionTp4> | undefined;
  let autenticacion: ReturnType<typeof prepararAutenticacionTp4Reservada> | undefined;
  let composicionCa31: ReturnType<typeof prepararComposicionCa31> | undefined;
  let alcanceActivo: AlcanceSeguridad | undefined;
  let terminoCarga = false;

  const cargarDobleConexionTp4: NonNullable<PuertosAdmisionSeguridad['cargarDobleConexionTp4']> = async () => {
    assert.ok(!doble && !alcanceActivo, 'La precarga TP4 de conexión ya se solicitó.');
    doble = crearDobleConexionTp4(true);
    return doble;
  };

  const abrirCasoHttp: NonNullable<PuertosAdmisionSeguridad['abrirCasoHttp']> = username => {
    if (composicionCa31) return composicionCa31.abrirCasoHttp(username);
    assert.ok(autenticacion && activo.getStore(), 'Falta el caso autenticado de la selección reservada TP4.');
    return autenticacion.abrirCasoHttp(username);
  };

  const confirmarFinCasosAdmin: NonNullable<PuertosAdmisionSeguridad['confirmarFinCasos']> = async (alcance, vigencia) =>
    terminoCarga && alcance === alcanceActivo && !vigencia.aborted &&
      (composicionCa31 ?? autenticacion)?.confirmarFinAdmin()
      ? 'confirmado' : 'incierto';

  return {
    cargarDobleConexionTp4,
    abrirCasoHttp,
    confirmarFinCasosAdmin,
    async conRegistro<T>(
      alcance: AlcanceSeguridad, puertos: Puertos, operaciones: Operaciones,
      accesosPedidos: AccesosPedidosTp4 | undefined, cargarSuite: () => Promise<T>,
    ): Promise<T> {
      const ambito = vigenciaHttpReservada.getStore();
      const seleccion = alcance.participante.seleccionCalificada;
      const registro = registroNodeTp4Reservado(seleccion);
      const inventario = seleccion && copiarInventarioAutorizado(seleccion, alcance.inventario);
      assert.ok(!alcanceActivo && !activo.getStore() && process.env.NODE_ENV === 'test' &&
        alcance.participante.modo === 'test' && ambito && !ambito.aborted && !operaciones.sesion.perdida.aborted &&
        registro && inventario && registro.casos.length === inventario.length,
      'Falta el ámbito, la selección o el inventario exacto de TP4.');
      const capacidad = registro.casos[0].caso.capacidad;
      assert.equal(Boolean(doble), capacidad === 'administracion', 'La selección no coincide con la precarga de conexión.');
      alcanceActivo = alcance;

      if (registroSeguridadCa31(seleccion)) {
        const { conRegistroCa31 } = await import('./imagenes-csrf-ca31');
        composicionCa31 = prepararComposicionCa31(alcance, puertos, operaciones);
        const resultado = await conRegistroCa31(alcance, composicionCa31,
          () => conCasoDiagnosticoTp4('CA-31', cargarSuite));
        terminoCarga = true;
        return resultado;
      }

      let ejecutar: Readonly<Record<string, Ejecutar>>;
      if (capacidad === 'sesion-cookies') {
        const casos = prepararCookiesTp4Reservadas(alcance, puertos, operaciones);
        ejecutar = { 'CA-1': casos.cookieAjenaCa1, 'CA-2': casos.sidInvalidaCa2, 'CA-3': casos.sidCodificadaCa3 };
      } else {
        const casos = prepararAutenticacionTp4Reservada(alcance, puertos, operaciones, accesosPedidos, doble);
        autenticacion = casos;
        switch (capacidad) {
          case 'sesion': {
            const sesion = prepararSesionTp4Reservada(alcance, puertos, operaciones);
            ejecutar = {
              'CA-66': sesion.lecturaCa66, 'CA-67': sesion.ausenciaCa67,
              'CA-70': () => casos.sesionCa70(), 'CA-71': casos.logoutCa71,
            };
            break;
          }
          case 'crear-pedido':
            ejecutar = { 'CA-72': casos.pedidosCa72 };
            break;
          case 'imagenes-ruta':
            ejecutar = { 'CA-73': casos.imagenesCa73, 'CA-74': casos.imagenCa74 };
            break;
          case 'administracion':
            ejecutar = { 'CA-75': () => casos.conexionTp4('CA-75'), 'CA-76': () => casos.conexionTp4('CA-76') };
            break;
        }
      }
      const resultado = await activo.run({
        archivo: registro.archivo, bloque: registro.bloque,
        casos: registro.casos.map(({ caso, titulo }) => ({
          titulo, ejecutar: () => conCasoDiagnosticoTp4(caso.criterio, ejecutar[caso.criterio]),
        })),
      }, cargarSuite);
      terminoCarga = true;
      return resultado;
    },
  };
}
