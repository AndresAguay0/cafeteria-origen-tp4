## Context

Auditoría estática. d13b5c0 es ancestro de HEAD y HEAD coincide con origin/dev local en 63fd2da. Se compararon los cuatro blobs históricos con el árbol de trabajo, el SDL y las capacidades vigentes y sus deltas en changes/archive del 17 al 20 de diciembre. auth y productos siguen iguales. pedidos incorporó limpieza y dos casos REST. reportes incorporó limpieza y sesión ADMIN para las lecturas, conserva el retorno ante valores no finitos. Ningún resultado de ejecución se infiere de este análisis.

## Goals / Non-Goals

Acreditar las aserciones observables de los 28 originales. Conservar pruebas adicionales y contratos de transición. No sustituir seguridad, modificar pruebas existentes, intervenir en CSRF ni cambiar la API.

## Decisions

### Matriz individual

Cada prefijo indica archivo de origen en tests/ y cada índice el orden de declaración en d13b5c0. En destino, un nombre corto X significa tests/X.test.ts. E identifica el archivo propuesto tests/migracion-tests-funcionales-tp4.test.ts y sus CA locales. Los demás CA pertenecen al archivo indicado. Existente acredita la aserción por inspección, pendiente indica el complemento necesario y HTTP conserva el original sin CA numerado. Para éxitos GraphQL se exige 200 sin errores y datos esperados, incluso cuando REST creaba con 201. ID se compara como cadena. Las diferencias remiten a decisiones.md y al SDL.

| Origen | Aserción original | Destino y criterio | Diferencia y saldo |
|---|---|---|---|
| A1 auth.test.ts | login 200, username y admin | sesion CA-1, E CA-1 | Pendiente. CA-1 usa BARISTA. Verificar usuario y ADMIN reales con sid. |
| A2 auth.test.ts | yo 200, username y barista | sesion CA-1 y CA-2 | Existente. CA-1 fija BARISTA y CA-2 compara identidad y rol con login. |
| A3 auth.test.ts | clave errónea 401 | seguridad-sesion-graphql CA-5 | Existente. UNAUTHENTICATED, mensaje genérico y sin sid, dec. 16 y 33. |
| A4 auth.test.ts | inexistente 401 | seguridad-sesion-graphql CA-4 | Existente. Mismo cuerpo y ausencia de sid que A3. |
| A5 auth.test.ts | yo anónimo 401 | sesion CA-20 | Existente. yo null sin error, dec. 6. |
| A6 auth.test.ts | logout 200 tras login mozo | sesion CA-12 y CA-13, E CA-2 | Pendiente. La sesión existente es BARISTA. Verificar true y cierre MOZO. |
| P1 productos.test.ts | 200, arreglo de 20 | catalogo-graphql CA-1 | Existente. Lista pública de activos con IDs ordenados. |
| P2 productos.test.ts | Espresso Pocillo Colombia, Filtrado Taza grande Etiopía, Muffin de chocolate y Porción de torta selva negra | catalogo-graphql CA-4 y CA-6, E CA-3 | Pendiente. El muffin aislado no prueba las cuatro inclusiones. El título original menciona tres orígenes, sus cuatro literales no incluyen Brasil. |
| P3 productos.test.ts | 200, nueve, todos espresso | catalogo-graphql CA-2 | Existente. filtro.tipo EXPRESO, dec. 11. |
| P4 productos.test.ts | 200, dos de pastelería | catalogo-graphql CA-2 | Existente. También exige tipo PASTELERIA. |
| P5 productos.test.ts | 200, seis, todos Colombia | catalogo-graphql CA-3 | Existente. variedad pasa a filtro.origen y variedad.nombre. |
| P6 productos.test.ts | Espresso Pocillo Brasil 5020 | catalogo-graphql CA-5 y CA-16 | Existente. 18 × 140 + 2500 y precio en lista y detalle. |
| P7 productos.test.ts | seis pares nombre/precio | catalogo-graphql CA-5, CA-6, CA-16 y CA-17, E CA-3 | Pendiente. Existen 5020 y 2500. Faltan juntos 11140, 4040, 9200 y 4200 según tabla inferior. |
| P8 productos.test.ts | detalle Brasil 200, mismo ID y espresso | catalogo-graphql CA-16 | Existente. Lista y producto por ID iguales, EXPRESO. |
| P9 productos.test.ts | inexistente 404 | catalogo-graphql CA-18 | Existente. ID válido ausente comprobado, producto null sin error según SDL. |
| D1 pedidos.test.ts | 201, mesa 3, Ana, abierto, dos líneas, 13980 | crear-pedido CA-5 y CA-21, consulta-pedido-http CA-14, E CA-4 | Pendiente. CA-21 usa Brasil y 12540. Exigir Colombia 2 × 5740 + muffin 2500, PENDIENTE y Ana solo con rol habilitado, dec. 2 y 14. |
| D2 pedidos.test.ts | 201, tres Filtrado Taza grande Brasil, 6700 × 3 | crear-pedido CA-6 y CA-18, E CA-5 | Pendiente. Cantidades límite y repetidas no acreditan 20100 en mesa 1. |
| D3 pedidos.test.ts | listado 200, arreglo con al menos dos | gestion-pedidos-acceso CA-3 y gestion-pedidos-filtros CA-5, cola-barra-listado CA-6 | Existente por composición. Raíz sin filtros con varias mesas en datos controlados, barra real con filtros. Solo personal, sin depender de D1 y D2 ni exigir todos los registros más allá del límite. |
| D4 pedidos.test.ts | detalle 200 por ID, Caro, una línea, 11140 | consulta-pedido-detalle CA-9 y consulta-pedido-http CA-12 a CA-14, E CA-6 | Pendiente. Releer la compra de mesa 7 con BARISTA. El cliente es null para anónimo y CLIENTE. |
| D5 pedidos.test.ts | cambio 200 a preparando | gestion-pedidos-transiciones CA-20 | Existente. PENDIENTE a EN_PREPARACION con BARISTA y ADMIN, respuesta y persistencia. |
| R1 reportes.test.ts | 200 y dos campos numéricos | reportes-graphql CA-3 y CA-9 | Existente. ADMIN, igualdad exacta 601 y 3, también ceros. typeof Number aceptaba NaN. |
| R2 reportes.test.ts | alta 201, total 10040, facturación crece al menos ese importe si finita | reportes-graphql CA-3, E CA-7 | Pendiente. Fijar diferencias exactas +10040 y +1 con ADMIN. CA-3 usa datos preparados. El conteo incremental es un refuerzo solicitado. |
| R3 reportes.test.ts | 200, agrupación de tipo objeto | reportes-graphql CA-4 | Existente. ADMIN, lista de tipos y unidades exactas, dec. 4 y 53. |
| R4 reportes.test.ts | 200, si hay producto nombre y unidades no negativas | reportes-graphql CA-5, CA-6 y CA-9 | Existente. ADMIN, producto y unidades exactos, desempate y null sin ventas. |
| R5 reportes.test.ts | 200, arreglo filtrado por Brasil | administracion CA-14 y CA-17 | Existente. ADMIN, reportePorOrigen con unidades e importes por producto y filtro explícito Brasil entre tres orígenes. No duplicar. |
| R6 reportes.test.ts | GET / 200 y texto con Origen | reportes, la página principal se sirve | HTTP vigente, sin operación GraphQL. |
| R7 reportes.test.ts | GET /admin.html 200 | reportes, el panel de administración se sirve | HTTP vigente. Servir HTML no concede acceso a reportes. |
| R8 reportes.test.ts | GET /api/salud 200 y ok estrictamente true | reportes, GET /api/salud responde ok | HTTP vigente. Mantener la ruta y la aserción. |

| Producto P7 | Pesos |
|---|---:|
| Espresso Pocillo Brasil | 5020 |
| Espresso Taza grande Etiopía | 11140 |
| Filtrado Pocillo Brasil | 4040 |
| Filtrado Taza grande Etiopía | 9200 |
| Muffin de chocolate | 2500 |
| Porción de torta selva negra | 4200 |

Balance por archivo en orden existente, pendiente, HTTP. A 4/2/0, P 7/2/0, D 2/3/0, R 4/1/3. Total 17/8/3. P2 y P7 comparten E CA-3. Los valores de src/catalogo.ts explican los importes, pero las expectativas serán literales independientes.

### Revalidación de las 28 filas sobre la revisión integrada

El PR #172 integró la especificación en `177874b`, ancestro de `aba2439`, que preparó los siete complementos. Se cotejaron los cuatro archivos de `d13b5c0` con las aserciones vigentes en `51d73a5` y sus selecciones. La matriz anterior conserva el saldo del corte inicial. El cotejo mantiene **17 equivalencias, 8 filas cubiertas por 7 complementos y 3 contratos HTTP**.

Las equivalencias funcionales y los contratos HTTP están en el [inventario funcional aprobado](../../../../scripts/testing/inventario-funcional-aprobado.json); A3 y A4 pertenecen al complemento histórico de seguridad. Sus dos baterías se acreditaron en `43b1733`. Los siete complementos se ejecutaron por su [entrada Node reservada](../../../../tests/reservados/migracion-tests-funcionales-tp4.test.ts) en `0249f29`, con los siete resultados, salida `0` y reserva liberada. [Registro reservado](../../../../docs/base-testing.md#acreditación-operativa-de-la-migración-funcional-tp4-del-27122026) · [Registro común](../../../../docs/base-testing.md#acreditación-integral-de-la-revisión-común).

| Fila | Aserción cotejada en el destino |
| --- | --- |
| A1 | [Migración CA-1](../../../../tests/migracion-tests-funcionales-tp4.preparacion.ts#L196). Login real como ADMIN, identidad, `sid` y `yo` con esa sesión. |
| A2 | [Sesión CA-1 y CA-2](../../../../tests/sesion.test.ts#L74). Login BARISTA y `yo` con la misma identidad y rol. |
| A3 | [Seguridad de sesión CA-5](../../../../tests/seguridad-sesion-graphql.test.ts#L130). Contraseña incorrecta, `UNAUTHENTICATED` y ausencia de cookie. |
| A4 | [Seguridad de sesión CA-4](../../../../tests/seguridad-sesion-graphql.test.ts#L123). Usuario inexistente, mismo código y mensaje público que A3, sin cookie. |
| A5 | [Sesión CA-20](../../../../tests/sesion.test.ts#L160). `yo` anónimo devuelve `null` sin error, según la decisión 6. |
| A6 | [Migración CA-2](../../../../tests/migracion-tests-funcionales-tp4.preparacion.ts#L202). Logout MOZO con `true`, vencimiento de cookie y `yo: null` al reutilizar la `sid` anterior. |
| P1 | [Catálogo CA-1](../../../../tests/catalogo-graphql.test.ts#L34). Lista pública de 20 activos ordenados. |
| P2 | [Migración CA-3](../../../../tests/migracion-tests-funcionales-tp4.preparacion.ts#L219). Comprueba por nombre exacto los cuatro literales del caso original, dentro de siete nombres. |
| P3 | [Catálogo CA-2](../../../../tests/catalogo-graphql.test.ts#L51). Nueve resultados de tipo `EXPRESO`. |
| P4 | [Catálogo CA-2](../../../../tests/catalogo-graphql.test.ts#L51). Dos resultados de tipo `PASTELERIA`. |
| P5 | [Catálogo CA-3](../../../../tests/catalogo-graphql.test.ts#L59). Seis resultados con variedad Colombia. |
| P6 | [Catálogo CA-5 y CA-16](../../../../tests/catalogo-graphql.test.ts#L72). Precio literal 5020 y coincidencia en lista y detalle. |
| P7 | [Migración CA-3](../../../../tests/migracion-tests-funcionales-tp4.preparacion.ts#L219). Compara los seis pares de nombre y precio literales en una sola lista. |
| P8 | [Catálogo CA-16](../../../../tests/catalogo-graphql.test.ts#L234). Igualdad de ID, datos, tipo y precio entre lista y detalle. |
| P9 | [Catálogo CA-18](../../../../tests/catalogo-graphql.test.ts#L261). ID válido ausente, `producto: null` sin errores según el SDL. |
| D1 | [Migración CA-4](../../../../tests/migracion-tests-funcionales-tp4.preparacion.ts#L234). Mesa 3, `PENDIENTE`, dos líneas, total 13980 y nombre visible para MOZO. |
| D2 | [Migración CA-5](../../../../tests/migracion-tests-funcionales-tp4.preparacion.ts#L258). Mesa 1, tres filtrados a 6700 y total 20100. |
| D3 | [Acceso CA-3](../../../../tests/gestion-pedidos-acceso.test.ts#L112), [filtros CA-5](../../../../tests/gestion-pedidos-filtros.test.ts#L99) y [barra CA-6](../../../../tests/cola-barra-listado.test.ts#L233). Las dos primeras pruebas verifican la raíz sin filtros con varios pedidos y acceso del personal en datos controlados. La tercera ejecuta `ConsultarBarra` real con sus dos estados activos. La cobertura combinada usa datos propios de cada prueba. |
| D4 | [Migración CA-6](../../../../tests/migracion-tests-funcionales-tp4.preparacion.ts#L272). Consulta por el mismo ID, una línea y 11140. BARISTA ve a Caro. Anónimo y CLIENTE reciben `null` en cliente. |
| D5 | [Transiciones CA-20](../../../../tests/gestion-pedidos-transiciones.test.ts#L155). `PENDIENTE` a `EN_PREPARACION` con BARISTA y ADMIN, con respuesta y persistencia. |
| R1 | [Reportes CA-3 y CA-9](../../../../tests/reportes-graphql.test.ts#L163). ADMIN comprueba importe y cantidad exactos, incluidos los ceros del período vacío. |
| R2 | [Migración CA-7](../../../../tests/migracion-tests-funcionales-tp4.preparacion.ts#L302). Incrementos exactos de 10040 y un pedido, valores finitos y retorno a la línea de base. |
| R3 | [Reportes CA-4](../../../../tests/reportes-graphql.test.ts#L174). ADMIN comprueba agrupación por tipo y cantidades exactas en la lista GraphQL. |
| R4 | [Reportes CA-5, CA-6 y CA-9](../../../../tests/reportes-graphql.test.ts#L201). Producto, unidades, desempate y `null` sin ventas. |
| R5 | [Administración CA-14 y CA-17](../../../../tests/administracion.test.ts#L283). Unidades y facturado por producto y filtro explícito Brasil frente a otros orígenes. |
| R6 | [HTTP de reportes](../../../../tests/reportes.test.ts#L98). `GET /` conserva `200` y comprueba texto «Origen». |
| R7 | [HTTP de reportes](../../../../tests/reportes.test.ts#L104). `GET /admin.html` conserva `200`. |
| R8 | [HTTP de reportes](../../../../tests/reportes.test.ts#L109). `GET /api/salud` conserva `200` y `ok === true`. |

El cotejo de permisos y privacidad vincula A1–A6, D1, D3–D5 y R1–R5 con sus roles y respuestas. La validación de entrada y las diferencias de estado HTTP y errores se conservan en la matriz original, incluidos `UNAUTHENTICATED` y los valores `null` previstos por el SDL. Para los siete complementos, la preparación y el transporte admiten exclusivamente `POST /graphql`; la prueba aislada CA-AM-5 rechaza una ruta REST. La compatibilidad histórica de login, productos, cookies y CSRF conserva los consumidores inventariados más abajo. El retiro del GET CSRF se integró por PR #280. Las tareas 1.3 y 4.3 tienen la constancia de conformidad de C con el inventario y los contratos vigentes. [Transporte reservado](../../../../tests/vitest/migracion-funcional-recorrido.vitest.test.ts#L24) · [Constancia de coordinación con C](tasks.md#constancia-de-coordinación-con-c).

### Compatibilidad posterior fuera de los 28

Preservar mientras corresponda REST. Los números son locales a cada capacidad.

- pedidos CA-19 acepta 100 unidades y comprueba total, CA-20 exige mesa y cliente y ausencia de escrituras incompletas. consulta-pedido-http CA-18 conserva GET detalle, 400 y 404. gestion-pedidos-limites CA-27 conserva GET sin límite implícito y PATCH. limpieza-pedidos-test CA-1 a CA-3 vigila ambas suites y un pedido previo coincidente.
- reportes-graphql CA-12 compara cuatro reportes con REST salvo desempate. seguridad-reportes-rest CA-1 a CA-3 cubre las cinco rutas con 401, 403 y 200. Los cambios de sesión en reportes son adaptación de los mismos cinco casos.
- sesion CA-21 usa login REST para CLIENTE. seguridad-sesion-graphql CA-3 variante REST y CA-17 a CA-19 comprueban regeneración e interoperabilidad. Mantener seguridad-sesion-limite CA-7 y CA-8, seguridad-sesion-cookies CA-1 a CA-9, seguridad-login-tiempo CA-3 y seguridad-graphql CA-24.
- Mantener administracion-productos CA-21 y CA-22, seguridad-administracion-productos CA-23 y CA-24, seguridad-csrf-admin-productos CA-1 a CA-15, seguridad-administracion-graphql CA-26 a CA-28, seguridad-administracion-usuarios CA-22 y CA-23, resenas CA-25 y seguridad-resenas-rest CA-1 a CA-5. Ninguna eliminación forma parte de E.

### Incidencia preexistente abierta de limpieza REST

Referencias relativas a openspec/changes/limpieza-pedidos-test/ en 63fd2da. La obligación por ID alcanza también a CA-19 y CA-20. La distinción relevante es entre lo que se planeó editar y la regla que debe cumplir la suite completa.

- proposal.md:5,9-13,15-18 y design.md:8-10,30-38 reconocen los dos t.after existentes. La instrumentación prevista en ese cambio alcanzaba solo a los cuatro pedidos de Pedidos y al de Reportes que quedaban sin retirar. Esas líneas explican que no se previera reescribir los dos hooks.
- design.md:19-26,51-60 establece la identificación por ID. specs/limpieza-pedidos-test/spec.md:9-16 aplica CA-1 al archivo completo. El requisito de líneas 24-25 obliga a borrar solo por ID devuelto por el POST y prohíbe elegir por cliente o mesa. No excluye hooks previos. CA-3 (27-31) ejemplifica Ana y Test. Conservar esos dos ejemplos no demuestra que todos los borrados usen ID.
- tests/pedidos.test.ts:102-119 registra en CA-19 un borrado por cliente (105-107) pese a esperar una creación 201. CA-20 (121-151) registra en cada subcaso un borrado por cliente o mesa (138-142), aun cuando espera 400 y conteos intactos (144-148), sin ID acreditado. Las marcas aleatorias reducen la probabilidad de coincidencia. Ni la aleatoriedad ni parametrizar el SQL acredita propiedad. Se confirma el incumplimiento del selector por inspección, sin afirmar que se hayan perdido datos.

La resolución requiere un cambio independiente revisado e integrado que preserve las aserciones REST, demuestre propiedad por ID y descarte borrados ante rechazos sin ID. Antes de ejecutar las pruebas afectadas, verificar allí la corrección de ambos hooks. Hasta entonces quedan bloqueados el archivo completo, su ejecución indirecta desde tests/limpieza-pedidos-test.test.ts:155-158,167-198 (CA-1 y CA-3), test:node, npm test, test:node:todo, test:todo y cualquier selección que los invoque. No filtrar casos para simular un agregado verde. La reserva de una base descartable no levanta el bloqueo. El presente cambio no corrige ni exceptúa esos casos.

### Preparación y coordinación con C

tests/helpers.ts usa GET /api/productos en productoPorNombre. Afecta crear-pedido CA-18, CA-21 y CA-22 además de productos, pedidos, reportes, limpieza-pedidos-test y seguridad. login usa POST /api/auth/login y crearUsuarioDePrueba puede actualizar usuarios y comprueba el alta con ese login. Esto alcanza sesion, seguridad-sesion-graphql y crear-pedido CA-3 entre otros. La equivalencia funcional existente no certifica independencia de la preparación. prepararBase llama a inicializarBase y los hooks deben auditarse aun con filtros por nombre.

E propone consultas locales de productos y login por GraphQL, variables tipadas, agente por caso y cookies propias. Comprobar tráfico de preparación y ejecución sin /api/ en los siete nuevos casos. Antes del retiro REST, acordar por separado la sustitución local de consumidores históricos con sus responsables y repetir la auditoría. Sin edición global de helpers.ts.

C conserva adaptacion-tests-tp4-csrf-graphql CA-66 a CA-70 (lector, verbos y flujos anónimos), CA-71 (logout REST BARISTA), CA-72 (alta REST), CA-73 a CA-76 (imágenes y host) y sesion-cookies CA-1 a CA-3. Fabricio confirmó los contratos de sesión y CSRF, la compatibilidad de los hooks, las selecciones reservadas y las condiciones de las ventanas exclusivas. Se conserva A6 con MOZO. Mantener origen, sesión y X-CSRF-Token donde corresponda en REST y csrfPrevention de Apollo en GraphQL sin token REST. Cualquier retiro adicional de REST requiere respetar los contratos vigentes y los acuerdos correspondientes. [Constancia de coordinación con C](tasks.md#constancia-de-coordinación-con-c).

### Verificación futura de runners y usuarios exclusivos

1. Revisar package.json:11-18, tests/vitest/fixtures/approved-node-selections.json y scripts/test-aggregate.ts:16-21,42-46 contra la revisión integrada. Trazar padre, hijos y hooks por comando. Acordar con el equipo la selección del nuevo archivo en Node, su referencia aprobada y la compatibilidad de la selección global antes de incorporarlo. Verificar que Vitest no lo descubre y que cada selección prevista ejecuta una vez cada CA nuevo.
2. En la fase autorizada posterior, antes de importar la aplicación o abrir conexiones, constatar en cada proceso el modo efectivo y la configuración permitida, con evidencia sin secretos. Con modo ausente, development, production o configuración incompleta debe bloquearse el uso del auxiliar antes de escribir. Revisar src/testing/arranque.ts:19-39 y tests/usuario-exclusivo.ts:13-28,43 en adelante. No cargar la suite hasta acreditar que su entorno heredado satisface esas condiciones. No cambiar process.env desde el test.
3. En el proceso Node habilitado para test, verificar alta, login GraphQL, cierre y baja del usuario exclusivo, también ante fallo del caso, con las guardas originales y las comprobaciones de propiedad y residuos. Comparar el estado lógico con el previo. Las delegaciones en development de tests/entorno-seguridad.ts:108-111,155-168 se conservan solo para sus escenarios autorizados, sin reutilizarlas para esta integración. Si el runner no es compatible, bloquear la incorporación hasta una decisión de infraestructura aprobada.

### Evidencia del primer resultado

Antes de TDD el equipo debe aprobar expresamente cómo registrar un verde inicial y su secuencia de commits bajo AGENTS.md. Se propone adjuntar por CA la revisión, selección, entorno saneado, salida y aserciones observadas, identificarlo como regresión sobre comportamiento existente y evitar un commit de implementación ficticio. El antecedente de limpieza-pedidos-test/design.md:85-88 se limita a su propio CA-3. No concede autorización aquí. Sin acuerdo se detiene el avance. Ante un rojo real se conserva la evidencia y se deriva cualquier corrección de aplicación fuera del alcance de esta propuesta.

## Risks / Trade-offs

- Respetar mesa opcional 1 a 20, cliente opcional, 1 a 20 líneas y 1 a 20 unidades por línea. Listas 50 por defecto, máximo 100, pedidos DESC por ID tras filtrar, profundidad 6, costo 1000 y hasta cinco alias. Preservar BAD_USER_INPUT, NOT_FOUND, UNAUTHENTICATED, FORBIDDEN y TOO_MANY_REQUESTS según contrato, mensajes fijos sin SQL ni trazas. Mantener controles en campos anidados y dec. 46 y 53 en reportes.
- scripts/test-aggregate.ts hereda el entorno para Node y solo impone test sin DB_* a Vitest. test:node y test:seguridad enumeran archivos, test:node:todo usa patrón. Aprobar antes la selección explícita y el entorno real de cada proceso. No habilitar por defecto un caso incompatible ni saltearlo. Si se requiere otro runner o modificar infraestructura, detener esa integración y acordar su spec.
- Reutilizar tests/usuario-exclusivo.ts solo en NODE_ENV=test con validarEntornoTesting, pool y cliente coincidentes y verificarPrivilegiosTesting en alta y baja. Genera identidad y clave aleatorias y exige propiedad por id, nombre y hash. Retirar dependencias y sesiones propias antes de salir del callback. No relajar guardas, forzar variables ni usar cuentas compartidas. El auxiliar no garantiza el destino del resto de las conexiones.
- Antes de cargar app, inicializar o escribir, acreditar entorno privado local o Docker de base-testing (dec. 56, CA-1 a CA-5 y CA-12 a CA-20), host permitido, puerto, origen_test y origen_test_app dedicados, configuración completa, aislamiento de red, volumen y rol sin acceso a desarrollo o producción. Comprobar current_database(), current_user y permisos efectivos en la conexión escritora, también en preparación y limpieza. Si falta garantía, abortar. No registrar secretos.
- Reservar ejecución exclusiva sin E2E, C ni otros escritores. Verificar catálogo y conservar instantánea lógica previa de filas y sesiones afectadas. En finally borrar solo ítems y cabeceras propios por ID retornado comprobado como nuevo, SQL parametrizado y transacción. Nunca por cliente, mesa, prefijo o marca. Verificar igualdad con el estado previo incluso con homónimos y tras fallo. No restaurar secuencias. Si falta ID o la propiedad es dudosa, detener, informar residuo y aislar la base sin borrar a ciegas. Conservar errores del caso y limpieza.
- Excluir resetear, sembrar, TRUNCATE, limpiezas masivas y reinicios de secuencia. test:db y su restauración destructiva pertenecen a integración separada. Vitest conserva su guardia sin PostgreSQL. Auditar suites heredadas con hooks amplios en recursos descartables independientes antes de cualquier ejecución.
- Los siete casos pueden iniciar verdes porque ya hay operaciones y precios implementados. Registrar la primera ejecución auténtica. Pedir decisión explícita del equipo sobre evidencia y secuencia de commits ante verde inicial. No simular fallos ni cambiar producción. Un error de infraestructura no demuestra rojo funcional. Si aparece una contradicción, detener y elevar al equipo.
