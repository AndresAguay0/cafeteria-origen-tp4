# Design

## Context

Ver `proposal.md` (Why) y `specs/limpieza-pedidos-test/spec.md` (requisitos CA-1 a CA-3).

Estado actual (`master`, `769a5ef`):
- `tests/pedidos.test.ts`, `describe('Pedidos')`: crean pedidos sin borrarlos `POST /api/pedidos calcula el total del pedido` (Ana, mesa 3), `el total es la suma de calcularPrecio() por cantidad` (Beto, 1), `GET /api/pedidos/:id devuelve el pedido con sus items` (Caro, 7) y `el estado de un pedido se puede actualizar` (Dani, 2). CA-19 y CA-20 ya se limpian con `t.after`.
- `GET /api/pedidos lista los pedidos de todas las mesas` exige `length >= 2`. Se cumple por los pedidos de los dos tests anteriores.
- `tests/reportes.test.ts`, `describe('Reportes')`: `la facturación crece al crear un pedido` crea un pedido (Test, mesa 9) sin borrarlo.
- La carga inicial (`src/inicializar.ts`) no inserta pedidos.
- `prepararBase()` llama a `inicializarBase()`, que solo inserta usuarios y productos con `ON CONFLICT DO NOTHING`. No toca `pedidos` ni `pedido_items`, así que la foto de ids de CA-1 y CA-2 no depende de ella.
- `pedido_items.pedido_id` referencia a `pedidos(id)` con `ON DELETE CASCADE`.
- `tests/helpers.ts` registra un `after` en la raíz del archivo que cierra el pool (`db.pool.end()`).
- `test:node` corre con `--test-concurrency=1`: los archivos no se ejecutan en paralelo.

## Goals / Non-Goals

**Goals:**
- Que las dos suites dejen `pedidos` y `pedido_items` como las encontraron.
- Borrar solo lo que crearon, identificado por id.

**Non-Goals:**
- Limpiar pedidos ya acumulados.
- Tocar `crear-pedido.test.ts`, la batería de seguridad, `src/`, el esquema o las dependencias.
- Cambiar aserciones o datos de los tests existentes.

## Decisions

### 1. Alcance de la modificación de los tests existentes

En `tests/pedidos.test.ts` y `tests/reportes.test.ts` solo se agregan:
- los imports que hagan falta (`after` de `node:test` y `* as db from '../src/db'` en `reportes.test.ts`);
- un arreglo `pedidosCreados: number[]` por `describe`;
- una línea después de cada `POST /api/pedidos` que no se limpia hoy, que anota el id;
- un `after` del `describe` que los borra.

Ninguna aserción cambia, ni se agrega ni se quita ninguna. Los datos que envían los tests tampoco cambian. No es modificar un test para que pase (AGENTS.md): la limpieza es justamente lo que pide el change, y las aserciones quedan iguales. Se revisa en el diff del PR.

### 2. Registro del id antes de cualquier aserción (regla revisada a mano)

El id se anota en la línea inmediatamente posterior al `POST`, antes de cualquier `assert`, y solo si es un entero:

    const id = Number(res.body?.id);
    if (Number.isInteger(id)) pedidosCreados.push(id);

El borrado va en un `after` del `describe`, no en el cuerpo del test. `node:test` ejecuta los `after` aunque falle un test, así que, si una aserción falla después de crear el pedido, el pedido igual se borra.

No hay un test automático para esta regla: lo garantiza `node:test` y se revisa en el diff. Hay que comprobar que ningún `assert` quede entre el `POST` y el registro del id.

### 3. Borrado por id, parametrizado

    after(async () => {
      if (pedidosCreados.length === 0) return;
      await db.query('DELETE FROM pedidos WHERE id = ANY($1::int[])', [pedidosCreados]);
    });

- Se borra por id y no por cliente o mesa, porque "Ana" o "Test" pueden coincidir con pedidos reales (CA-3).
- Los ítems caen por `ON DELETE CASCADE`. No hace falta un `DELETE` aparte.
- El `after` del `describe` corre antes que el `after` de raíz de `helpers.ts`, que cierra el pool, así que la conexión todavía está abierta.

### 4. Ubicación del registro

El arreglo y el `after` van dentro de cada archivo, sin helper compartido. Son dos archivos y unas pocas líneas, y así no se toca `tests/helpers.ts`, que usan todas las suites.

### 5. Test de verificación: `tests/limpieza-pedidos-test.test.ts`

Cada criterio es un test con el nombre del CA:
- `CA-1: pedidos.test.ts no deja pedidos nuevos`
- `CA-2: reportes.test.ts no deja pedidos nuevos`
- `CA-3: conserva un pedido previo con los mismos datos que uno de prueba`

Mecánica:
- Antes y después se toma una foto de los ids: `SELECT id FROM pedidos ORDER BY id` y `SELECT id FROM pedido_items ORDER BY id`.
- La suite se ejecuta en un proceso hijo con `execFile(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=tap', <archivo>])` (`node:child_process`, sin dependencias nuevas), con el `cwd` del repo, el entorno heredado sin `NODE_TEST_CONTEXT` y un tiempo máximo de 120 s.
- Entorno del hijo: se copia `process.env` y se borra la clave `NODE_TEST_CONTEXT` de la copia (`const entornoHijo = { ...process.env }; delete entornoHijo.NODE_TEST_CONTEXT;`), y se pasa `env: entornoHijo` a `execFile`. No se modifica `process.env` del proceso del test.
- Motivo: `node --test` define `NODE_TEST_CONTEXT` en el proceso de cada archivo de test. Si el hijo la hereda, Node avisa `node:test run() is being called recursively within a test file. skipping running files.`, no ejecuta la suite y termina con código 0.
- `--test-reporter=tap` fija el formato de la salida del hijo, para que el chequeo de abajo no dependa del reporter por defecto.
- Se comprueba que el proceso termine con código 0, que su salida TAP informe `# tests` mayor que 0 y `# fail 0`, y que las fotos sean iguales. Sin el conteo de tests, un hijo que no ejecuta nada pasaría como verde.
- CA-3 inserta los dos pedidos previos y sus ítems con SQL parametrizado, ejecuta las dos suites y verifica que esos pedidos y sus ítems sigan iguales. En un `t.after` los borra por id.
- `prepararBase()` se llama en un `before`, igual que en las demás suites.

Con la integración de la reserva exclusiva, los hijos de CA-1 y CA-3 deben usar la selección histórica aprobada y ejecutar los cinco casos de `Pedidos`. CA-2 y el hijo de reportes de CA-3 conservan la suite completa de reportes. Se mantienen las comparaciones de filas e IDs, la comprobación del resultado TAP y el borrado por ID de los pedidos previos creados por CA-3.

La batería ejecuta CA-19 y CA-20, incluidos los subcasos sin mesa y sin cliente, mediante el participante acreditado antes de delegar el recorrido histórico. Cada caso conserva sus comprobaciones de restitución del estado anterior. La cobertura de ambos recorridos es obligatoria. Una omisión o un fallo de admisión o cierre impide informar éxito. Las selecciones reservadas solo se ejecutan mediante la reserva exclusiva.

Al correr dentro de `test:node`, con `--test-concurrency=1`, ningún otro archivo escribe pedidos mientras tanto. Si alguien usa la app sobre la misma base durante la corrida, CA-1 y CA-2 pueden fallar por un pedido ajeno. Se acepta ese riesgo.

### 6. Rojo esperado

- CA-1 y CA-2 fallan hoy porque las fotos difieren: quedan cuatro pedidos nuevos en un caso y uno en el otro, con sus ítems.
- CA-3 pasa desde el principio, porque hoy no se borra nada. Es una guarda contra una limpieza por cliente o mesa, y se acepta que esté en verde en el commit de tests. Se deja escrito en el PR.

## Risks / Trade-offs

- [El test ejecuta los cinco casos históricos de pedidos y la suite de reportes en procesos hijos] → Suma unos segundos a `npm test`. Se acepta.
- [La regla del punto 2 no tiene test automático] → Revisión manual del diff; lo cubre el comportamiento de `after` de `node:test`.
- [Los pedidos ya acumulados no se limpian] → Fuera de alcance; `docker compose down -v` o el reset de `base-testing`.
