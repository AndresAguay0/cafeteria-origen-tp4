import { randomBytes, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { crearPoolReservado } from '../src/testing/proveedor-conexiones-reservadas';
import type { Rol, Sesion, UsuarioSesion } from '../src/tipos';

type Consultas = Pick<ReturnType<typeof crearPoolReservado>, 'query'>;
export type Accesos = Readonly<Record<'preparacion' | 'persistencia' | 'limpieza', Consultas>>;
export const precio = 1750;

export class FalloCaso extends Error {}
export class PropiedadDudosa extends FalloCaso {}

export function exigir(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new FalloCaso(mensaje);
}

function propia(condicion: unknown): asserts condicion {
  if (!condicion) throw new PropiedadDudosa('No se acreditó la propiedad individual del recurso.');
}

function positivo(id: number) {
  return Number.isSafeInteger(id) && id > 0;
}

// Solo identidades, sin datos de clientes, contraseñas ni contenido de las sesiones.
async function presencias(acceso: Consultas) {
  const { rows } = await acceso.query<{ tabla: string; id: number }>(`
    SELECT 'usuario' AS tabla, id FROM public.usuarios
    UNION ALL SELECT 'producto', id FROM public.productos
    UNION ALL SELECT 'pedido', id FROM public.pedidos
    UNION ALL SELECT 'item', id FROM public.pedido_items
    ORDER BY tabla, id`, []);
  return rows;
}

type Candidato = {
  id: number;
  item: number;
  cliente: string | null;
  mesa: string | null;
  total: string;
  cantidad: number;
  precio_unitario: string;
  unico: boolean;
};

export class Recursos {
  readonly uuid = randomUUID();
  readonly username = 'fx_' + this.uuid;
  readonly cliente = 'Cliente C ' + this.uuid;
  readonly marca = 'Producto C ' + this.uuid;
  readonly mesaId: number | undefined;
  readonly sid: string | undefined;
  private readonly previas: ReadonlyMap<string, Sesion>;
  private anteriores?: Awaited<ReturnType<typeof presencias>>;
  private usuarioId?: number;
  private altaIntentada = false;
  private productoId?: number;
  private pedidoIntentado = false;
  private pedidoHttp?: number;
  private verificado?: Candidato;

  constructor(
    private readonly accesos: Accesos,
    private readonly sesiones: Map<string, Sesion>,
    readonly rol: Rol | undefined,
    conMesa: boolean,
  ) {
    this.mesaId = conMesa ? 12 : undefined;
    this.sid = rol && randomBytes(32).toString('hex');
    this.previas = new Map(sesiones);
  }

  async observarPrevios() {
    this.anteriores = await presencias(this.accesos.persistencia);
    propia(![...this.previas.values()].some(s => s.usuario.username === this.username));
  }

  async prepararProducto() {
    const { preparacion } = this.accesos;
    const previa = await preparacion.query<{ existe: boolean }>(`
      SELECT EXISTS (SELECT 1 FROM public.productos WHERE lower(nombre) = lower($1))
          OR EXISTS (SELECT 1 FROM public.pedidos WHERE cliente = $2) AS existe`, [this.marca, this.cliente]);
    propia(previa.rows[0]?.existe === false);
    this.altaIntentada = true;
    const alta = await preparacion.query<{ id: number }>(`
      INSERT INTO public.productos (nombre, tipo, activo, precio_base, precio_por_gramo)
      VALUES ($1, 'pasteleria', true, $2, 0) RETURNING id`, [this.marca, precio]);
    propia(alta.rows.length === 1 && positivo(alta.rows[0].id));
    this.productoId = alta.rows[0].id;
  }

  async iniciarSesion(id: number, username: string, vigencia: AbortSignal) {
    this.usuarioId = id;
    const { sid, rol } = this;
    propia(positivo(id) && username === this.username && sid && rol &&
      this.anteriores && !this.anteriores.some(r => r.tabla === 'usuario' && r.id === id));
    const { rows } = await this.accesos.preparacion.query<UsuarioSesion>(
      'SELECT id, username, rol, nombre FROM public.usuarios WHERE id = $1 AND username = $2', [id, username]);
    const usuario = rows[0];
    propia(rows.length === 1 && usuario.id === id && usuario.username === username && usuario.rol === rol);
    const csrfToken = randomBytes(32).toString('hex');
    vigencia.throwIfAborted();
    propia(!this.sesiones.has(sid) && ![...this.sesiones.values()].some(s =>
      s.usuario.id === id || s.usuario.username === username || s.csrfToken === csrfToken));
    const creadaEn = Date.now();
    this.sesiones.set(sid, { usuario, csrfToken, creadaEn, expiraEn: creadaEn + 30 * 60_000 });
    return { id: String(id), usuario: username, rol: rol.toUpperCase() };
  }

  iniciarPedido() {
    propia(this.productoId && !this.pedidoIntentado);
    this.pedidoIntentado = true;
    return {
      cliente: this.cliente, mesaId: this.mesaId,
      items: [{ productoId: String(this.productoId), cantidad: 1 }],
    };
  }

  capturarId(valor: unknown) {
    const id = typeof valor === 'string' && /^\d+$/.test(valor) ? Number(valor) : valor;
    if (typeof id === 'number' && positivo(id)) this.pedidoHttp = id;
  }

  private async candidato(acceso: Consultas) {
    // Partir siempre del producto. Filtrar por id HTTP ocultaría candidatos contradictorios.
    const { rows } = await acceso.query<Candidato>(`
      SELECT p.id, p.cliente, p.mesa, p.total, i.id AS item, i.cantidad, i.precio_unitario,
             NOT EXISTS (SELECT 1 FROM public.pedido_items otro
                         WHERE otro.pedido_id = p.id AND otro.id <> i.id) AS unico
      FROM public.pedido_items i JOIN public.pedidos p ON p.id = i.pedido_id
      WHERE i.producto_id = $1`, [this.productoId]);
    if (!rows.length) {
      propia(!this.pedidoHttp && !this.verificado);
      return;
    }
    const fila = rows[0];
    // El nombre persistido puede ser el dato defectuoso. La conciliación exige
    // el único ítem del producto propio, el intento registrado y los ids disponibles.
    propia(this.pedidoIntentado && rows.length === 1 && positivo(fila.id) && positivo(fila.item) &&
      fila.unico && fila.cantidad === 1 && Number(fila.precio_unitario) === precio &&
      Number(fila.total) === precio && fila.mesa === (this.mesaId ? String(this.mesaId) : null) &&
      this.anteriores && !this.anteriores.some(r => (r.tabla === 'pedido' && r.id === fila.id) ||
        (r.tabla === 'item' && r.id === fila.item)) &&
      (this.pedidoHttp === undefined || this.pedidoHttp === fila.id) &&
      (!this.verificado || isDeepStrictEqual(this.verificado, fila)));
    return fila;
  }

  async comprobarPersistencia(compararNombre: boolean) {
    exigir(this.pedidoHttp, 'Falta el id positivo de crearPedido.');
    const fila = await this.candidato(this.accesos.persistencia);
    exigir(fila && fila.id === this.pedidoHttp, 'No se confirmó el pedido y su ítem.');
    this.verificado = fila;
    if (compararNombre) exigir(fila.cliente === this.cliente, 'El nombre persistido difiere del informado.');
    return String(fila.id);
  }

  async limpiarDependencias() {
    if (!this.altaIntentada) return;
    const { limpieza } = this.accesos;
    const producto = this.productoId;
    propia(producto && this.anteriores && !this.anteriores.some(r => r.tabla === 'producto' && r.id === producto));
    const registro = await limpieza.query<{ id: number }>(`
      SELECT id FROM public.productos WHERE id = $1 AND nombre = $2
        AND activo AND tipo = 'pasteleria' AND precio_base = $3 AND precio_por_gramo = 0`,
      [producto, this.marca, precio]);
    propia(registro.rows.length === 1 && registro.rows[0].id === producto);
    const pedido = await this.candidato(limpieza);
    if (pedido) {
      const baja = await limpieza.query<{ id: number }>(`
        DELETE FROM public.pedidos p USING public.pedido_items i, public.productos producto
        WHERE p.id = $1 AND i.pedido_id = p.id AND i.id = $2
          AND i.producto_id = $3 AND producto.id = i.producto_id AND producto.nombre = $4
          AND i.cantidad = 1 AND i.precio_unitario = $5 AND p.total = $5
          AND p.mesa IS NOT DISTINCT FROM $6 AND p.cliente IS NOT DISTINCT FROM $7
          AND NOT EXISTS (SELECT 1 FROM public.pedido_items otro
                          WHERE (otro.pedido_id = p.id OR otro.producto_id = $3) AND otro.id <> i.id)
        RETURNING p.id`, [pedido.id, pedido.item, producto, this.marca, precio, pedido.mesa, pedido.cliente]);
      propia(baja.rows.length === 1 && baja.rows[0].id === pedido.id);
    }
    const restos = await limpieza.query<{ id: number }>(`
      SELECT id FROM public.pedidos WHERE id = $1 OR cliente = $2
      UNION ALL SELECT id FROM public.pedido_items WHERE pedido_id = $1 OR producto_id = $3 OR id = $4`,
      [pedido?.id ?? null, this.cliente, producto, pedido?.item ?? null]);
    exigir(!restos.rows.length, 'Quedaron pedidos o ítems sin conciliar.');
    const baja = await limpieza.query<{ id: number }>(`
      DELETE FROM public.productos WHERE id = $1 AND nombre = $2 AND activo
        AND tipo = 'pasteleria' AND precio_base = $3 AND precio_por_gramo = 0
        AND NOT EXISTS (SELECT 1 FROM public.pedido_items WHERE producto_id = $1)
      RETURNING id`, [producto, this.marca, precio]);
    propia(baja.rows.length === 1 && baja.rows[0].id === producto);
    const residuos = await limpieza.query<{ id: number }>(
      'SELECT id FROM public.productos WHERE id = $1 OR nombre = $2', [producto, this.marca]);
    exigir(!residuos.rows.length, 'Quedó el producto del caso.');
  }

  async verificarCierre() {
    propia(this.sesiones.size === this.previas.size &&
      [...this.previas].every(([sid, sesion]) => this.sesiones.get(sid) === sesion));
    if (this.usuarioId !== undefined) {
      const usuarios = await this.accesos.persistencia.query<{ id: number }>(
        'SELECT id FROM public.usuarios WHERE id = $1 OR username = $2', [this.usuarioId, this.username]);
      exigir(!usuarios.rows.length, 'Quedó el usuario del caso.');
    }
    if (this.anteriores) {
      exigir(isDeepStrictEqual(await presencias(this.accesos.persistencia), this.anteriores),
        'Quedaron residuos o cambió la presencia de recursos ajenos.');
    }
  }
}
