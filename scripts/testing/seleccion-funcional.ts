import { readFileSync } from 'node:fs';

const argumentosNodeSerial = ['--import', 'tsx', '--test', '--test-concurrency=1'];

const archivoPedidos = 'tests/pedidos.test.ts';

function leerInventarioFuncional(): string[] {
  const inventario: unknown = JSON.parse(readFileSync('scripts/testing/inventario-funcional-aprobado.json', 'utf8'));
  if (!Array.isArray(inventario) || !inventario.every((archivo: unknown) => typeof archivo === 'string') ||
      new Set(inventario).size !== inventario.length || !inventario.includes(archivoPedidos)) {
    throw new Error('Inventario funcional incompleto o duplicado.');
  }
  return inventario;
}

export function seleccionFuncionalCompleta(): string[] | undefined {
  try {
    const paquete = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts?: Record<string, unknown> };
    const comando = paquete.scripts?.['test:node'];
    if (typeof comando !== 'string') return undefined;
    const tokens = comando.trim().split(/\s+/);
    const prefijo = ['node', ...argumentosNodeSerial];
    if (!prefijo.every((valor, indice) => tokens[indice] === valor)) return undefined;
    const seleccion = tokens.slice(prefijo.length);
    const aprobados = new Set(leerInventarioFuncional());
    return seleccion.length === aprobados.size && new Set(seleccion).size === seleccion.length &&
      seleccion.every(archivo => aprobados.has(archivo)) ? seleccion : undefined;
  } catch {
    return undefined;
  }
}

export function argumentosHistoricos(archivos: readonly string[], opciones: readonly string[] = []): string[] {
  return [...argumentosNodeSerial, '--test-skip-pattern=^Pedidos reservados$', ...opciones, ...archivos];
}
