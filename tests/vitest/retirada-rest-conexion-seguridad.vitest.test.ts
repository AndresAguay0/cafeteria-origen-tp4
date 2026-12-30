import type { RequestListener } from 'node:http';
import request from 'supertest';
import { afterAll, afterEach, expect, test, vi } from 'vitest';
import app from '../../src/app';
import { sesiones } from '../../src/middleware/sesion';
import { crearDobleConexionTp4 } from '../conexion-tp4-reservada';
import { enviarGraphql } from '../transporte-csrf-tp4';

const { spawn } = vi.hoisted(() => ({ spawn: vi.fn() }));

vi.mock('child_process', () => ({ spawn }));

vi.mock('graphql', async () => {
  const { createRequire } = await import('node:module');
  return createRequire(__filename)('graphql') as typeof import('graphql');
});

const sid = 'conexion-admin-aislada';
const operacion = {
  operationName: 'ProbarConexion',
  query: 'mutation ProbarConexion($host: String!) { probarConexion(host: $host) { comando salida error } }',
};
const usuario = { id: 1, username: 'admin-aislado', nombre: null, rol: 'admin' } as const;

function abrirSesion() {
  sesiones.set(sid, {
    usuario, csrfToken: 'token-aislado', creadaEn: Date.now(), expiraEn: Date.now() + 60_000,
  });
}

afterEach(() => {
  sesiones.delete(sid);
  spawn.mockReset();
});

afterAll(() => app.detenerApollo());

const hostsRechazados = ['fuera-de-lista.invalid', '127.0.0.2'] as const;
type HostDefensivo = '127.0.0.1' | typeof hostsRechazados[number];

test.each(hostsRechazados)(
  'probarConexion rechaza un host inocuo fuera de la lista exacta (%s) sin invocar el ejecutor',
  async host => {
    abrirSesion();
    const doble = crearDobleConexionTp4(true);
    spawn.mockImplementation(doble.spawn);
    const trabajos: Promise<void>[] = [];
    const atender: RequestListener = (req, res) => {
      void doble.atenderConRegistro(trabajo => { trabajos.push(trabajo); }, async () => { app(req, res); });
    };
    const cliente = request(atender);
    const probar = async (valor: HostDefensivo) => {
      const respuesta = await enviarGraphql(cliente, { ...operacion, variables: { host: valor } }, 'sid=' + sid);
      expect(respuesta.headers['content-type']).toMatch(/application\/json/);
      expect(respuesta.status).toBe(200);
      return respuesta;
    };

    doble.iniciarCalibracion();
    const calibracion = await probar('127.0.0.1');
    expect(calibracion.body).toEqual({
      data: { probarConexion: { comando: 'ping -c 3 127.0.0.1', salida: 'Respuesta simulada de ping\n', error: null } },
    });
    expect(trabajos).toHaveLength(1);
    await Promise.all(trabajos);
    doble.comprobarCalibracionYReiniciar({
      status: calibracion.status, body: calibracion.body.data.probarConexion,
    });
    expect(spawn).toHaveBeenCalledExactlyOnceWith('ping', ['-c', '3', '127.0.0.1'], { shell: false });
    spawn.mockClear();
    trabajos.length = 0;

    const rechazo = await probar(host);
    expect(rechazo.body).toEqual({
      data: null,
      errors: [{ message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } }],
    });
    expect(rechazo.text).not.toContain(host);
    expect(spawn).not.toHaveBeenCalled();
    expect(trabajos).toHaveLength(0);
    expect(doble.trabajosPendientes()).toHaveLength(0);
    expect(sesiones.get(sid)?.usuario).toBe(usuario);
  },
);

test('la ruta REST retirada devuelve el 404 JSON a ADMIN sin llamar al ejecutor', async () => {
  abrirSesion();
  const respuesta = await request(app).post('/api/admin/probar-conexion')
    .set('Cookie', 'sid=' + sid)
    .send({ host: '127.0.0.1' })
    .expect(404);
  expect(respuesta.body).toEqual({ error: 'Ruta no encontrada.' });
  expect(spawn).not.toHaveBeenCalled();
});
