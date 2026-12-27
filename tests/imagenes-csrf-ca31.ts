import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { isDeepStrictEqual } from 'node:util';
import type { AlcanceSeguridad } from '../scripts/testing/admision-seguridad';
import type { observarIntentoImagenTp4 } from '../scripts/testing/ciclo-http-seguridad';
import { registroSeguridadCa31 } from '../scripts/testing/registro-seguridad-tp4';
import { vigenciaHttpReservada } from '../src/testing/vigencia-http-reservada';
import type { prepararComposicionCa31 } from './autenticacion-tp4-reservada';

type Respuesta = { readonly status: number; readonly body: unknown };
type IntentoObservado = Awaited<ReturnType<typeof observarIntentoImagenTp4<Respuesta>>>;
type ComposicionCa31 = ReturnType<typeof prepararComposicionCa31>;

const registroActivo = new AsyncLocalStorage<{
  vigencia: AbortSignal;
  registro: NonNullable<ReturnType<typeof registroSeguridadCa31>>;
  composicion: ComposicionCa31;
}>();

// E aporta la misma composición que vincula al ciclo HTTP y al cierre supervisado.
export async function conRegistroCa31<T>(alcance: AlcanceSeguridad, composicion: ComposicionCa31,
  cargarSuite: () => Promise<T>): Promise<T> {
  const vigencia = vigenciaHttpReservada.getStore();
  const registro = registroSeguridadCa31(alcance.participante.seleccionCalificada);
  assert.ok(process.env.NODE_ENV === 'test' && vigencia && !vigencia.aborted && !registroActivo.getStore() &&
    registro?.rol === 'ADMIN' && isDeepStrictEqual(alcance.inventario, registro.casos.map(({ caso }) => caso)) &&
    typeof composicion?.conImagenesCa31 === 'function', 'Falta el ámbito o la composición reservada de CA-31.');
  return registroActivo.run({ vigencia, registro, composicion }, cargarSuite);
}

export function exigirRegistroCa31() {
  const activo = registroActivo.getStore();
  assert.ok(activo && !activo.vigencia.aborted && activo.vigencia === vigenciaHttpReservada.getStore(),
    'Falta el registro reservado de CA-31.');
  return activo;
}

// El envío observado debe confirmar el fin del handler y su trabajo asociado
// antes de devolver la respuesta al observador que captura el inventario posterior.
export function comprobarRechazoCsrfCa31({ respuesta, evidencia }: IntentoObservado): void {
  assert.equal(respuesta.status, 403);
  assert.ok(isDeepStrictEqual(respuesta.body, { error: 'Token anti-CSRF inválido o faltante.' }),
    'CA-31: respuesta inesperada al token de otra sesión.');
  assert.equal(evidencia.intentosExternos, 0, 'CA-31: se intentó escribir fuera del árbol acreditado.');
  assert.equal(evidencia.escriturasInternas, 0, 'CA-31: se escribió dentro del árbol acreditado.');
  assert.equal(evidencia.creacionesDelIntento.length, 0, 'CA-31: el intento rechazado creó archivos.');
  assert.ok(isDeepStrictEqual(evidencia.anterior, evidencia.posterior),
    'CA-31: cambió el inventario durante el intento rechazado.');
}
