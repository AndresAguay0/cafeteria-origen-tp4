import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { buildSchema, getOperationAST, GraphQLError, parse, validate } from 'graphql';
import { arrancarServidorTesting, validarEntornoTesting } from '../../src/testing/arranque';
import { ejecutarOperacionTesting, verificarPrivilegiosTesting,
  type ClienteTesting, type EstadoPrivilegiosTesting } from '../../src/testing/aislamiento';
import type { Control, Etapa, Resultado } from '../../scripts/e2e/contratos';
import { prepararYRecorrer } from '../../scripts/e2e/controlador';

const marca = () => randomBytes(32).toString('hex');
export function entorno() {
  return {
    NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '5432',
    DB_NAME: 'origen_test', DB_USER: 'origen_test_app',
    DB_PASSWORD: marca(), SESSION_SECRET: marca(), TEST_RESET_TOKEN: marca(),
    TEST_CLIENT_PASSWORD: marca(), TEST_BARISTA_PASSWORD: marca(), EXTRA: marca(),
  };
}

const esquema = buildSchema(['src/graphql/schema.graphql', 'src/testing/schema.graphql']
  .map(ruta => readFileSync(ruta, 'utf8')).join('\n'));
const origen = 'http://127.0.0.1:45001';
export const otro = 'http://127.0.0.1:45002';
type Fase = 'bloqueo' | 'servidor' | Etapa;
type Proceso = 'servidor' | 'navegador';

// Señales propuestas para los adaptadores. El doble emite eventos, nunca decide
// si cancelar, liberar o autorizar el destino.
export function escenario(reserva: { titular?: ClienteTesting } = {}) {
  const env = entorno();
  const { database, usuario, token } = validarEntornoTesting(env);
  const cambios: Partial<Record<Fase, Partial<EstadoPrivilegiosTesting>>> = {};
  const pasos: string[] = [];
  const expuesto: unknown[] = [];
  const destinos: string[] = [];
  const resultados: Resultado[] = [];
  const perdida = new AbortController();
  const caida = new AbortController();
  const opciones = {
    escucha: origen, destino: origen, tokenEsperado: token,
    despuesDeReset: () => {}, cierre: async (_proceso: Proceso) => {},
    fin: { servidor: Promise.resolve(), navegador: Promise.resolve() },
  };

  function cliente(fase: Fase): ClienteTesting {
    let cerrado = false;
    return {
      async query(sql) {
        if (cerrado) throw new Error('Conexión cerrada');
        if (!sql.includes('current_database()')) {
          pasos.push(fase + ':' + sql);
          return { rows: [] };
        }
        pasos.push(fase + ':verificar');
        return { rows: [{
          database, username: usuario, session_username: usuario,
          superuser: false, createdb: false, createrole: false, replication: false,
          bypassrls: false, heredaPrivilegiosIncompatibles: false, grantsFueraDeTesting: false,
          ...cambios[fase],
        }] };
      },
      release() { cerrado = true; pasos.push(fase + ':desconectar'); },
    };
  }

  // Validar contra ambos SDL sin ejecutar GraphQL ni importar la app.
  const enviar: typeof fetch = async (url, init) => {
    const req = new Request(url, init);
    destinos.push(req.url);
    const cuerpo = await req.text();
    const recibido = req.headers.get('X-Test-Token') ?? undefined;
    expuesto.push(req.url, cuerpo, Array.from(req.headers).filter(([k]) => k !== 'x-test-token'));
    const doc = parse(JSON.parse(cuerpo).query);
    const op = getOperationAST(doc);
    const campo = op?.selectionSet.selections[0];
    if (req.method !== 'POST' || req.redirect === 'follow' || req.credentials !== 'omit' ||
        req.headers.has('cookie') || req.headers.get('content-type') !== 'application/json' ||
        validate(esquema, doc).length || op?.operation !== 'mutation' ||
        op.selectionSet.selections.length !== 1 || campo?.kind !== 'Field') return new Response(null, { status: 400 });
    const etapa = campo.name.value;
    if (etapa !== 'resetear' && etapa !== 'sembrar') return new Response(null, { status: 400 });
    pasos.push(etapa);
    const conexion = cliente(etapa);
    try {
      await ejecutarOperacionTesting({
        token: recibido, tokenEsperado: opciones.tokenEsperado,
        databaseEsperada: database, usernameEsperado: usuario,
        adquirirCliente: async () => conexion,
        async escribir(actual) {
          pasos.push(etapa + (actual === conexion ? ':escribir' : ':otra conexión'));
        },
      });
    } catch (error) {
      if (!(error instanceof GraphQLError)) throw error;
      return Response.json({ errors: [{ message: env.EXTRA, extensions: error.extensions }] });
    }
    if (etapa === 'resetear') opciones.despuesDeReset();
    return Response.json({ data: { [etapa]: true } });
  };

  const control: Control = {
    entorno: env, origen, puertoAutorizado: 5432, plazoMs: 500,
    signal: new AbortController().signal,
    async conectar() {
      pasos.push('conectar');
      const dedicada = cliente('bloqueo');
      return {
        perdida: perdida.signal,
        async validar() { await verificarPrivilegiosTesting(dedicada, database, usuario); return true; },
        async bloquear() {
          pasos.push('bloquear');
          if (reserva.titular) return false;
          reserva.titular = dedicada;
          return true;
        },
        async liberar() {
          pasos.push('liberar');
          if (reserva.titular === dedicada) delete reserva.titular;
        },
        async cerrar() { dedicada.release(); },
      };
    },
    async iniciar() {
      pasos.push('iniciar');
      await arrancarServidorTesting(env, {
        adquirirCliente: async () => cliente('servidor'),
        escuchar() { pasos.push('escuchar'); },
      });
      return {
        listo: Promise.resolve(true), origen: opciones.escucha, caida: caida.signal,
        fin: opciones.fin.servidor, cerrar: () => opciones.cierre('servidor'),
      };
    },
    async consultar(url, init) {
      const req = new Request(url, init);
      expuesto.push(req.url, Array.from(req.headers), await req.text());
      pasos.push('sonda');
      return Response.json({ data: { yo: null } });
    },
    async navegador(vars, args) {
      expuesto.push(vars, args);
      pasos.push('abrir');
      return {
        fin: opciones.fin.navegador, cerrar: () => opciones.cierre('navegador'),
        async ejecutar(signal, origenVerificado?: string) {
          const caso = {
            origen: opciones.destino, origenVerificado, signal, token, enviar,
            async contexto() {
              pasos.push('contexto');
              return { async cerrar() { pasos.push('cerrar contexto'); } };
            },
            async recorrer() { pasos.push('recorrer'); },
          };
          const resultado = await prepararYRecorrer(caso);
          resultados.push(resultado);
          expuesto.push(resultado);
          return resultado.salida;
        },
      };
    },
  };
  return { control, cambios, pasos, opciones, perdida, caida, destinos, resultados, expuesto, env, enviar };
}
