## Context

El PR #169 incorporó el auxiliar, su suite Vitest y `docs/testing-fixtures-exclusivas.md`. `tests/usuario-exclusivo.ts` genera `fx_` seguido de 28 dígitos hexadecimales, obtiene una contraseña aleatoria propia, calcula el hash con bcrypt y entrega `{ id, username, password }` al callback tras `INSERT ... RETURNING id`. Antes del alta y de la baja valida configuración, destino del pool y del cliente y privilegios efectivos sobre el cliente que ejecuta la operación. La consulta de usos vigentes encontró llamadas de dos argumentos en la suite Vitest y en la documentación. Falla 30 y la adaptación CSRF son consumidores de integración previstos.

`docker/initdb/01-esquema.sql` declara `usuarios.username` como `TEXT NOT NULL UNIQUE`. `docker/testing/preparar.sql` reutiliza ese DDL. La columna no declara una longitud máxima ni un patrón. El login GraphQL valida que `usuario` sea una cadena no vacía y el servicio busca el username exacto mediante un parámetro. Los guiones y los 39 caracteres del formato propuesto son compatibles con esos caminos. El máximo de 39 es una restricción del fixture.

El diseño de `verificacion-autorizacion-campos` (“Aislamiento y recuperación”) pide una marca UUID común por caso y rol, lectura previa, `RETURNING` y limpieza comprobada. El auxiliar puede aportar la identidad persistida del usuario y su limpieza con un predicado más específico de id, username y hash. El consumidor sigue a cargo de preparar y retirar sus otros recursos y de instalar sus hooks antes de escribir. La reserva, integrada como especificación en el PR #176, acredita el recorrido y su conexión por otro mecanismo. La decisión 56 y las guardas de `base-testing` siguen aplicando.

## Goals / Non-Goals

**Objetivos.** Permitir que el consumidor proporcione su marca, conservando el contrato de dos argumentos, la estructura recibida por el callback y los controles de propiedad. Detectar entradas inválidas, colisiones y limpieza incompleta con señales observables desde Vitest.

**Fuera de alcance.** Implementación de falla 30, cambios de productos, pedidos o sesiones, migraciones GraphQL, reserva, CA-19/20, cambios de schema SQL o GraphQL, dependencias nuevas y cambios de runners o selección.

## Decisions

### Firma y representación

Proponer `conUsuarioExclusivo(rol, caso, opciones?: Readonly<{ uuid: string }>)`. Mantiene el orden de los argumentos y el tipo `Promise<void>` del auxiliar. Si se omiten las opciones, o el tercer argumento vale `undefined`, se mantiene `fx_` más 28 dígitos hexadecimales aleatorios (31 caracteres). Si se pasa un objeto de opciones, `uuid` es obligatorio. Una opción presente pero inválida produce un error de entrada. Se valida en ejecución para cubrir también llamadas que no pasen por el contrato estático.

Aceptar una cadena UUID v4 de 36 caracteres ASCII, en minúsculas, con bloques `8-4-4-4-12`, nibble de versión `4` y variante `8`, `9`, `a` o `b`. Es el formato de `randomUUID()` de Node que puede generar C para su escenario. Una sola representación evita que el mismo UUID en otro casing termine como otro username de texto. Se conserva la cadena exacta y se antepone `fx_`. Comprobar el resultado antes de tomar un cliente, con longitud de 39 caracteres para el camino externo y máximo de 39 para el auxiliar. Rechazar cadenas vacías, whitespace, formas compactas o con llaves, mayúsculas, versión o variante distintas y tipos incompatibles. Un valor inválido nunca activa la generación automática ni se recorta, convierte o normaliza. Los dos formatos tienen longitudes y formas distintas.

Un tercer argumento posicional de tipo cadena sería compatible, pero expresa menos claramente la intención del dato. Un objeto como primer argumento obligaría a introducir una sobrecarga con dos formas de llamada. Admitir casing alternativo y convertirlo agrega una transformación que C tendría que replicar al correlacionar recursos. El objeto opcional y el UUID canónico completo resuelven el consumidor con una única extensión.

### Colisión, credenciales y propiedad

El UUID es la marca de correlación. La contraseña y el hash bcrypt con sal se generan para la propia invocación, independientemente de la marca. La consulta previa usa el username exacto parametrizado. Una fila previa interrumpe antes del `INSERT`. Si hay una carrera entre esa consulta y el alta, `UNIQUE` puede rechazar el `INSERT` con `23505`. En ambos casos el callback queda sin invocar y el auxiliar deja intacta la fila ajena. No se usa upsert, reintento con otro nombre ni baja de recuperación ante una colisión confirmada.

Con alta confirmada, el callback recibe el username persistido, la contraseña propia y el id retornado. La limpieza exige coincidencia única por username y hash, y coteja el id capturado. Si la escritura se intentó pero se perdió su respuesta, solo se recupera el id de una coincidencia inequívoca de username y hash propio. La recuperación no invoca el callback y conserva el error del alta. Un nombre conocido, un UUID compartido, un id discordante o una coincidencia múltiple carecen de evidencia suficiente. El `DELETE` parametrizado exige id, username y hash; la operación tiene que afectar una sola fila y una relectura debe confirmar ausencia por id y username, incluso si el callback falló. Un resultado incierto, residuo o pérdida de permisos se informa sin borrar por otros predicados.

Conservar la semántica de `Error` del auxiliar. Un único fallo ordinario conserva su objeto. Si fallan el caso o el alta y también falla la limpieza, el `AggregateError` conserva ambos en orden causal. Los errores del driver se representan por etapa con el saneamiento existente, sin credenciales, hash, SQL ni detalles de filas. Un rechazo de validación es un error local en castellano y no pasa por `extensions.code` porque el auxiliar no es una entrada GraphQL.

### Capacidad y dependencias

`testing-infrastructure` es la capacidad vigente de infraestructura y dobles reutilizables. Su contrato integrado está en `openspec/changes/infra-testing/specs/testing-infrastructure/spec.md`, y en esta rama todavía no está consolidado en `openspec/specs/`. Se agregan requisitos, desde CA-14, sin redefinir los CA-1 a CA-13. CA-71 de `sesion` y CA-72 de `crear-pedido`, citados en la suite histórica de fixtures, pertenecen a las regresiones de `adaptacion-tests-tp4-csrf-graphql`. CA-24 a CA-29 de la falla 30 siguen en `autorizacion`.

Al adoptar `reserva-exclusiva-testing`, el runner acredita el proceso antes de importar y controla la vigencia del recorrido. La infraestructura verifica la conexión que usa el fixture. El UUID se usa solo para identificar el escenario. La adopción usa la entrada y el pool acreditados del recorrido, conserva las comprobaciones propias del auxiliar y coordina con C cualquier cambio de entrada o de cierre de los recursos del escenario.

### TDD aislado

Agregar `tests/vitest/usuario-exclusivo-uuid-externo.vitest.test.ts` bajo el patrón vigente. Usar el auxiliar real con un doble tipado de `src/db` instalado antes de evaluarlo, clientes distintos para alta y limpieza y un almacén de filas que modele la unicidad de username y compare id, username y hash en los argumentos parametrizados. La suite vigente simula un hash fijo y su selector solo contrasta id y username. La suite nueva debe distinguir hashes por invocación y hacer que el doble rechace una consulta de propiedad o baja que omita el hash. Mantener la suite existente y sus aserciones.

Usar eventos registrados para comprobar ausencia de adquisición, SQL o callback con entradas inválidas; introducir la fila rival entre lectura e inserción para la carrera y simular el alta confirmada sin respuesta. Modelar el caso de múltiples candidatos con una respuesta incoherente del doble. Inyectar comprobaciones de entorno/privilegios autorizadas y revocadas, residuos y errores independientes. Comprobar la liberación de cada cliente adquirido, el orden de los errores y el saneamiento con datos sintéticos. Preservar el orden de setup de Vitest, con centinelas en ambos caminos de `pg` (`Pool` y `Client`) y sin credenciales ni sockets reales.

## Risks / Trade-offs

- Reutilizar deliberadamente el mismo UUID mientras existe el usuario producirá un fallo de colisión. El consumidor genera un UUID por caso y rol y conserva el username devuelto.
- Si el escenario cambia el username o el hash, la limpieza conservadora puede dejar un residuo. El consumidor debe preservar ambos atributos durante el callback y retirar primero sus recursos dependientes.
- Los dobles permiten probar orden, identidad y efectos del auxiliar. La habilitación de recorridos reales exige su revisión de entorno y reserva por separado.
