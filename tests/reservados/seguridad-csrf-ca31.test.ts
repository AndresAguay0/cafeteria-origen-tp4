import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { comprobarRechazoCsrfCa31, exigirRegistroCa31 } from '../imagenes-csrf-ca31';
import { comprobarAltaPngTp4, imagenCa74 } from '../imagenes-tp4-reservadas';

const bloque = 'Seguridad · Migración CSRF reservada';
const titulo = 'CA-31: rechaza el token CSRF de otra sesión ADMIN y acepta el propio';
const { registro } = exigirRegistroCa31();
assert.equal(registro.bloque, bloque);
assert.deepEqual(registro.casos.map(caso => [caso.titulo, caso.numero]), [[titulo, 1]]);

describe(bloque, () => {
  test(titulo, async () => {
    const { composicion } = exigirRegistroCa31();
    const esperados = ['A', 'B'] as const;
    let comprobados = 0;
    await composicion.conImagenesCa31(imagenCa74, ({ respuesta, url, evidencia }, origenToken) => {
      assert.equal(origenToken, esperados[comprobados], 'CA-31: orden u origen inesperado del token.');
      if (origenToken === 'A') {
        comprobarRechazoCsrfCa31({ respuesta, url, evidencia });
      } else {
        comprobarAltaPngTp4(respuesta, url, evidencia);
      }
      comprobados += 1;
    });
    assert.equal(comprobados, esperados.length, 'CA-31: faltan intentos observados.');
  });
});
