import request from 'supertest';
import app from '../src/app';

async function consultar(): Promise<void> {
  const res = await request(app)
    .post('/graphql')
    .type('json')
    .send({ query: process.argv[2] })
    .timeout(5_000)
    .ok(() => true);

  const respuesta = { estado: res.status, tipo: res.type, cuerpo: res.body as unknown };
  await new Promise<void>((resolve, reject) => {
    if (!process.send) return reject(new Error('Falta el canal IPC'));
    process.send(respuesta, (error: Error | null) => error ? reject(error) : resolve());
  });
}

consultar()
  .catch((error: unknown) => {
    console.error('Fallo de petición o envío IPC', error);
    process.exitCode = 1;
  })
  .finally(() => {
    if (process.connected) process.disconnect();
  });
