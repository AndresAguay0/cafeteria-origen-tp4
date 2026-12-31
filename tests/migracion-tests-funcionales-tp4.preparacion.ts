import assert from 'node:assert/strict';
import { z } from 'zod';
import { anotarErrorCasoMigracion } from './migracion-funcional-recorrido';
import { anotarFalloReservaTp4, diagnosticoReservaTp4 } from '../src/testing/vigencia-http-reservada';
import type {
  Facturacion, ItemPedido, Mesa, MutationCrearPedidoArgs, MutationLoginArgs,
  Pedido, Producto, QueryPedidoArgs, Rol, Usuario,
} from '../src/graphql/generated/types';

// Cuerpos de los futuros tests. Este módulo no registra pruebas ni carga la aplicación.
// El participante reservado deberá aportar el transporte y los controles de propiedad.
type RespuestaGraphQL = { estado: number; cuerpo: unknown; setCookie: readonly string[] };
type VariablesGraphQL = MutationCrearPedidoArgs | MutationLoginArgs | QueryPedidoArgs | Record<string, never>;
type AgenteGraphQL = (peticion: {
  metodo: 'POST'; ruta: '/graphql'; tipo: 'application/json';
  json: { query: string; variables: VariablesGraphQL }; cookie?: string;
}) => Promise<RespuestaGraphQL>;

type UsuarioDelCaso = {
  id: number;
  username: string;
  password: string;
  registrarSidDevuelta(cookie: string): void;
};

type Agentes = { nuevoAgente(): AgenteGraphQL };
type Usuarios = {
  // La futura integración debe comprobar las sesiones previas y retirar las propias
  // incluso cuando la respuesta al login se pierda. La baja del usuario va después.
  conUsuario(rol: Rol, caso: (usuario: UsuarioDelCaso) => Promise<void>): Promise<void>;
};
type Pedidos = {
  // El futuro consumidor debe tomar la instantánea antes del POST y acreditar el ID.
  registrarIdDevuelto(id: string): Promise<void>;
  // Con ID acreditado, retira cabecera e ítems y compara la instantánea.
  // Sin ID acreditado, verifica el estado y retiene la reserva si hay incertidumbre.
  finalizarIntentoDePedido(idAcreditado: string | undefined): Promise<void>;
};

const LOGIN = `mutation Login($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) { id usuario rol }
}`;
const YO = `query Yo { yo { id usuario rol } }`;
const LOGOUT = `mutation Logout { logout }`;
const PRODUCTOS = `query Productos { productos { id nombre precio } }`;
const CREAR_PEDIDO = `mutation CrearPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) {
    id mesa { numero } cliente estado total
    items { producto { id nombre precio } cantidad subtotal }
  }
}`;
const PEDIDO = `query Pedido($id: ID!) {
  pedido(id: $id) {
    id mesa { numero } cliente estado total
    items { producto { id nombre precio } cantidad subtotal }
  }
}`;
const FACTURACION = `query Facturacion { facturacion { facturado pedidos } }`;

const dato = z.record(z.string(), z.unknown());
const idGraphQL = z.string().regex(/^[1-9][0-9]*$/);
const identidad = z.strictObject({
  id: idGraphQL, usuario: z.string().min(1), rol: z.enum(['ADMIN', 'MOZO', 'BARISTA', 'CLIENTE']),
}) satisfies z.ZodType<Pick<Usuario, 'id' | 'usuario' | 'rol'>>;
const producto = z.strictObject({
  id: idGraphQL, nombre: z.string().min(1), precio: z.number().int(),
}) satisfies z.ZodType<Pick<Producto, 'id' | 'nombre' | 'precio'>>;
const items = z.array(z.strictObject({
  producto, cantidad: z.number().int(), subtotal: z.number().int(),
}) satisfies z.ZodType<Pick<ItemPedido, 'cantidad' | 'subtotal'> & { producto: z.infer<typeof producto> }>);
const pedido = z.strictObject({
  id: idGraphQL,
  mesa: z.strictObject({ numero: z.number().int() }).nullable(),
  cliente: z.string().nullable(),
  estado: z.enum(['PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO', 'CANCELADO']),
  total: z.number().int(),
  items,
}) satisfies z.ZodType<Pick<Pedido, 'id' | 'cliente' | 'estado' | 'total'> & {
  mesa: Pick<Mesa, 'numero'> | null;
  items: z.infer<typeof items>;
}>;
const facturacion = z.strictObject({
  facturado: z.number().int(), pedidos: z.number().int(),
}) satisfies z.ZodType<Pick<Facturacion, 'facturado' | 'pedidos'>>;

function post(agente: AgenteGraphQL, query: string, variables: VariablesGraphQL = {}, cookie?: string) {
  return agente({ metodo: 'POST', ruta: '/graphql', tipo: 'application/json', json: { query, variables }, cookie });
}

function leerCampo<T>(respuesta: RespuestaGraphQL, campo: string, esquema: z.ZodType<T>): T {
  assert.equal(respuesta.estado, 200, `${campo}: estado HTTP`);
  const sobre = dato.safeParse(respuesta.cuerpo);
  assert.ok(sobre.success, `${campo}: falta el cuerpo GraphQL`);
  assert.ok(!Object.hasOwn(sobre.data, 'errors'), `${campo}: la respuesta contiene errors`);
  const datos = dato.safeParse(sobre.data.data);
  assert.ok(datos.success && Object.hasOwn(datos.data, campo), `${campo}: falta el campo en data`);
  const resultado = esquema.safeParse(datos.data[campo]);
  assert.ok(resultado.success, `${campo}: forma o tipo de respuesta inesperado`);
  return resultado.data;
}

function cookiesDeSesion(respuesta: RespuestaGraphQL) {
  return respuesta.setCookie.filter(cookie => cookie.startsWith('sid='));
}

async function iniciarSesion(agente: AgenteGraphQL, usuario: UsuarioDelCaso, rol: Rol) {
  const variables: MutationLoginArgs = { usuario: usuario.username, contrasena: usuario.password };
  const respuesta = await post(agente, LOGIN, variables);
  const cookies = cookiesDeSesion(respuesta);
  for (const cabecera of cookies) {
    const cookie = cabecera.split(';', 1)[0];
    if (/^sid=[^\s;,]+$/.test(cookie)) usuario.registrarSidDevuelta(cookie);
  }
  const esperada = { id: usuario.id.toString(10), usuario: usuario.username, rol };
  assert.deepEqual(leerCampo(respuesta, 'login', identidad), esperada);
  assert.equal(cookies.length, 1, 'login debe emitir una única cookie sid');
  const cookie = cookies[0].split(';', 1)[0];
  assert.ok(/^sid=[^\s;,]+$/.test(cookie), 'login debe emitir una sid no vacía');
  assert.deepEqual(leerCampo(await post(agente, YO, {}, cookie), 'yo', identidad), esperada);
  return cookie;
}

async function listar(visitante: AgenteGraphQL) {
  return leerCampo(await post(visitante, PRODUCTOS), 'productos', z.array(producto));
}

function porNombre(catalogo: readonly z.infer<typeof producto>[], nombre: string) {
  const coincidencias = catalogo.filter(fila => fila.nombre === nombre);
  assert.equal(coincidencias.length, 1, `Coincidencias exactas para ${nombre}`);
  return coincidencias[0];
}

function idDeLaRespuesta(respuesta: RespuestaGraphQL): string | undefined {
  // Se rescata únicamente el candidato retornado por la mutación, antes de las aserciones.
  const resultado = z.object({ data: z.object({ crearPedido: z.object({ id: idGraphQL }) }) })
    .safeParse(respuesta.cuerpo);
  return resultado.success ? resultado.data.data.crearPedido.id : undefined;
}

async function conPedido(
  visitante: AgenteGraphQL,
  control: Pedidos,
  variables: MutationCrearPedidoArgs,
  verificar: (creado: z.infer<typeof pedido>) => void | Promise<void>,
  verificarRestauracion?: () => Promise<void>,
) {
  const errores: unknown[] = [];
  const diagnostico = diagnosticoReservaTp4.getStore();
  const fallosPrevios = diagnostico?.fallos.length;
  let idAcreditado: string | undefined;
  try {
    const respuesta = await post(visitante, CREAR_PEDIDO, variables);
    const id = idDeLaRespuesta(respuesta);
    if (id !== undefined) {
      await control.registrarIdDevuelto(id);
      idAcreditado = id;
    }
    await verificar(leerCampo(respuesta, 'crearPedido', pedido));
  } catch (error) {
    if (diagnostico && diagnostico.fallos.length === fallosPrevios) anotarErrorCasoMigracion(error);
    errores.push(error);
  } finally {
    const antesLimpieza = diagnostico?.fallos.length;
    try {
      await control.finalizarIntentoDePedido(idAcreditado);
      if (idAcreditado !== undefined) await verificarRestauracion?.();
    } catch (error) {
      if (diagnostico && diagnostico.fallos.length === antesLimpieza) {
        anotarFalloReservaTp4({ origen: 'consumidor', etapa: 'limpieza', categoria: 'no-confirmado' });
      }
      errores.push(error);
    }
  }
  if (errores.length === 1) throw errores[0];
  if (errores.length > 1) throw new AggregateError(errores, 'Fallaron el pedido y la verificación de su limpieza.');
}

function verificarLineas(lineas: z.infer<typeof items>, esperadas: z.infer<typeof items>) {
  assert.equal(lineas.length, esperadas.length);
  for (const esperada of esperadas) {
    assert.deepEqual(lineas.filter(linea => linea.producto.id === esperada.producto.id), [esperada]);
  }
}

async function consultarPedido(agente: AgenteGraphQL, variables: QueryPedidoArgs, cookie?: string) {
  const encontrado = leerCampo(await post(agente, PEDIDO, variables, cookie), 'pedido', pedido);
  assert.equal(encontrado.id, variables.id);
  return encontrado;
}

async function leerFacturacion(admin: AgenteGraphQL, cookie: string) {
  return leerCampo(await post(admin, FACTURACION, {}, cookie), 'facturacion', facturacion);
}

export const casosMigracion = {
  'CA-1: login ADMIN exclusivo y consulta yo con su sid': async ({ nuevoAgente, conUsuario }: Agentes & Usuarios) => {
    await conUsuario('ADMIN', async usuario => {
      await iniciarSesion(nuevoAgente(), usuario, 'ADMIN');
    });
  },

  'CA-2: logout MOZO vence la sid e invalida la sesión original': async ({
    nuevoAgente, conUsuario,
  }: Agentes & Usuarios) => {
    await conUsuario('MOZO', async usuario => {
      const agente = nuevoAgente();
      const cookieOriginal = await iniciarSesion(agente, usuario, 'MOZO');
      const respuesta = await post(agente, LOGOUT, {}, cookieOriginal);
      assert.equal(leerCampo(respuesta, 'logout', z.boolean()), true);
      const cookies = cookiesDeSesion(respuesta);
      assert.equal(cookies.length, 1, 'logout debe emitir un único vencimiento de sid');
      const expira = /;\s*Expires=([^;]+)/i.exec(cookies[0]);
      assert.ok(/;\s*Max-Age=0\s*(;|$)/i.test(cookies[0]) ||
        (expira !== null && Date.parse(expira[1]) < Date.now()), 'logout debe vencer la cookie sid');
      assert.equal(leerCampo(await post(nuevoAgente(), YO, {}, cookieOriginal), 'yo', z.null()), null);
    });
  },

  'CA-3: catálogo público con siete nombres únicos y seis precios de referencia': async ({ nuevoAgente }: Agentes) => {
    const catalogo = await listar(nuevoAgente());
    assert.equal(catalogo.length, 20);
    porNombre(catalogo, 'Espresso Pocillo Colombia');
    const precios: ReadonlyArray<readonly [string, number]> = [
      ['Espresso Pocillo Brasil', 5020],
      ['Espresso Taza grande Etiopía', 11140],
      ['Filtrado Pocillo Brasil', 4040],
      ['Filtrado Taza grande Etiopía', 9200],
      ['Muffin de chocolate', 2500],
      ['Porción de torta selva negra', 4200],
    ];
    for (const [nombre, precio] of precios) assert.equal(porNombre(catalogo, nombre).precio, precio, nombre);
  },

  'CA-4: pedido mixto de Ana en mesa 3, con cliente visible al MOZO': async (contexto: Agentes & Usuarios & Pedidos) => {
    const visitante = contexto.nuevoAgente();
    const catalogo = await listar(visitante);
    const cafe = porNombre(catalogo, 'Espresso Pocillo Colombia');
    const muffin = porNombre(catalogo, 'Muffin de chocolate');
    await conPedido(visitante, contexto, { input: {
      mesaId: 3, cliente: 'Ana', items: [{ productoId: cafe.id, cantidad: 2 }, { productoId: muffin.id, cantidad: 1 }],
    } }, async creado => {
      assert.deepEqual(creado.mesa, { numero: 3 });
      assert.equal(creado.estado, 'PENDIENTE');
      assert.equal(creado.cliente, null);
      assert.equal(creado.total, 13980);
      verificarLineas(creado.items, [
        { producto: { id: cafe.id, nombre: cafe.nombre, precio: 5740 }, cantidad: 2, subtotal: 11480 },
        { producto: { id: muffin.id, nombre: muffin.nombre, precio: 2500 }, cantidad: 1, subtotal: 2500 },
      ]);
      await contexto.conUsuario('MOZO', async usuario => {
        const mozo = contexto.nuevoAgente();
        const cookie = await iniciarSesion(mozo, usuario, 'MOZO');
        assert.equal((await consultarPedido(mozo, { id: creado.id }, cookie)).cliente, 'Ana');
      });
    });
  },

  'CA-5: pedido de Beto en mesa 1 con tres filtrados a 6700 y total 20100': async (contexto: Agentes & Pedidos) => {
    const visitante = contexto.nuevoAgente();
    const cafe = porNombre(await listar(visitante), 'Filtrado Taza grande Brasil');
    await conPedido(visitante, contexto, { input: {
      mesaId: 1, cliente: 'Beto', items: [{ productoId: cafe.id, cantidad: 3 }],
    } }, creado => {
      assert.deepEqual(creado.mesa, { numero: 1 });
      verificarLineas(creado.items, [
        { producto: { id: cafe.id, nombre: cafe.nombre, precio: 6700 }, cantidad: 3, subtotal: 20100 },
      ]);
      assert.equal(creado.total, 20100);
    });
  },

  'CA-6: BARISTA consulta el pedido de Caro y el nombre permanece privado': async (contexto: Agentes & Usuarios & Pedidos) => {
    const visitante = contexto.nuevoAgente();
    const cafe = porNombre(await listar(visitante), 'Espresso Taza grande Etiopía');
    await conPedido(visitante, contexto, { input: {
      mesaId: 7, cliente: 'Caro', items: [{ productoId: cafe.id, cantidad: 1 }],
    } }, async creado => {
      const lineas = [{ producto: { id: cafe.id, nombre: cafe.nombre, precio: 11140 }, cantidad: 1, subtotal: 11140 }];
      assert.deepEqual(creado.mesa, { numero: 7 });
      assert.equal(creado.cliente, null);
      verificarLineas(creado.items, lineas);
      assert.equal(creado.total, 11140);
      const variables: QueryPedidoArgs = { id: creado.id };
      assert.equal((await consultarPedido(contexto.nuevoAgente(), variables)).cliente, null);
      await contexto.conUsuario('CLIENTE', async usuario => {
        const cliente = contexto.nuevoAgente();
        const cookie = await iniciarSesion(cliente, usuario, 'CLIENTE');
        assert.equal((await consultarPedido(cliente, variables, cookie)).cliente, null);
      });
      await contexto.conUsuario('BARISTA', async usuario => {
        const barista = contexto.nuevoAgente();
        const cookie = await iniciarSesion(barista, usuario, 'BARISTA');
        const encontrado = await consultarPedido(barista, variables, cookie);
        assert.deepEqual(encontrado.mesa, { numero: 7 });
        assert.equal(encontrado.cliente, 'Caro');
        verificarLineas(encontrado.items, lineas);
        assert.equal(encontrado.total, 11140);
      });
    });
  },

  'CA-7: facturación ADMIN aumenta 10040 y un pedido, y recupera la base al retirarlo': async (
    contexto: Agentes & Usuarios & Pedidos,
  ) => {
    await contexto.conUsuario('ADMIN', async usuario => {
      const admin = contexto.nuevoAgente();
      const cookie = await iniciarSesion(admin, usuario, 'ADMIN');
      const antes = await leerFacturacion(admin, cookie);
      const visitante = contexto.nuevoAgente();
      const cafe = porNombre(await listar(visitante), 'Espresso Pocillo Brasil');
      await conPedido(visitante, contexto, { input: {
        mesaId: 9, cliente: 'Test', items: [{ productoId: cafe.id, cantidad: 2 }],
      } }, async creado => {
        assert.deepEqual(creado.mesa, { numero: 9 });
        verificarLineas(creado.items, [
          { producto: { id: cafe.id, nombre: cafe.nombre, precio: 5020 }, cantidad: 2, subtotal: 10040 },
        ]);
        assert.equal(creado.total, 10040);
        const despues = await leerFacturacion(admin, cookie);
        assert.equal(despues.facturado, antes.facturado + 10040);
        assert.equal(despues.pedidos, antes.pedidos + 1);
      }, async () => {
        assert.deepEqual(await leerFacturacion(admin, cookie), antes);
      });
    });
  },
};
