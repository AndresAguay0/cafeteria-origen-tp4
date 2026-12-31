import { GraphQLError, Kind } from 'graphql';
import type { ASTVisitor, SelectionSetNode, ValidationContext, ValidationRule } from 'graphql';

/**
 * Profundidad máxima por operación (dec. 49). Cambiar el máximo es cambiar esta
 * constante.
 */
export const MAXIMA_PROFUNDIDAD = 6;

/**
 * Regla de validación que rechaza una operación con más de `maximo` niveles de
 * campos (change limites-consulta, design, sección 1). Corre antes de ejecutar
 * cualquier campo.
 *
 * - El campo raíz vale 1 y los campos sin subcampos también cuentan.
 * - Un fragmento no suma nivel: cuentan los campos que contiene.
 * - `__schema` y `__type` no cuentan, ni tampoco sus subcampos.
 * - Reporta un solo error por operación. El texto no llega al cliente: Apollo lo
 *   marca como GRAPHQL_VALIDATION_FAILED y `formatError` lo convierte en
 *   BAD_USER_INPUT.
 */
export function maximaProfundidad(maximo: number): ValidationRule {
  return (context: ValidationContext): ASTVisitor => {
    // Profundidad de cada fragmento ya medido, para recorrerlo una sola vez.
    const profundidadPorFragmento = new Map<string, number>();

    // Fragmentos que se están recorriendo, para no entrar en un bucle si se
    // referencian entre sí. El ciclo en sí lo rechaza la regla estándar
    // NoFragmentCycles.
    const enRecorrido = new Set<string>();

    function profundidadDelFragmento(nombre: string): number {
      const guardada = profundidadPorFragmento.get(nombre);
      if (guardada !== undefined) {
        return guardada;
      }
      const fragmento = context.getFragment(nombre);
      if (!fragmento || enRecorrido.has(nombre)) {
        return 0;
      }
      enRecorrido.add(nombre);
      const profundidad = medirProfundidad(fragmento.selectionSet);
      enRecorrido.delete(nombre);
      profundidadPorFragmento.set(nombre, profundidad);
      return profundidad;
    }

    /** Niveles de campos de una selección. */
    function medirProfundidad(seleccion: SelectionSetNode): number {
      let maxima = 0;
      for (const nodo of seleccion.selections) {
        let profundidad = 0;
        switch (nodo.kind) {
          case Kind.FIELD:
            if (nodo.name.value !== '__schema' && nodo.name.value !== '__type') {
              profundidad = 1 + (nodo.selectionSet ? medirProfundidad(nodo.selectionSet) : 0);
            }
            break;
          case Kind.INLINE_FRAGMENT:
            profundidad = medirProfundidad(nodo.selectionSet);
            break;
          case Kind.FRAGMENT_SPREAD:
            profundidad = profundidadDelFragmento(nodo.name.value);
            break;
        }
        maxima = Math.max(maxima, profundidad);
      }
      return maxima;
    }

    return {
      OperationDefinition(operacion) {
        if (medirProfundidad(operacion.selectionSet) > maximo) {
          context.reportError(new GraphQLError('Demasiada profundidad en la operación.', { nodes: operacion }));
        }
        // La selección ya se recorrió: no hace falta que el visitante entre.
        return false;
      },
    };
  };
}
