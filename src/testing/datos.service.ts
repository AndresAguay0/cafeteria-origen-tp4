import bcrypt from 'bcryptjs';
import { CATALOGO } from '../catalogo';
import { sesiones } from '../middleware/sesion';
import { ejecutarOperacionTesting, type DependenciasOperacionTesting } from './aislamiento';
import type { ClavesSeed } from './arranque';

type Acceso = Omit<DependenciasOperacionTesting, 'escribir'>;

export async function resetear(acceso: Acceso): Promise<void> {
  await ejecutarOperacionTesting({
    ...acceso,
    async escribir(cliente) {
      await cliente.query(`TRUNCATE TABLE public.pedido_items, public.pedidos,
        public.comentarios, public.productos, public.usuarios RESTART IDENTITY RESTRICT`);
    },
  });
  // El mapa en memoria no participa del rollback de PostgreSQL.
  sesiones.clear();
}

const cuentas = [
  { username: 'testing_cliente', rol: 'cliente', nombre: 'Cliente de prueba' },
  { username: 'testing_barista', rol: 'barista', nombre: 'Barista de prueba' },
] as const;

export async function sembrar(acceso: Acceso, claves: ClavesSeed): Promise<void> {
  await ejecutarOperacionTesting({
    ...acceso,
    async escribir(cliente) {
      for (const p of CATALOGO) {
        await cliente.query(
          `INSERT INTO public.productos
             (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion, activo)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)
           ON CONFLICT (nombre) DO UPDATE SET
             tipo = EXCLUDED.tipo, variedad = EXCLUDED.variedad, tamano = EXCLUDED.tamano,
             gramos = EXCLUDED.gramos, precio_base = EXCLUDED.precio_base,
             precio_por_gramo = EXCLUDED.precio_por_gramo, descripcion = EXCLUDED.descripcion,
             activo = EXCLUDED.activo`,
          [p.nombre, p.tipo, p.variedad, p.tamano, p.gramos, p.precio_base, p.precio_por_gramo, p.descripcion]
        );
      }
      for (const { username, rol, nombre } of cuentas) {
        const hash = await bcrypt.hash(claves[rol], 10);
        await cliente.query(
          `INSERT INTO public.usuarios (username, password, rol, nombre)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (username) DO UPDATE SET
             password = EXCLUDED.password, rol = EXCLUDED.rol, nombre = EXCLUDED.nombre`,
          [username, hash, rol, nombre]
        );
      }
    },
  });
}
