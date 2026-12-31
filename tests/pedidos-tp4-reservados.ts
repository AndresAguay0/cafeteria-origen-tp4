import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { crearPoolReservado } from '../src/testing/proveedor-conexiones-reservadas';

type Consultas = Pick<ReturnType<typeof crearPoolReservado>, 'query'>;
export type AccesosPedidosTp4 = Readonly<Record<'preparacion' | 'persistencia' | 'limpieza', Consultas>>;
type Fila = { id: number; mesa: string; cliente: string; estado: string; total: string;
  item: number | null; producto_id: number | null; cantidad: number | null; precio_unitario: string | null };
export const precio = 1750;
const idValido = (id: unknown): id is number => typeof id === 'number' && Number.isSafeInteger(id) && id > 0;

export async function estadoPedidosTp4(acceso: Consultas) {
  const { rows } = await acceso.query<{ tabla: string; id: number; datos: unknown }>(`
    SELECT 'pedido' AS tabla, p.id, to_jsonb(p) AS datos FROM public.pedidos p
    UNION ALL SELECT 'item', i.id, to_jsonb(i) FROM public.pedido_items i ORDER BY tabla, id`, []);
  return rows;
}

export class PedidoTp4Reservado {
  private readonly uuid = randomUUID();
  private readonly marca = `Producto TP4 ${this.uuid}`;
  private readonly cliente = `Cliente TP4 ${this.uuid}`;
  private altaIntentada = false;
  private readonly intentos: (number | undefined)[] = [];
  private producto?: number;
  private itemConfirmado?: number;
  private previos?: Awaited<ReturnType<typeof estadoPedidosTp4>>;

  constructor(private readonly accesos: AccesosPedidosTp4) {}

  async preparar() {
    this.previos = await estadoPedidosTp4(this.accesos.persistencia);
    const { rows } = await this.accesos.preparacion.query<{ ocupado: boolean }>(`
      SELECT EXISTS (SELECT 1 FROM public.productos WHERE lower(nombre) = lower($1))
          OR EXISTS (SELECT 1 FROM public.pedidos WHERE cliente = $2) AS ocupado`, [this.marca, this.cliente]);
    assert.ok(rows.length === 1 && rows[0].ocupado === false, 'La marca exclusiva ya existe.');
    this.altaIntentada = true;
    const alta = await this.accesos.preparacion.query<{ id: number }>(`
      INSERT INTO public.productos (nombre, tipo, activo, precio_base, precio_por_gramo)
      VALUES ($1, 'pasteleria', true, $2, 0) RETURNING id`, [this.marca, precio]);
    this.producto = alta.rows[0]?.id;
    assert.ok(alta.rows.length === 1 && idValido(this.producto), 'Falta el id del producto exclusivo.');
    return { mesa: '1', cliente: this.cliente, items: [{ productoId: this.producto, cantidad: 1 }] };
  }

  intentar() {
    const indice = this.intentos.push(undefined) - 1;
    return (body: unknown) => {
      if (typeof body !== 'object' || body === null || !('id' in body)) return;
      const id = typeof body.id === 'string' && /^[1-9]\d*$/.test(body.id) ? Number(body.id) : body.id;
      if (idValido(id)) this.intentos[indice] = id;
    };
  }

  private async buscar(acceso: Consultas, producto: number) {
    const { rows } = await acceso.query<Fila>(`
      SELECT p.id, p.mesa, p.cliente, p.estado, p.total, i.id AS item, i.producto_id, i.cantidad, i.precio_unitario
      FROM public.pedidos p LEFT JOIN public.pedido_items i ON i.pedido_id = p.id
      WHERE p.cliente = $1 OR p.id = ANY($3::int[]) OR EXISTS (
        SELECT 1 FROM public.pedido_items propio WHERE propio.pedido_id = p.id AND propio.producto_id = $2)`,
    [this.cliente, producto, this.intentos.filter(idValido)]);
    if (!rows.length && !this.intentos.some(idValido)) return;
    const fila = rows[0];
    assert.ok(this.intentos.length && rows.length === 1 && idValido(fila.id) && idValido(fila.item) &&
      fila.cliente === this.cliente && fila.mesa === '1' && fila.producto_id === producto && fila.cantidad === 1 &&
      Number(fila.total) === precio && Number(fila.precio_unitario) === precio &&
      this.intentos.every(id => id === undefined || id === fila.id) &&
      (this.itemConfirmado === undefined || fila.item === this.itemConfirmado) && this.previos &&
      !this.previos.some(p => p.id === (p.tabla === 'pedido' ? fila.id : fila.item)), 'Propiedad del pedido o de sus ítems incierta.');
    return fila;
  }

  async comprobar(estado: string) {
    assert.ok(this.producto);
    const fila = await this.buscar(this.accesos.persistencia, this.producto);
    assert.ok(fila && this.intentos.at(-1) === fila.id && fila.estado === estado, 'No se confirmó el pedido en el estado esperado.');
    this.itemConfirmado = fila.item ?? undefined;
    return fila.id;
  }

  async limpiar() {
    if (!this.altaIntentada) return;
    const acceso = this.accesos.limpieza;
    // Sin RETURNING inequívoco, el proveedor decide la retención. No repetir el alta ni borrar por nombre.
    assert.ok(idValido(this.producto), 'Alta del producto sin identidad confirmada.');
    const producto = this.producto;
    const propio = await acceso.query<{ id: number }>(`
      SELECT id FROM public.productos WHERE nombre = $1 AND id = $2 AND activo
        AND tipo = 'pasteleria' AND precio_base = $3 AND precio_por_gramo = 0`, [this.marca, producto, precio]);
    assert.equal(propio.rows.length, 1, 'No se acreditó el producto propio.');
    const pedido = await this.buscar(acceso, producto);
    if (pedido) {
      const baja = await acceso.query<{ id: number }>(`
        DELETE FROM public.pedidos p USING public.pedido_items i, public.productos pr
        WHERE p.id = $1 AND p.cliente = $2 AND p.mesa = '1' AND p.total = $3 AND i.pedido_id = p.id
          AND i.id = $4 AND i.producto_id = $5 AND i.cantidad = 1 AND i.precio_unitario = $3
          AND pr.id = i.producto_id AND pr.nombre = $6 AND NOT EXISTS (
            SELECT 1 FROM public.pedido_items otro WHERE (otro.pedido_id = p.id OR otro.producto_id = $5) AND otro.id <> i.id)
        RETURNING p.id`, [pedido.id, this.cliente, precio, pedido.item, producto, this.marca]);
      assert.ok(baja.rows.length === 1 && baja.rows[0].id === pedido.id, 'No se confirmó la baja del pedido.');
    }
    const restos = await acceso.query(`SELECT id FROM public.pedidos WHERE cliente = $1 OR id = $2
      UNION ALL SELECT id FROM public.pedido_items WHERE producto_id = $3 OR pedido_id = $2 OR id = $4`,
    [this.cliente, pedido?.id ?? null, producto, pedido?.item ?? null]);
    assert.equal(restos.rows.length, 0, 'Quedaron pedidos o ítems sin conciliar.');
    const baja = await acceso.query<{ id: number }>(`
      DELETE FROM public.productos WHERE id = $1 AND nombre = $2 AND activo AND tipo = 'pasteleria'
        AND precio_base = $3 AND precio_por_gramo = 0 AND NOT EXISTS (
          SELECT 1 FROM public.pedido_items WHERE producto_id = $1) RETURNING id`, [producto, this.marca, precio]);
    assert.ok(baja.rows.length === 1 && baja.rows[0].id === producto, 'No se confirmó la baja del producto.');
    const residuos = await acceso.query('SELECT id FROM public.productos WHERE id = $1 OR lower(nombre) = lower($2)',
      [producto, this.marca]);
    assert.equal(residuos.rows.length, 0, 'Quedaron productos sin conciliar.');
    assert.ok(isDeepStrictEqual(await estadoPedidosTp4(acceso), this.previos), 'Cambió la persistencia previa de pedidos.');
  }
}
