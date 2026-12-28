import type { CasoSeguridad } from './admision-seguridad';
import type { SeleccionCalificada } from './bootstrap-reserva';

export const cambioTp4 = 'adaptacion-tests-tp4-csrf-graphql';
export const cambioCa31 = 'migracion-csrf-token-graphql';
export const archivoCa31 = 'tests/reservados/seguridad-csrf-ca31.test.ts';
export const bloqueCa31 = 'Seguridad · Migración CSRF reservada';

export function registroSeguridadCa31(seleccion?: SeleccionCalificada) {
  if (seleccion?.cambio !== cambioCa31 || seleccion.archivo !== archivoCa31 ||
      seleccion.bloque !== bloqueCa31 || !Array.isArray(seleccion.capacidades) ||
      seleccion.capacidades.length !== 1 || seleccion.capacidades[0] !== 'imagenes-ruta') return;
  const caso = { cambio: cambioCa31, archivo: archivoCa31, bloque: bloqueCa31,
    capacidad: 'imagenes-ruta', criterio: 'CA-31', tipo: 'caso' } satisfies CasoSeguridad;
  return { archivo: archivoCa31, bloque: bloqueCa31, rol: 'ADMIN' as const, casos: [
    { caso, titulo: 'CA-31: rechaza el token CSRF de otra sesión ADMIN y acepta el propio', numero: 1 },
  ] };
}

export function inventarioSeguridadCa31(seleccion?: SeleccionCalificada) {
  return registroSeguridadCa31(seleccion)?.casos.map(({ caso }) => caso);
}

const seguridad = 'tests/seguridad.test.ts';
const cookies = 'tests/seguridad-sesion-cookies.test.ts';

// Registro físico revisado del PR #225. Se coteja con el que entrega C tras la guarda.
export const registrosTp4 = [
  { capacidad: 'sesion', archivo: seguridad, bloque: 'Seguridad · Token CSRF GraphQL reservado', casos: [
    ['CA-66', 'lee el token GraphQL sin modificar la sesión'],
    ['CA-67', 'devuelve null y cancela la escritura sin sesión válida'],
    ['CA-70', 'envía directamente las operaciones de sesión y los pedidos anónimos'],
    ['CA-71', 'el logout invalida la sesión en el servidor'],
  ] },
  { capacidad: 'crear-pedido', archivo: seguridad, bloque: 'Seguridad · CSRF', casos: [
    ['CA-72', 'rechaza el alta sin token y confirma el pedido con token propio'],
  ] },
  { capacidad: 'imagenes-ruta', archivo: seguridad, bloque: 'Seguridad · Validación de entrada', casos: [
    ['CA-73', 'rechazo de HTML con ambos nombres'],
    ['CA-74', 'nombre peligroso con contenido permitido'],
  ] },
  { capacidad: 'administracion', archivo: seguridad, bloque: 'Seguridad · Inyección de comandos', casos: [
    ['CA-75', 'separador de comandos'], ['CA-76', 'encadenamiento de comandos'],
  ] },
  { capacidad: 'sesion-cookies', archivo: cookies, bloque: 'Seguridad · Cookies mal codificadas', casos: [
    ['CA-1', 'reconoce la sesión aunque haya otra cookie mal codificada'],
    ['CA-2', 'trata una cookie sid mal codificada como una petición sin sesión'],
    ['CA-3', 'sigue decodificando una cookie bien codificada'],
  ] },
] as const;

export function registroSeguridadTp4(seleccion?: SeleccionCalificada) {
  if (seleccion?.cambio !== cambioTp4 || !Array.isArray(seleccion.capacidades) || seleccion.capacidades.length !== 1) return;
  const registro = registrosTp4.find(({ archivo, bloque, capacidad }) =>
    archivo === seleccion.archivo && bloque === seleccion.bloque && capacidad === seleccion.capacidades[0]);
  if (!registro) return;
  const { archivo, bloque, capacidad } = registro;
  return { archivo, bloque, casos: registro.casos.map(([criterio, nombre], indice) => ({
    caso: { cambio: cambioTp4, archivo, bloque, capacidad, criterio, tipo: 'caso' } satisfies CasoSeguridad,
    titulo: `${criterio}: ${nombre}`, numero: indice + 1,
  })) };
}

export function inventarioSeguridadTp4(seleccion?: SeleccionCalificada) {
  return registroSeguridadTp4(seleccion)?.casos.map(({ caso }) => caso);
}

export function inventarioParticipanteSeguridadTp4(seleccion?: SeleccionCalificada) {
  return inventarioSeguridadCa31(seleccion) ?? inventarioSeguridadTp4(seleccion);
}
