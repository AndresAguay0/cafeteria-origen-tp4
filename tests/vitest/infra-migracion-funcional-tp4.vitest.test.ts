import { execFileSync } from 'node:child_process';
import { expect, it, vi } from 'vitest';
import { validarEntornoTesting } from '../../src/testing/arranque';
import { ejecutarEntrada } from '../../scripts/testing/bootstrap-reserva';
import { ejecutarMigracionFuncionalLocal } from '../../scripts/testing/runner-funcional-local';

vi.mock('../../scripts/testing/custodia-postgres-local', () => ({
  abrirCustodiaLocal: async () => ({
    sistema: 'windows', registro: 'registro-simulado',
    perfil: { ruta: { host: '127.0.0.1', puerto: 15432 } },
  }),
}));
vi.mock('../../scripts/testing/almacen-marcas-disco', () => ({ crearAlmacenMarcasDisco: () => ({}) }));
vi.mock('../../scripts/testing/bootstrap-reserva', async importar => {
  const real = await importar<typeof import('../../scripts/testing/bootstrap-reserva')>();
  return { ...real, ejecutarEntrada: vi.fn(real.ejecutarEntrada) };
});

it('CA-AM-3: el entorno reservado de E entrega las variables exigidas por la fixture', async () => {
  const entrada: NodeJS.ProcessEnv = {
    NODE_ENV: 'test', DB_HOST: '127.0.0.1', DB_PORT: '15432', DB_NAME: 'origen_test',
    DB_USER: 'origen_test_app', DB_PASSWORD: 'base-simulada', SESSION_SECRET: 'sesion-simulada',
    TEST_RESET_TOKEN: 'a'.repeat(64), TEST_CLIENT_PASSWORD: 'cliente-simulado',
    TEST_BARISTA_PASSWORD: 'barista-simulado', ORIGEN_RESERVA_LOCAL: 'constancia-simulada',
    VARIABLE_NO_AUTORIZADA: 'valor-simulado',
  };
  const real = vi.mocked(ejecutarEntrada).getMockImplementation()!;
  const validar = vi.fn(validarEntornoTesting);
  vi.mocked(ejecutarEntrada).mockImplementationOnce((solicitud, politica) => real(solicitud, politica, async ({ entorno }) => {
    validar(entorno);
    return { codigoSalida: Object.hasOwn(entorno, 'VARIABLE_NO_AUTORIZADA') ? 1 : 0 };
  }));

  const execArgv = process.execArgv;
  process.execArgv = ['--import', 'tsx'];
  try {
    const aceptado = await ejecutarMigracionFuncionalLocal(entrada);
    expect(validar).toHaveBeenCalledOnce();
    expect(aceptado, 'El validador existente debe aceptar el entorno explícito de E').toBe(true);
  } finally {
    process.execArgv = execArgv;
  }
});

it('CA-AM-5: E instala el observador en el prototipo CommonJS de Apollo', () => {
  // Ejecutar bajo tsx conserva la resolución distinta de import() y require().
  execFileSync(process.execPath, ['--import', 'tsx', '--eval', `
    const assert = require('node:assert/strict');
    const { ApolloServer } = require('@apollo/server');
    const rutaAdmision = require.resolve('./tests/adopcion-reserva-migracion-funcional-tp4.ts');
    const rutaHttp = require.resolve('./scripts/testing/http-seguridad-tp4.ts');
    const finDeObservacion = new Error('Fin de la regresión aislada');
    let prototipo;
    require.cache[rutaAdmision] = { exports: { ...require(rutaAdmision),
      arrancarMigracionFuncionalReservada: async (_, { cargarSuite }) => cargarSuite(),
    } };
    require.cache[rutaHttp] = { exports: { observarHttpTp4: () => ({ observarApollo(recibido) {
      prototipo = recibido;
      throw finDeObservacion;
    } }) } };
    const { ejecutarParticipanteMigracionFuncional } = require('./scripts/testing/participante-migracion-funcional.ts');
    const vigente = new AbortController().signal;
    const instalacion = { acreditarParticipante: async () => true, puertos: { sesion: { perdida: vigente } } };
    (async () => {
      await assert.rejects(ejecutarParticipanteMigracionFuncional(
        {}, { desconexion: vigente }, instalacion, async () => true, () => {}),
        error => error instanceof AggregateError && error.errors.includes(finDeObservacion));
      assert.ok(prototipo === ApolloServer.prototype, 'E debe observar el prototipo CommonJS');
    })().catch(error => { console.error(error); process.exitCode = 1; });
  `], { timeout: 30000 });
}, 35000);
