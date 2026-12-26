import { describe, expect, it } from 'vitest';
import { copiarInventarioAutorizado, inventarioSeguridadDocker } from '../../scripts/testing/admision-seguridad';

const cambio = 'adaptacion-tests-tp4-csrf-graphql';
const comunes = { cambio, revision: '1'.repeat(40), perfil: 'perfil-acreditado' };
const selecciones = [
  ['sesion', 'Seguridad · Token CSRF GraphQL reservado', ['CA-66', 'CA-67', 'CA-70', 'CA-71']],
  ['crear-pedido', 'Seguridad · CSRF', ['CA-72']],
  ['imagenes-ruta', 'Seguridad · Validación de entrada', ['CA-73', 'CA-74']],
  ['administracion', 'Seguridad · Inyección de comandos', ['CA-75', 'CA-76']],
  ['sesion-cookies', 'Seguridad · Cookies mal codificadas', ['CA-1', 'CA-2', 'CA-3']],
] as const;

describe('Integración reservada TP4', () => {
  it.each(selecciones)('CA-18: IPC reconoce el inventario exacto de %s', (capacidad, bloque, criterios) => {
    const archivo = capacidad === 'sesion-cookies' ? 'tests/seguridad-sesion-cookies.test.ts' : 'tests/seguridad.test.ts';
    const seleccion = { ...comunes, archivo, bloque, capacidades: [capacidad] };
    expect(inventarioSeguridadDocker(seleccion)).toEqual(criterios.map(criterio => ({
      cambio, archivo, bloque, capacidad, criterio, tipo: 'caso',
    })));
    expect(inventarioSeguridadDocker({ ...seleccion, bloque: 'bloque ajeno' })).toBeUndefined();
    expect(inventarioSeguridadDocker({ ...seleccion, capacidades: [capacidad, capacidad] })).toBeUndefined();
  });

  it('CA-18/CA-69: el POST de logout se acredita dentro de CA-71 sin un caso adicional', () => {
    const [capacidad, bloque, criterios] = selecciones[0];
    const archivo = 'tests/seguridad.test.ts';
    const seleccion = { ...comunes, bloque, archivo, capacidades: [capacidad] };
    const casos = [...criterios, 'CA-69'].map(criterio => ({ cambio, archivo, bloque, capacidad, criterio, tipo: 'caso' as const }));
    expect(copiarInventarioAutorizado(seleccion, casos)).toBeUndefined();
  });
});
