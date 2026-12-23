import { readFileSync } from 'node:fs';

export function seleccionFuncionalCompleta(): boolean {
  try {
    const paquete = JSON.parse(
      readFileSync('package.json', 'utf8'),
    ) as { scripts?: Record<string, unknown> };

    const inventario: unknown = JSON.parse(
      readFileSync(
        'scripts/testing/inventario-funcional-aprobado.json',
        'utf8',
      ),
    );

    if (
      !Array.isArray(inventario) ||
      inventario.length === 0 ||
      !inventario.every(
        (archivo: unknown) => typeof archivo === 'string',
      )
    ) {
      return false;
    }

    const comando = paquete.scripts?.['test:node'];

    if (typeof comando !== 'string') return false;

    const prefijo = [
      'node',
      '--import',
      'tsx',
      '--test',
      '--test-concurrency=1',
    ];

    const tokens = comando.trim().split(/\s+/);

    if (!prefijo.every(
      (valor, indice) => tokens[indice] === valor,
    )) {
      return false;
    }

    const seleccion = tokens.slice(prefijo.length);
    const aprobados = new Set<string>(inventario);

    return (
      aprobados.size === inventario.length &&
      seleccion.length === aprobados.size &&
      new Set(seleccion).size === seleccion.length &&
      seleccion.every(archivo => aprobados.has(archivo))
    );
  } catch {
    return false;
  }
}
