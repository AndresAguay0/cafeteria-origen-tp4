import { resolve } from 'node:path';
import type { CasoSeguridad, ResultadoCasoSeguridad } from './admision-seguridad';

export interface EventoSeguridadNode {
  readonly type: 'test:start' | 'test:pass' | 'test:fail';
  readonly file?: string;
  readonly name: string;
  readonly nesting: number;
  readonly testNumber?: number;
  readonly suite?: boolean;
  readonly skip?: boolean | string;
  readonly todo?: boolean | string;
}

interface CasoFisico {
  readonly caso: CasoSeguridad;
  readonly titulo: string;
  readonly numero: number;
}

interface RegistroSeguridad {
  readonly archivo: string;
  readonly bloque: string;
  readonly casos: readonly CasoFisico[];
}

type RegistroEvento = { titulo: string; nivel: number; numero: number; caso?: CasoSeguridad; fin: boolean };

function secuencia({ bloque, casos }: RegistroSeguridad): RegistroEvento[] {
  const suite = { titulo: bloque, nivel: 0, numero: 1 };
  const registros: RegistroEvento[] = [{ ...suite, fin: false }];
  let padre: RegistroEvento | undefined;
  for (const { caso, titulo, numero } of casos) {
    if (caso.tipo !== 'subcaso' && padre) {
      registros.push(padre);
      padre = undefined;
    }
    const entrada = { caso, titulo, nivel: caso.tipo === 'subcaso' ? 2 : 1, numero };
    registros.push({ ...entrada, fin: false });
    const fin = { ...entrada, fin: true };
    if (caso.tipo === 'padre') padre = fin;
    else registros.push(fin);
  }
  if (padre) registros.push(padre);
  registros.push({ ...suite, fin: true });
  return registros;
}

export function observarRegistroSeguridad(
  raiz: string, registro: RegistroSeguridad, eventos: readonly EventoSeguridadNode[],
  registrar?: (resultados: readonly ResultadoCasoSeguridad[]) => void,
): ResultadoCasoSeguridad[] | undefined {
  if (registro.casos.length === 0) return;
  const esperados = secuencia(registro);
  if (eventos.length !== esperados.length) return;

  const archivo = resolve(raiz, registro.archivo);
  const resultados: ResultadoCasoSeguridad[] = [];
  let falloDelBloque = false;
  for (const [indice, evento] of eventos.entries()) {
    const esperado = esperados[indice];
    if (!evento.file || resolve(evento.file) !== archivo || evento.name !== esperado.titulo ||
        evento.nesting !== esperado.nivel || evento.skip || evento.todo ||
        (evento.type !== 'test:start') !== esperado.fin) return;
    if (!esperado.fin) continue;
    if (evento.testNumber !== esperado.numero || Boolean(evento.suite) !== (esperado.nivel === 0)) return;
    if (esperado.caso) {
      resultados.push({ caso: esperado.caso, resultado: evento.type === 'test:pass' ? 'aprobado' : 'fallido' });
    } else falloDelBloque = evento.type === 'test:fail';
  }
  registrar?.(resultados);
  if (falloDelBloque && resultados.every(r => r.resultado === 'aprobado')) return;
  return resultados;
}
