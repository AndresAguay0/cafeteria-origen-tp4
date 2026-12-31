import { resolve } from 'node:path';
import { run } from 'node:test';
import { finished } from 'node:stream/promises';
import { Server } from 'node:http';
import type { InstalacionProveedorReservado } from '../../src/testing/proveedor-conexiones-reservadas';
import type { InventarioDocker } from '../../src/testing/reserva-exclusiva';
import { arrancarPedidosReservados, obtenerReservaPedidos } from '../../tests/adopcion-reserva-pedidos';
import type { CanalParticipante, EntradaParticipante } from './bootstrap-reserva';
import { coincideSeleccionPiloto, seleccionPedidosDocker } from './supervisor-piloto-docker';
import { conTransportePostgresReservado } from './transporte-postgres-reservado';

const archivo = resolve(__dirname, '../../tests/pedidos.test.ts');
const esperados = [
  { nombre: 'CA-19: GraphQL acepta 20 unidades y calcula el total', nivel: 1 },
  { nombre: 'CA-20: GraphQL admite omisiones válidas y rechaza 21 unidades', nivel: 1 },
  { nombre: 'sin mesa', nivel: 2 },
  { nombre: 'sin cliente', nivel: 2 },
  { nombre: 'cantidad 21', nivel: 2 },
] as const;

export async function ejecutarCasosPedidos(signal: AbortSignal): Promise<void> {
  const errores: unknown[] = [];
  const pendientes = new Set(esperados);
  let gruposOmitidos = 0;
  let gruposEjecutados = 0;
  // La suite histórica se registra omitida en el mismo proceso que instaló la guarda.
  const eventos = run({ files: [archivo], isolation: 'none', concurrency: 1, signal });
  eventos.on('test:fail', ({ details }) => { errores.push(details.error); });
  eventos.on('test:pass', ({ details, name, nesting, skip, todo }) => {
    if (details.type === 'suite' && nesting === 0 && !todo) {
      if (name === 'Pedidos' && skip) { gruposOmitidos++; return; }
      if (name === 'Pedidos reservados' && !skip) { gruposEjecutados++; return; }
    }
    const esperado = esperados.find(({ nombre, nivel }) => name === nombre && nesting === nivel);
    if (details.type === 'suite' || !esperado || skip || todo || !pendientes.delete(esperado)) {
      errores.push(new Error('Se observó un caso no autorizado o incompleto en la selección de pedidos.'));
    }
  });
  const fin = finished(eventos, { cleanup: true });
  eventos.resume();
  // Con isolation: 'none', Node cierra el stream en beforeExit. El IPC
  // sigue operativo, pero su listener no debe impedir llegar a beforeExit.
  // Cada autorización pendiente conserva su propio temporizador referenciado.
  const canal = process.channel;
  canal?.unref();
  try {
    await fin;
  } finally {
    if (process.connected) canal?.ref();
  }
  signal.throwIfAborted();
  if (pendientes.size || gruposOmitidos !== 1 || gruposEjecutados !== 1) {
    errores.push(new Error('La selección reservada de pedidos quedó incompleta.'));
  }
  if (errores.length) throw new AggregateError(errores, 'Falló la selección reservada de pedidos.');
}

const muffin = ['Muffin de chocolate', 'pasteleria', true, 2500] as const;
const insertarMuffin = `INSERT INTO public.productos (nombre, tipo, activo, precio_base)
  SELECT $1, $2, $3, $4 WHERE NOT EXISTS (SELECT 1 FROM public.productos)
  RETURNING id`;
const insertarMuffinLocal = `INSERT INTO public.productos (nombre, tipo, activo, precio_base)
  SELECT $1, $2, $3, $4 WHERE NOT EXISTS (SELECT 1 FROM public.productos WHERE nombre = $1)
  RETURNING id`;
const borrarMuffin = `DELETE FROM public.productos
  WHERE id = $1 AND nombre = $2 AND tipo = $3 AND activo = $4 AND precio_base = $5
  RETURNING id`;

async function ejecutarHttpReservado(signal: AbortSignal): Promise<void> {
  const escuchar = Server.prototype.listen;
  const escucharEnLoopback: (this: Server, puerto: number, host: string) => Server = escuchar;
  const abiertos = new Set<Server>();
  const errores: unknown[] = [];
  let iniciados = 0;
  // Supertest 7.3.2 pide loopback y un puerto efímero. En este proceso solo se
  // permite ese bind y se exige evidencia de cierre de cada servidor abierto.
  Server.prototype.listen = function (this: Server, ...argumentos: unknown[]) {
    signal.throwIfAborted();
    if (argumentos.length !== 2 || argumentos[0] !== 0 || argumentos[1] !== '127.0.0.1') {
      throw new Error('El listener HTTP de pedidos requiere loopback privado.');
    }
    abiertos.add(this);
    this.once('close', () => abiertos.delete(this));
    this.once('error', error => { errores.push(error); });
    this.once('listening', () => {
      const direccion = this.address();
      if (!direccion || typeof direccion === 'string' || direccion.address !== '127.0.0.1' || direccion.port <= 0) {
        errores.push(new Error('No se acreditó la dirección del listener de pedidos.'));
        this.close();
      }
      iniciados++;
    });
    return escucharEnLoopback.call(this, 0, '127.0.0.1');
  };
  try {
    await ejecutarCasosPedidos(signal);
    if (!iniciados || abiertos.size) errores.push(new Error('No se confirmó el ciclo de escucha HTTP de pedidos.'));
  } catch (error) {
    errores.push(error);
  } finally {
    Server.prototype.listen = escuchar;
    await Promise.all([...abiertos].map(servidor => new Promise<void>(resolver => {
      servidor.close(error => { if (error) errores.push(error); resolver(); });
      servidor.closeAllConnections();
    })));
  }
  if (errores.length) throw new AggregateError(errores, 'Falló la escucha privada o el cierre de pedidos.');
}

export async function ejecutarParticipantePedidos(
  entrada: EntradaParticipante,
  canal: CanalParticipante,
  instalacion: Omit<InstalacionProveedorReservado, 'proposito'>,
  autorizarEscucha: () => Promise<boolean>,
  modalidad: 'piloto' | 'local' = 'piloto',
): Promise<void> {
  if (!coincideSeleccionPiloto(
    seleccionPedidosDocker, entrada.solicitud.seleccion, entrada.solicitud.capacidades, entrada.solicitud.seleccionCalificada,
  )) {
    throw new Error('Selección operativa de pedidos no autorizada.');
  }
  const signal = AbortSignal.any([canal.desconexion, instalacion.puertos.sesion.perdida]);
  const salida = await arrancarPedidosReservados(entrada, canal, instalacion, async () => {
    const reserva = obtenerReservaPedidos();
    const { preparacion } = reserva;
    if (!preparacion) throw new Error('Falta la conexión de preparación autorizada.');
    const errores: unknown[] = [];
    let id: number | undefined;
    let poolPeticion: Awaited<typeof import('../../src/db')>['pool'] | undefined;
    try {
      const alta = await preparacion.query<{ id: number }>(modalidad === 'local' ? insertarMuffinLocal : insertarMuffin, [...muffin]);
      const producto = alta.rows[0];
      if (alta.rowCount === 1 && alta.rows.length === 1 && Number.isSafeInteger(producto.id) && producto.id > 0) {
        id = producto.id;
      } else if (modalidad !== 'local' || alta.rowCount !== 0 || alta.rows.length !== 0) {
        throw new Error('No se acreditó la preparación individual del Muffin de chocolate.');
      }
      // El hook reservado comprueba los atributos del fixture preexistente. Solo se retira una fila propia.
      await reserva.verificar();
      if (!await autorizarEscucha()) throw new Error('No se autorizó la escucha privada de pedidos.');
      signal.throwIfAborted();
      poolPeticion = (await import('../../src/db')).pool;
      await ejecutarHttpReservado(signal);
    } catch (error) {
      errores.push(error);
    }
    try {
      if (id !== undefined) {
        await reserva.verificar();
        const baja = await reserva.limpieza.query<{ id: number }>(borrarMuffin, [id, ...muffin]);
        if (baja.rowCount !== 1 || baja.rows.length !== 1 || baja.rows[0].id !== id) {
          throw new Error('No se confirmó el retiro del producto propio de pedidos.');
        }
        await reserva.verificar();
      }
    } catch (error) {
      errores.push(error);
    }
    try { await poolPeticion?.end(); } catch (error) { errores.push(error); }
    if (errores.length) throw new AggregateError(errores, 'Falló la ejecución reservada o la limpieza de pedidos.');
  });
  if (salida.codigoSalida !== 0) throw new Error('No se acreditó el participante de pedidos.');
}

export async function ejecutarParticipantePedidosPostgres(
  entrada: EntradaParticipante,
  canal: CanalParticipante,
  inventario: Readonly<InventarioDocker>,
  password: string,
  instalacion: Omit<InstalacionProveedorReservado, 'proposito' | 'adquirir' | 'contexto'> & {
    contexto: Omit<InstalacionProveedorReservado['contexto'], 'capacidades'>;
  },
  autorizarEscucha: () => Promise<boolean>,
): Promise<void> {
  await conTransportePostgresReservado(inventario, password, {
    ...instalacion,
    contexto: { ...instalacion.contexto, capacidades: ['preparacion', 'peticion', 'persistencia', 'limpieza'] },
  }, acreditada => ejecutarParticipantePedidos(entrada, canal, acreditada, autorizarEscucha));
}
