import { GraphQLError, Kind } from 'graphql';
import type { ASTVisitor, SelectionSetNode, ValidationContext, ValidationRule } from 'graphql';

/**
 * Máximo de alias por operación (dec. 36). Cambiar el máximo es cambiar esta
 * constante.
 */
export const MAXIMO_ALIAS = 5;

/**
 * Regla de validación que rechaza una operación con más de `maximo` alias
 * (design, sección 5). Corre antes de ejecutar cualquier campo.
 *
 * - Cuenta los alias de cualquier campo, incluido `__typename`, y los de los
 *   campos anidados.
 * - Cada spread suma los alias de su fragmento: un fragmento con 3 alias usado
 *   2 veces suma 6.
 * - Corta el recorrido apenas el conteo supera el máximo y reporta un solo
 *   error por operación. El texto no llega al cliente: Apollo lo marca como
 *   GRAPHQL_VALIDATION_FAILED y `formatError` lo convierte en BAD_USER_INPUT.
 */
export function maximoAlias(maximo: number): ValidationRule {
  return (context: ValidationContext): ASTVisitor => {
    // Con `tope` alias ya se sabe que la operación se rechaza: no hace falta
    // seguir contando.
    const tope = maximo + 1;

    // Alias de cada fragmento ya contado, hasta `tope`. Cada spread suma el
    // valor guardado sin volver a recorrer el fragmento: así un documento con
    // fragmentos que se usan unos a otros varias veces se recorre una sola vez
    // por fragmento, tenga alias o no.
    const aliasPorFragmento = new Map<string, number>();

    // Fragmentos que se están recorriendo, para no entrar en un bucle si se
    // referencian entre sí. El ciclo en sí lo rechaza la regla estándar
    // NoFragmentCycles.
    const enRecorrido = new Set<string>();

    function aliasDelFragmento(nombre: string): number {
      const guardado = aliasPorFragmento.get(nombre);
      if (guardado !== undefined) {
        return guardado;
      }
      const fragmento = context.getFragment(nombre);
      if (!fragmento || enRecorrido.has(nombre)) {
        return 0;
      }
      enRecorrido.add(nombre);
      const total = contarAlias(fragmento.selectionSet);
      enRecorrido.delete(nombre);
      aliasPorFragmento.set(nombre, total);
      return total;
    }

    /** Cuenta los alias de una selección. Deja de recorrer al llegar a `tope`. */
    function contarAlias(seleccion: SelectionSetNode): number {
      let total = 0;
      for (const nodo of seleccion.selections) {
        switch (nodo.kind) {
          case Kind.FIELD:
            if (nodo.alias) {
              total += 1;
            }
            if (nodo.selectionSet && total < tope) {
              total += contarAlias(nodo.selectionSet);
            }
            break;
          case Kind.INLINE_FRAGMENT:
            total += contarAlias(nodo.selectionSet);
            break;
          case Kind.FRAGMENT_SPREAD:
            total += aliasDelFragmento(nodo.name.value);
            break;
        }
        if (total >= tope) {
          return tope;
        }
      }
      return total;
    }

    return {
      OperationDefinition(operacion) {
        if (contarAlias(operacion.selectionSet) > maximo) {
          context.reportError(new GraphQLError('Demasiados alias en la operación.', { nodes: operacion }));
        }
        // La selección ya se recorrió: no hace falta que el visitante entre.
        return false;
      },
    };
  };
}
