import { isDeepStrictEqual } from 'node:util';
import {
  arrancarParticipante, type EfectosBootstrap, type EntradaParticipante,
} from '../scripts/testing/bootstrap-reserva';
import { CATALOGO } from '../src/catalogo';
import { crearPoolReservado, type InstalacionProveedorReservado } from '../src/testing/proveedor-conexiones-reservadas';
import type { DatosProducto } from '../src/tipos';

export const archivoMigracionFuncional = 'tests/reservados/migracion-tests-funcionales-tp4.test.ts';
export const ambitoMigracionFuncional = 'migracion-tests-funcionales-tp4';
export const capacidadesMigracionFuncional = ['leer', 'preparar', 'escuchar'] as const;
export const propositosMigracionFuncional = ['preparacion', 'peticion', 'persistencia', 'limpieza'] as const;

type ProductoReferencia = DatosProducto & { id: number; activo: boolean };

export interface ReferenciaMigracionFuncional {
  readonly previo: readonly ProductoReferencia[];
  readonly catalogo: readonly ProductoReferencia[];
  readonly mesas: readonly number[];
}

interface PuertosMigracionFuncional extends Pick<EfectosBootstrap, 'canal' | 'instalarGuarda'> {
  readonly proveedor: Omit<InstalacionProveedorReservado, 'proposito'>;
  readonly mesasRequeridas: readonly number[];
  verificarMesa(numero: number): Promise<void>;
  cargarSuite(seleccion: readonly string[], referencia?: ReferenciaMigracionFuncional): Promise<void>;
}

export function admiteMigracionFuncional(archivos: readonly string[], capacidades: readonly string[]) {
  return archivos.length === 1 && archivos[0] === archivoMigracionFuncional &&
    capacidades.length === capacidadesMigracionFuncional.length &&
    capacidadesMigracionFuncional.every((valor, indice) => capacidades[indice] === valor);
}

export async function arrancarMigracionFuncionalReservada(entrada: EntradaParticipante, puertos: PuertosMigracionFuncional) {
  const { canal, instalarGuarda, cargarSuite, proveedor, mesasRequeridas } = puertos;
  const { solicitud } = entrada;
  const { contexto } = proveedor;
  if (!canal || process.env.NODE_ENV !== 'test' || entrada.entorno.NODE_ENV !== 'test' || solicitud.seleccionCalificada ||
      !admiteMigracionFuncional(solicitud.seleccion, solicitud.capacidades) ||
      contexto.ejecucion !== solicitud.ejecucion || contexto.participante !== String(solicitud.proceso.pid) ||
      contexto.destino.base !== 'origen_test' || contexto.usuario !== 'origen_test_app' ||
      contexto.destino.base !== solicitud.destino.base || contexto.destino.instancia !== solicitud.destino.instancia ||
      contexto.capacidades.length !== propositosMigracionFuncional.length ||
      !propositosMigracionFuncional.every(proposito => contexto.capacidades.includes(proposito))) return { codigoSalida: 1 } as const;

  const perdida = AbortSignal.any([canal.desconexion, proveedor.puertos.sesion.perdida]);
  const verificar = async () => {
    if (perdida.aborted || !await proveedor.acreditarParticipante(contexto) || perdida.aborted) {
      throw new Error('Se perdió la reserva exclusiva de la migración funcional.');
    }
  };
  return arrancarParticipante(entrada, {
    canal: { desconexion: perdida, solicitar: solicitud => canal.solicitar(solicitud) },
    async instalarGuarda(participante) {
      await verificar();
      await instalarGuarda(participante);
    },
    async cargarSuite(seleccion) {
      for (const mesa of mesasRequeridas) {
        await verificar();
        await puertos.verificarMesa(mesa);
      }
      if (!isDeepStrictEqual([...mesasRequeridas], [1, 3, 7, 9])) throw new Error('Inventario de mesas incompatible.');
      await conCatalogo(proveedor, verificar, async (previo, catalogo) => {
        await cargarSuite(seleccion, { previo, catalogo, mesas: [...mesasRequeridas] });
      });
    },
  });
}

const columnas = `id, nombre, tipo, variedad, tamano, gramos, precio_base::float8 AS precio_base,
  precio_por_gramo::float8 AS precio_por_gramo, descripcion, activo`;
const lista = `SELECT ${columnas} FROM public.productos ORDER BY id`;

function atributos(fila: DatosProducto, activo: boolean) {
  return [fila.nombre, fila.tipo, fila.variedad, fila.tamano, fila.gramos,
    fila.precio_base, fila.precio_por_gramo, fila.descripcion, activo];
}

async function conCatalogo(
  proveedor: PuertosMigracionFuncional['proveedor'], verificar: () => Promise<void>,
  usar: (previo: ProductoReferencia[], catalogo: ProductoReferencia[]) => Promise<void>,
) {
  const preparacion = crearPoolReservado({ ...proveedor, proposito: 'preparacion' });
  const limpieza = crearPoolReservado({ ...proveedor, proposito: 'limpieza' });
  const propias: ProductoReferencia[] = [];
  const errores: unknown[] = [];
  let previo: ProductoReferencia[] | undefined;
  let altaIncierta = false;
  try {
    previo = (await preparacion.query<ProductoReferencia>(lista)).rows;
    const faltantes = new Map(CATALOGO.map(fila => [fila.nombre.toLowerCase(), fila]));
    if (CATALOGO.length !== 20 || faltantes.size !== 20) throw new Error('La referencia TP4 requiere 20 productos únicos.');
    for (const fila of previo) {
      const clave = fila.nombre.toLowerCase();
      const referencia = faltantes.get(clave);
      if (!referencia && !fila.activo && !CATALOGO.some(producto => producto.nombre.toLowerCase() === clave)) continue;
      if (!referencia || !isDeepStrictEqual(atributos(fila, fila.activo), atributos(referencia, true))) {
        throw new Error('El catálogo existente es incompatible con la referencia TP4.');
      }
      faltantes.delete(clave);
    }
    for (const referencia of faltantes.values()) {
      await verificar();
      altaIncierta = true;
      const { rows } = await preparacion.query<ProductoReferencia>(`INSERT INTO public.productos
        (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion, activo)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING ${columnas}`, atributos(referencia, true));
      const fila = rows[0];
      if (rows.length !== 1 || !Number.isSafeInteger(fila.id) || fila.id <= 0 ||
          [...previo, ...propias].some(p => p.id === fila.id) ||
          !isDeepStrictEqual(atributos(fila, fila.activo), atributos(referencia, true))) {
        throw new Error('Alta del catálogo sin propiedad confirmada.');
      }
      propias.push(fila);
      altaIncierta = false;
    }
    await verificar();
    const completo = [...previo, ...propias].sort((a, b) => a.id - b.id);
    if (!isDeepStrictEqual((await preparacion.query<ProductoReferencia>(lista)).rows, completo)) {
      throw new Error('No se confirmó el catálogo preparado.');
    }
    await usar(previo, completo.filter(fila => fila.activo));
  } catch (error) { errores.push(error); }
  try {
    if (altaIncierta) {
      proveedor.puertos.retenerBarrera('escritura-incierta');
    } else if (previo) {
      for (const propia of propias) {
        await verificar();
        const { rows } = await limpieza.query<ProductoReferencia>(`SELECT ${columnas} FROM public.productos WHERE id = $1`, [propia.id]);
        if (rows.length !== 1 || !isDeepStrictEqual(atributos(rows[0], rows[0].activo), atributos(propia, propia.activo))) {
          proveedor.puertos.retenerBarrera('propiedad-dudosa');
          throw new Error('Cambió el producto acreditado antes de la baja.');
        }
        const baja = await limpieza.query(`DELETE FROM public.productos WHERE id = $1 AND nombre = $2 AND tipo = $3
          AND variedad IS NOT DISTINCT FROM $4 AND tamano IS NOT DISTINCT FROM $5 AND gramos IS NOT DISTINCT FROM $6
          AND precio_base = $7 AND precio_por_gramo = $8 AND descripcion IS NOT DISTINCT FROM $9 AND activo = $10
          RETURNING id`, [propia.id, ...atributos(propia, true)]);
        if (baja.rowCount !== 1) throw new Error('No se confirmó la eliminación del producto acreditado.');
      }
      if (!isDeepStrictEqual((await limpieza.query<ProductoReferencia>(lista)).rows, previo)) {
        throw new Error('El catálogo previo no quedó preservado.');
      }
    }
  } catch (error) {
    errores.push(error);
    try { proveedor.puertos.retenerBarrera('limpieza-pendiente'); } catch (retencion) { errores.push(retencion); }
  }
  for (const pool of [preparacion, limpieza]) {
    try { await pool.end(); } catch (error) {
      errores.push(error);
      try { proveedor.puertos.retenerBarrera('cierre'); } catch (retencion) { errores.push(retencion); }
    }
  }
  if (errores.length) throw new AggregateError(errores, 'Falló la preparación o el cierre del catálogo.');
}
