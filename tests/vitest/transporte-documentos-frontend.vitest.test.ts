import { AssertionError } from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { extraerCuerpoGraphQL, nodosJavaScript, tokens } from '../transporte-documentos-frontend';

const cuerpoGraphQL = 'JSON.stringify({ query: operacion, variables })';
const propiedadBody = `body: ${cuerpoGraphQL}`;
const envioGraphQL = "return await fetch('/graphql', opciones);";
const consultar = `
  globalThis.consultar = async function consultar(operacion, variables = {}) {
    const opciones = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      ${propiedadBody},
    };
    ${envioGraphQL}
  };
`;
const subirImagen = `
  globalThis.subirImagen = async function subirImagen(entrada) {
    return await fetch('/api/admin/imagenes', {
      method: 'POST',
      body: JSON.stringify({ nombre: entrada.nombre, contenidoBase64: entrada.contenidoBase64 }),
    });
  };
`;

function extraer(texto: string): string {
  return extraerCuerpoGraphQL(nodosJavaScript('graphql.js', texto));
}

describe('CA-11 y CA-16 a CA-20: envoltura del transporte GraphQL', () => {
  test('extrae solo el cuerpo GraphQL del cliente real con ambos transportes', () => {
    const clienteReal = readFileSync(resolve('src/public/js/graphql.js'), 'utf8');
    expect(tokens(extraer(clienteReal))).toEqual(tokens(cuerpoGraphQL));
  });

  test('extrae el mismo cuerpo cuando subirImagen se declara antes de consultar', () => {
    expect(tokens(extraer(subirImagen + consultar))).toEqual(tokens(cuerpoGraphQL));
  });

  test('rechaza dos llamadas de transporte dentro de consultar', () => {
    const fuente = consultar.replace(envioGraphQL, `await fetch('/graphql', opciones); ${envioGraphQL}`);
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });

  test('rechaza dos propiedades body en las opciones que recibe fetch', () => {
    const fuente = consultar.replace(propiedadBody, `${propiedadBody}, ${propiedadBody}`);
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });

  test('rechaza un cuerpo correcto en un objeto ajeno a las opciones de fetch', () => {
    const sinCuerpo = consultar.replace(`      ${propiedadBody},`, '');
    const fuente = sinCuerpo.replace(envioGraphQL, `const otrasOpciones = { ${propiedadBody} }; ${envioGraphQL}`);
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });

  test('rechaza un campo adicional a query y variables', () => {
    const fuente = consultar.replace('query: operacion, variables', "query: operacion, variables, operationName: 'Ejemplo'");
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });

  test('rechaza la ausencia del transporte GraphQL', () => {
    const fuente = consultar.replace(envioGraphQL, 'return opciones;');
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });

  test('rechaza opciones cuya procedencia no puede determinarse', () => {
    const fuente = consultar.replace(envioGraphQL, "return await fetch('/graphql', prepararOpciones(opciones));");
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });

  test('rechaza un parámetro fetch que sombrea el transporte', () => {
    const fuente = consultar.replace('variables = {}', 'variables = {}, fetch = async () => null');
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });

  test('rechaza un fetch declarado en el ámbito externo', () => {
    const fuente = 'const fetch = async () => null;\n' + consultar;
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });

  test('rechaza un parámetro JSON que sustituye al serializador', () => {
    const fuente = consultar.replace('variables = {}', 'variables = {}, JSON = { stringify: () => "{}" }');
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });

  test('rechaza un JSON declarado en el ámbito externo', () => {
    const fuente = 'const JSON = { stringify: () => "{}" };\n' + consultar;
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });

  test('rechaza la reasignación de variables antes de serializar', () => {
    const fuente = consultar.replace('const opciones', 'variables = {};\n    const opciones');
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });

  test('rechaza la reasignación de operacion antes de serializar', () => {
    const fuente = consultar.replace('const opciones', 'operacion = "otra";\n    const opciones');
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });

  test('rechaza la sustitución posterior de globalThis.consultar con Object.assign', () => {
    const fuente = consultar + '\nObject.assign(globalThis, { consultar: async () => null });';
    expect(() => extraer(fuente)).toThrow(AssertionError);
  });
});
