# Codex conversation

## User

Analizar la incorporación de un resolver explícito para Pedido.mesa, solicitada por el integrante B.

- openspec/specs/dataloader-pedidos/spec.md, CA-5.
- Diseño archivado de dataloader-pedidos.
- Contratos de consulta-pedido, crear-pedido, gestion-pedidos y cola-barra.

Actualmente la mesa se construye en cabeceraAGraphQL y en Mutation.crearPedido. El objeto de resolvers Pedido no declara mesa.

2. Identificar el cambio mínimo para incorporar Pedido.mesa como resolver explícito, evitando duplicar lógica o romper los adaptadores existentes.
3. Conservar el número de mesa y null para retiro sin SQL adicional ni cargas de DataLoader.

No provocar fallos RED artificiales.
No modificar código, pruebas, SDL ni especificaciones archivadas.
No instalar dependencias adicionales.
No realizar commits ni push.
Detenerse para aprobación manual del plan.

## Assistant

## Análisis

`Pedido.mesa` ya se arma en `cabeceraAGraphQL` a partir de `pedidos.mesa`: si el texto contiene un número, crea `{ numero }`; si es `null`, devuelve `null`. El resolver `Pedido` declara `items` y `cliente`, pero no `mesa`. Por eso GraphQL usa el acceso implícito al objeto padre.

Los tres caminos que construyen un padre de tipo `Pedido` son:

- **Consulta y listados:** `pedidoAGraphQL` reutiliza `cabeceraAGraphQL`; lo usa `Query.pedido` y también `delegarListado`, compartido por `Query.pedidos` y `Mesa.pedidos`.
- **Creación:** `Mutation.crearPedido` arma `mesa` por separado e incluye `pedidos: []`.
- **Cambio de estado:** `Mutation.cambiarEstadoPedido` llama a `pedidoAGraphQL` y recibe la mesa desde `cabeceraAGraphQL`.

El cambio mínimo propuesto es declarar `Pedido.mesa` en `src/graphql/resolvers/pedido.ts` para devolver la mesa ya presente en el padre, y ampliar el tipo `PedidoAdaptado` para incluir ese campo en su forma consumible por el resolver. Así no se duplica la conversión del número ni se cambia cómo se construyen los pedidos en los resolvers raíz o las mutaciones.

La creación ya entrega el número de mesa y `pedidos: []`; el resolver explícito puede devolver ese objeto directamente, conservando el adaptador existente. Para retiro devolverá `null`. En ambos casos no hace falta SQL ni una carga de DataLoader: la lectura usa el dato de cabecera que ya trae el padre. `Mesa.pedidos` seguiría siendo un campo distinto, protegido en su propio resolver con `requerirRol`; sus errores y propagación GraphQL no cambian.

## Contrato y cobertura

Esto parece una **refactorización bajo contratos aprobados**, no un cambio de comportamiento: cumple dataloader-pedidos CA-5, donde `mesa { numero }` devuelve 12 o `null` sin SQL adicional ni carga para retiro. También respeta las decisiones 12, 23 y 28. El SDL no requiere cambios.


## User

Plan de refactorización aprobado. Ejecutar únicamente la línea de base antes de modificar código.

Recuperar el procedimiento de aislamiento PostgreSQL utilizado en las sesiones anteriores, consultando:

- decisiones.md, decisión 56.
- docs/sesiones/2026-12-20-implementacion-tdd-dataloader-pedidos-abreviada.md.
- docs/sesiones/2026-12-20-implementacion-tdd-cola-barra-integracion-abreviada.md.
- scripts e infraestructura de testing disponibles en dev.

Las verificaciones anteriores utilizaron PostgreSQL temporal aislado, base origen_test y usuario dedicado origen_test_runner.

Preparar un entorno Docker independiente siguiendo las mismas garantías de aislamiento. Verificar identidad efectiva, permisos, red, volumen y base antes de ejecutar cualquier escritura.

Ejecutar:
- CA-5 de dataloader-pedidos.
- npm test.
- npm run typecheck.

Confirmar en la ejecución:
- CA-5 sin SQL adicional.
- CA-13 de DataLoader con un máximo de tres consultas.
- CA-6 de cola-barra con un máximo de cuatro consultas.
- Regresiones de creación, gestión y autorización anidada en verde.

Registrar los resultados como línea de base GREEN previa a la refactorización.

No modificar código, pruebas ni especificaciones.
No realizar commits ni push.
Detenerse para revisión manual.

**Línea de base GREEN previa a la refactorización.** No modifiqué archivos del repositorio.

La ejecución usó un entorno Docker independiente: red interna privada, volumen temporal y PostgreSQL exclusivo. Antes de inicializar el esquema, la conexión efectiva confirmó `origen_test`, usuario `origen_test_runner`, sin privilegio de superusuario y sin permiso para conectarse a la base bootstrap `postgres`. No usé la base `origen` del Compose habitual ni publiqué puertos.

- **CA-5 de DataLoader:** pasó en `tests/vitest/dataloader-pedidos.vitest.test.ts`, dentro de sus 30 pruebas verdes. Verificó mesa `"12"` → `12`, retiro → `null`, sin SQL adicional ni llamadas a DataLoader.
- **CA-13 de DataLoader:** pasó con **3 consultas SQL**: cabeceras, ítems y productos.
- **CA-6 de cola-barra:** pasó con **4 consultas SQL**; el contador registró todas las sentencias del grafo y no excluyó ninguna.
- **Regresiones de creación, gestión y autorización anidada:** quedaron incluidas en la suite completa y pasaron. También pasó CA-14 de invalidación de DataLoader.
- **`npm test`:** 308/308 pruebas Node y 391 pruebas Vitest; 0 fallidas y 0 canceladas.
- **`npm run typecheck`:** aprobado.

## User

Autorizar la implementación de la refactorización de Pedido.mesa.

La línea de base GREEN fue aprobada:
- 308 pruebas Node y 391 Vitest.
- CA-5 sin SQL adicional ni cargas de DataLoader.
- CA-13: 3 consultas SQL.
- CA-6 de cola-barra: 4 consultas SQL.
- typecheck aprobado.

Implementar el cambio mínimo en src/graphql/resolvers/pedido.ts:

- Declarar un resolver explícito Pedido.mesa que reutilice la mesa presente en el padre.
- Reutilizar el tipo PedidoAdaptado existente, que ya declara mesa.
- Mantener el número de mesa y null para retiro.
- No duplicar conversiones ni introducir consultas SQL o cargas adicionales.
- Conservar cabeceraAGraphQL, pedidoAGraphQL, Mutation.crearPedido y Mesa.pedidos sin cambios, salvo necesidad estrictamente justificada.

No modificar SDL, contratos, especificaciones archivadas ni pruebas existentes.
No provocar RED artificial.

Ejecutar las verificaciones en Docker con el mismo aislamiento PostgreSQL de la línea de base:

- npm test
- npm run typecheck
- npm run test:seguridad con NODE_ENV=development
- npm run check:security
- npm run codegen:check

Confirmar CA-5, CA-13 con máximo tres consultas y CA-6 con máximo cuatro consultas.

Comparar los resultados con la línea de base y verificar las regresiones de creación, gestión, autorización e invalidación de DataLoader.

     export const Pedido = {
    +  mesa(padre: Pick<PedidoAdaptado, 'mesa'>): PedidoAdaptado['mesa'] {
    +    return padre.mesa;
    +  },
    +
       async items(padre: Pick<PedidoAdaptado, 'id' | 'items'>, _: unknown, ctx: Contexto) {

Las verificaciones pasaron en Docker con PostgreSQL temporal aislado. La identidad efectiva fue `origen_test` / `origen_test_runner`, sin superusuario; el rol no podía conectar a la base bootstrap `postgres`. Red, volumen y contenedor temporales se retiraron.

- `npm test`: **308 Node y 391 Vitest**, sin fallos ni cancelaciones. Las 30 pruebas de `dataloader-pedidos.vitest.test.ts` pasaron.
- `npm run typecheck`: aprobado.
- `npm run test:seguridad`: **207/207**, sin fallos ni cancelaciones.
- `npm run check:security`: **37/37 controles críticos**.
- `npm run codegen:check`: aprobado.
- CA-5: conserva número y `null` para retiro, sin SQL adicional ni cargas.
- CA-13: **3 consultas SQL**.
- CA-6 de cola-barra: **4 consultas SQL**, sin consultas excluidas.
- CA-14 de invalidación y las regresiones funcionales incluidas: en verde.
- `git diff --check`: aprobado.
