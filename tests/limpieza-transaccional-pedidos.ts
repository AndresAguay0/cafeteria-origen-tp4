type Conexion = import('pg').PoolClient;
type EstadoPedidos = Awaited<ReturnType<typeof leerEstadoPedidos>>;

export async function leerEstadoPedidos(cliente: Pick<Conexion, 'query'>) {
  const { rows: pedidos } = await cliente.query<{ id: number }>('SELECT * FROM pedidos ORDER BY id');
  const { rows: items } = await cliente.query<{ id: number; pedido_id: number }>('SELECT * FROM pedido_items ORDER BY id');
  return { pedidos, items };
}

export function mismoEstado(actual: EstadoPedidos, esperado: EstadoPedidos): boolean {
  return JSON.stringify(actual) === JSON.stringify(esperado);
}

export function altaPropia(antes: EstadoPedidos, despues: EstadoPedidos, id: number) {
  if (antes.pedidos.some(pedido => pedido.id === id) || antes.items.some(item => item.pedido_id === id)) return undefined;
  const nuevas = despues.pedidos.filter(pedido => pedido.id === id);
  if (nuevas.length !== 1) return undefined;
  const idsPrevios = new Set(antes.items.map(item => item.id));
  if (despues.items.some(item => !idsPrevios.has(item.id) && item.pedido_id !== id)) return undefined;
  const resto = {
    pedidos: despues.pedidos.filter(pedido => pedido.id !== id),
    items: despues.items.filter(item => item.pedido_id !== id),
  };
  return mismoEstado(resto, antes) ? nuevas[0] : undefined;
}

function propagarErrores(errores: unknown[], mensaje: string): void {
  if (errores.length === 1) throw errores[0];
  if (errores.length > 1) throw new AggregateError(errores, mensaje);
}

export async function limpiarPedidoPropio(
  reserva: { limpieza: { connect(): Promise<Conexion> }; verificar(): Promise<void>; retener(motivo: 'escritura-incierta'): void },
  id: number, antes: EstadoPedidos, despues: EstadoPedidos,
): Promise<void> {
  const cliente = await reserva.limpieza.connect();
  const errores: unknown[] = [];
  let transaccion = false;
  let descartar = true;
  try {
    await cliente.query('BEGIN');
    transaccion = true;
    await reserva.verificar();
    const { rows } = await cliente.query('SELECT * FROM pedidos WHERE id = $1 FOR UPDATE', [id]);
    const actual = await leerEstadoPedidos(cliente);
    const propio = altaPropia(antes, actual, id);
    if (!propio || rows.length !== 1 || JSON.stringify(rows[0]) !== JSON.stringify(propio) ||
      !mismoEstado(actual, despues)) {
      throw new Error('Cambió la evidencia de propiedad antes de la limpieza.');
    }
    await reserva.verificar();
    const borrado = await cliente.query('DELETE FROM pedidos WHERE id = $1', [id]);
    if (borrado.rowCount !== 1 || !mismoEstado(await leerEstadoPedidos(cliente), antes)) {
      throw new Error('El borrado no restituyó el estado previo de pedidos e ítems.');
    }
    await reserva.verificar();
    await cliente.query('COMMIT');
    transaccion = false;
    await reserva.verificar();
    descartar = false;
  } catch (error) {
    errores.push(error);
    if (transaccion) {
      try { await cliente.query('ROLLBACK'); }
      catch (reversion) { errores.push(reversion); }
    }
    try { reserva.retener('escritura-incierta'); }
    catch (retencion) { errores.push(retencion); }
  } finally {
    try { cliente.release(descartar); }
    catch (error) { errores.push(error); }
  }
  propagarErrores(errores, 'Falló la limpieza o la reversión del pedido.');
}
