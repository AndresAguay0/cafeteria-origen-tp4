import { test } from 'node:test';
import { obtenerRegistroMigracion } from '../../scripts/testing/participante-migracion-funcional';
import { conCasoMigracion, titulosMigracion } from '../migracion-funcional-recorrido';

const puertos = obtenerRegistroMigracion();
const { casosMigracion } = require('../migracion-tests-funcionales-tp4.preparacion') as typeof import('../migracion-tests-funcionales-tp4.preparacion');

for (const titulo of titulosMigracion) {
  test(titulo, () => conCasoMigracion(puertos, casosMigracion[titulo]));
}
