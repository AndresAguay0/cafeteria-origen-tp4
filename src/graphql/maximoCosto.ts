import type { ApolloServerPlugin } from '@apollo/server';
import {
  GraphQLError,
  Kind,
  getNamedType,
  getVariableValues,
  isInterfaceType,
  isObjectType,
  valueFromAST,
} from 'graphql';
import type {
  DocumentNode,
  FieldNode,
  FragmentDefinitionNode,
  GraphQLArgument,
  GraphQLNamedType,
  GraphQLSchema,
  OperationDefinitionNode,
  SelectionSetNode,
} from 'graphql';

import type { Contexto } from './contexto';

/**
 * Costo máximo por operación (dec. 49). Cambiar el máximo es cambiar esta
 * constante.
 */
export const MAXIMO_COSTO = 1000;

/** Rango de `limit` (dec. 9). Acá solo acota el cálculo: lo valida cada resolver. */
const LIMIT_MINIMO = 1;
const LIMIT_MAXIMO = 100;

/**
 * Error de una operación que supera el costo máximo. `formatError` lo reconoce
 * por la clase para usar su mensaje fijo, distinto del de los demás
 * TOO_MANY_REQUESTS. Sin `http.status`, Apollo respondería 500.
 */
export class ErrorCosto extends GraphQLError {
  constructor() {
    super('La operación supera el costo máximo.', {
      extensions: { code: 'TOO_MANY_REQUESTS', http: { status: 429 } },
    });
  }
}

interface DatosOperacion {
  esquema: GraphQLSchema;
  documento: DocumentNode;
  operacion: OperationDefinitionNode;
  /** Variables ya convertidas a su tipo, con sus valores por defecto. */
  variables: Record<string, unknown>;
}

/**
 * Costo de una operación (change limites-consulta, design, sección 3).
 *
 * - Cada campo cuesta 1 más el costo de sus subcampos. Si tiene argumento
 *   `limit`, el costo de los subcampos se multiplica por su valor.
 * - Cada uso de un fragmento suma su costo.
 * - `__schema` y `__type` no cuentan, ni tampoco sus subcampos.
 * - Deja de sumar al superar `maximo`: el resultado solo sirve para saber si lo
 *   supera.
 *
 * Espera un documento ya validado, así que no puede haber ciclos de fragmentos.
 */
function calcularCosto({ esquema, documento, operacion, variables }: DatosOperacion, maximo: number): number {
  const tope = maximo + 1;

  const fragmentos = new Map<string, FragmentDefinitionNode>();
  for (const definicion of documento.definitions) {
    if (definicion.kind === Kind.FRAGMENT_DEFINITION) {
      fragmentos.set(definicion.name.value, definicion);
    }
  }

  // Costo de cada fragmento ya calculado, para recorrerlo una sola vez.
  const costoPorFragmento = new Map<string, number>();

  function costoDelFragmento(nombre: string): number {
    const guardado = costoPorFragmento.get(nombre);
    if (guardado !== undefined) {
      return guardado;
    }
    const fragmento = fragmentos.get(nombre);
    if (!fragmento) {
      return 0;
    }
    const costo = costoDeSeleccion(fragmento.selectionSet, esquema.getType(fragmento.typeCondition.name.value));
    costoPorFragmento.set(nombre, costo);
    return costo;
  }

  /**
   * Valor de `limit` para el cálculo. Omitido o `null`, vale el del esquema. Fuera
   * de rango se lleva al extremo más cercano: así un negativo no descuenta costo y
   * el resolver sigue respondiendo BAD_USER_INPUT.
   */
  function valorDeLimit(campo: FieldNode, argumento: GraphQLArgument): number {
    const nodo = campo.arguments?.find((arg) => arg.name.value === 'limit');
    const enviado: unknown = nodo ? valueFromAST(nodo.value, argumento.type, variables) : undefined;
    const valor = enviado ?? argumento.defaultValue;
    if (typeof valor !== 'number') {
      return LIMIT_MAXIMO;
    }
    return Math.min(LIMIT_MAXIMO, Math.max(LIMIT_MINIMO, valor));
  }

  function costoDelCampo(campo: FieldNode, tipoPadre: GraphQLNamedType | undefined): number {
    const nombre = campo.name.value;
    if (nombre === '__schema' || nombre === '__type') {
      return 0;
    }
    if (!campo.selectionSet) {
      return 1;
    }
    const definicion =
      isObjectType(tipoPadre) || isInterfaceType(tipoPadre) ? tipoPadre.getFields()[nombre] : undefined;
    const costoSubcampos = costoDeSeleccion(
      campo.selectionSet,
      definicion ? getNamedType(definicion.type) : undefined
    );
    const limit = definicion?.args.find((arg) => arg.name === 'limit');
    return 1 + (limit ? valorDeLimit(campo, limit) : 1) * costoSubcampos;
  }

  function costoDeSeleccion(seleccion: SelectionSetNode, tipo: GraphQLNamedType | undefined): number {
    let total = 0;
    for (const nodo of seleccion.selections) {
      switch (nodo.kind) {
        case Kind.FIELD:
          total += costoDelCampo(nodo, tipo);
          break;
        case Kind.INLINE_FRAGMENT:
          total += costoDeSeleccion(
            nodo.selectionSet,
            nodo.typeCondition ? esquema.getType(nodo.typeCondition.name.value) : tipo
          );
          break;
        case Kind.FRAGMENT_SPREAD:
          total += costoDelFragmento(nodo.name.value);
          break;
      }
      if (total >= tope) {
        return tope;
      }
    }
    return total;
  }

  return costoDeSeleccion(operacion.selectionSet, esquema.getRootType(operacion.operation) ?? undefined);
}

/**
 * Plugin que rechaza una operación de costo mayor que `maximo` antes de ejecutar
 * cualquier campo (design, sección 2).
 *
 * Es un plugin y no una regla de validación porque necesita los valores de las
 * variables. `didResolveOperation` corre en cada petición, también cuando Apollo
 * reutiliza un documento ya validado.
 */
export function maximoCosto(maximo: number): ApolloServerPlugin<Contexto> {
  return {
    async requestDidStart() {
      return {
        async didResolveOperation({ schema, document, operation, request }) {
          if (!operation) {
            return;
          }
          const variables = getVariableValues(schema, operation.variableDefinitions ?? [], request.variables ?? {});
          if (!variables.coerced) {
            // Variables inválidas: Apollo las rechaza con BAD_USER_INPUT sin ejecutar nada.
            return;
          }
          const datos = { esquema: schema, documento: document, operacion: operation, variables: variables.coerced };
          if (calcularCosto(datos, maximo) > maximo) {
            throw new ErrorCosto();
          }
        },
      };
    },
  };
}
