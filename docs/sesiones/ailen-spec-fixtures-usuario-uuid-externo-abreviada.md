# Codex conversation

## User

Actuá exclusivamente en fase SDD del cambio propuesto reserva-exclusiva-testing.

Soy Ailén Villalba, integrante E, responsable de testing, infraestructura y documentación del proyecto Cafetería Origen.

Rama actual:
spec/reserva-exclusiva-testing

CONTEXTO

La decisión 56 establece una base de testing dedicada, un usuario exclusivo de aplicación, verificación de entorno y privilegios, y separación respecto de desarrollo y producción.

Ya existen:

- Base-testing implementado e integrado.
- Validadores de entorno e identidad efectiva en src/testing/arranque.ts y src/testing/aislamiento.ts.
- Infraestructura Playwright con reserva explícita deshabilitada por defecto, coordinación de procesos y bloqueo PostgreSQL.
- Auxiliar conUsuarioExclusivo implementado e integrado mediante PR #169.
- Especificación de migración funcional integrada mediante PR #172.
- Especificación correccion-limpieza-pedidos-test integrada mediante PR #174.
- Commit RED c035873 en feat/correccion-limpieza-pedidos-test-impl, con 88 pruebas aisladas fallidas.

BLOQUEO CONFIRMADO

La implementación GREEN de correccion-limpieza-pedidos-test está bloqueada por CA-10.

La revisión encontró que los mecanismos vigentes permiten comprobar destino, identidad y privilegios, pero no existe una interfaz aprobada y reutilizable que permita acreditar una reserva exclusiva antes de cargar la aplicación y mantener las garantías requeridas hasta finalizar la ejecución.

El bloqueo de Playwright coordina participantes que respetan ese mecanismo. No acredita por sí solo la ausencia de otros escritores.

No se debe presentar un bloqueo consultivo, una variable booleana o una instantánea de conexiones como garantía absoluta de exclusividad.

El integrante C identificó una dependencia equivalente en verificacion-autorizacion-campos, correspondiente a la falla 30.

C está de acuerdo con precisar mediante SDD la separación de responsabilidades:

- El runner o procedimiento de ejecución establece y mantiene la reserva.
- La infraestructura de testing permite comprobar las garantías correspondientes.
- Los tests verifican sus precondiciones y limpian exclusivamente sus propios recursos.
- Cada test no debe implementar mecanismos independientes de reserva.

C mantiene pendientes sus implementaciones de seguridad hasta contar con las garantías necesarias.

La ampliación de conUsuarioExclusivo para recibir opcionalmente un UUID externo es una necesidad adicional de C, pero queda fuera de este cambio. Se tratará mediante una especificación independiente.

FASE 1: LECTURA Y AUDITORÍA

Leer antes de redactar:

- AGENTS.md y las instrucciones locales aplicables.
- decisiones.md, especialmente decisión 56.
- openspec/config.yaml.
- openspec/changes/base-testing/.
- openspec/changes/playwright-e2e/.
- openspec/changes/infra-testing/.
- openspec/changes/correccion-limpieza-pedidos-test/.
- openspec/changes/migracion-tests-funcionales-tp4/.
- openspec/changes/verificacion-autorizacion-campos/.
- openspec/changes/adaptacion-tests-tp4-csrf-graphql/.
- docs/base-testing.md.
- docs/playwright-e2e.md.
- docs/testing-fixtures-exclusivas.md.
- src/testing/arranque.ts.
- src/testing/aislamiento.ts.
- src/testing/servidor.ts.
- scripts/e2e/reserva.ts.
- scripts/e2e/bloqueo.ts.
- scripts/e2e/comando.ts y su recorrido de procesos.
- tests/helpers.ts.
- tests/usuario-exclusivo.ts.
- tests/pedidos.test.ts.
- Las suites de seguridad que dependen del aislamiento.
- scripts/test-db.ts.
- scripts/test-aggregate.ts.
- package.json.
- docker-compose.test.yml.
- docker/testing/preparar.sql.
- Selecciones de ejecución aprobadas y guardas de Vitest.

Si algún cambio fue archivado, localizar su contrato integrado y consultar las especificaciones vigentes.

Identificar cuáles garantías están implementadas, cuáles son procedimientos operativos y cuáles faltan.

Revisar especialmente el comportamiento de los imports estáticos que pueden cargar la aplicación antes de ejecutar hooks.

No leer ni mostrar archivos .env ni secretos reales.

FASE 2: DISEÑO DE LA RESERVA EXCLUSIVA

Proponer la solución mínima reutilizable compatible con los contratos existentes y con las necesidades de E y C.

Definir explícitamente:

1. Entorno dedicado y condiciones operativas previas necesarias para asegurar que no existan escritores externos no autorizados.

2. Responsabilidad y ciclo de vida del runner que establece la reserva.

3. Mecanismo para acreditar la reserva ante los procesos autorizados antes de cargar la aplicación, preparar la base o realizar escrituras.

4. Identificación de los participantes legítimos de una misma ejecución, incluidos pools, procesos hijos y servidor propio cuando corresponda.

5. Mantenimiento de la reserva durante toda la ejecución, incluyendo preparación, peticiones, verificación de persistencia, limpieza y cierre.

6. Comprobación de destino, identidad efectiva y privilegios de las conexiones que realizan escrituras.

7. Rechazo de ejecuciones simultáneas independientes.

8. Detección de pérdida de garantías y comportamiento de cierre seguro:
   - Bloquear nuevas escrituras afectadas.
   - No ejecutar limpiezas destructivas ante propiedad dudosa.
   - Conservar errores originales.
   - Informar residuos e incertidumbres.
   - No liberar automáticamente una reserva si todavía existen procesos o conexiones pendientes sin acreditar.

9. Liberación de la reserva solamente después de comprobar el cierre correspondiente.

10. Compatibilidad con PostgreSQL local dedicado y Docker de testing.

11. Integración futura con los consumidores de infraestructura:
    - Corrección de limpieza CA-19 y CA-20.
    - Falla 30.
    - Adaptación de pruebas TP4 a CSRF GraphQL.
    - Auxiliares exclusivos de fixtures.

No asumir que todos los consumidores ya ejecutan con NODE_ENV=test. Auditar los runners actuales, sus variables heredadas y las consecuencias de cualquier cambio de entorno.

No modificar globalmente los runners ni cambiar NODE_ENV por conveniencia sin una especificación y aprobación explícita.

Evaluar la reutilización de los mecanismos existentes de Playwright antes de plantear infraestructura nueva.

El diseño debe diferenciar claramente:

- Exclusividad atribuible a la topología y configuración del entorno.
- Coordinación entre participantes autorizados.
- Acreditación de identidad y permisos.
- Detección de interferencias observables.

Explicar qué garantiza cada mecanismo y sus límites reales.

Si no es posible acreditar una propiedad con la infraestructura disponible, documentar el bloqueo y las alternativas que requieren decisión grupal. No fabricar garantías.

FASE 3: ESPECIFICACIÓN OPENSPEC

Crear el cambio reserva-exclusiva-testing con:

- proposal.md.
- design.md.
- tasks.md.
- Delta de especificación en specs/.

Determinar si corresponde ampliar una capability existente de base-testing o introducir una nueva capability reutilizable. Justificar la elección y evitar requisitos duplicados.

Definir criterios GIVEN / WHEN / THEN para cubrir como mínimo:

- Ausencia de reserva autorizada antes del arranque.
- Reserva válida y reconocimiento por participantes autorizados.
- Rechazo de otro recorrido independiente.
- Destino, identidad o privilegios incompatibles.
- Arranque y preparación protegidos antes de cualquier efecto secundario.
- Pérdida de reserva o garantías antes de una escritura o limpieza.
- Procesos hijos, cierres incompletos y liberación segura.
- Ausencia de acceso a PostgreSQL en las pruebas aisladas de Vitest.
- Acreditación diferenciada en entorno local y Docker.

Precisar cómo podrán distinguirse estos escenarios mediante dobles reales en TDD. No definir criterios cuyo estado no pueda ser observado por el código evaluado.

Documentar la relación con CA-10 de correccion-limpieza-pedidos-test y con verificacion-autorizacion-campos.

Si hace falta modificar sus contratos, proponer la coordinación o el cambio OpenSpec correspondiente. No alterar silenciosamente especificaciones aprobadas.

Definir el alcance concreto de archivos, módulos, runners e interfaces que necesitarían modificarse en la futura implementación.

Mantener todas las tareas de implementación y ejecución pendientes.

FASE 4: LÍMITES Y RESTRICCIONES

Durante esta sesión:

- No modificar código de producción.
- No modificar tests existentes ni nuevos.
- No modificar conUsuarioExclusivo.
- No implementar UUID externo.
- No implementar escenarios de la falla 30.
- No implementar la adaptación CSRF GraphQL.
- No corregir CA-19 y CA-20.
- No modificar schema.graphql.
- No modificar decisiones.md sin autorización independiente.
- No alterar las selecciones de runners.
- No ejecutar npm test ni otras suites.
- No iniciar Docker.
- No acceder a PostgreSQL.
- No ejecutar reset ni seed.
- No adquirir reservas o bloqueos reales.
- No realizar commits ni push.
- No modificar USO-DE-IA.md.
- No modificar el README ni recuperar el stash guardado.
- No avanzar a TDD.

Conservar todos los archivos locales no versionados.

Si aparece una contradicción que no puede resolverse dentro del alcance aprobado, detenerse e informar las opciones y la decisión grupal necesaria.

FASE 5: VALIDACIÓN Y ENTREGA

Validar únicamente la documentación:

openspec validate reserva-exclusiva-testing --strict

Al terminar, informar:

1. Diagnóstico de las garantías existentes y faltantes.
2. Alternativas de diseño evaluadas.
3. Solución propuesta y justificación.
4. Garantías reales y limitaciones de la solución.
5. Responsabilidades de runner, infraestructura y tests.
6. Archivos y consumidores afectados.
7. Criterios de aceptación.
8. Estrategia de TDD aislado.
9. Dependencias de CA-10 y falla 30 que quedarían resueltas.
10. Decisiones y aprobaciones pendientes.
11. Resultado de la validación estricta.
12. Confirmación de que no se modificó código ni se ejecutaron pruebas, PostgreSQL o Docker.

Detenerse al finalizar SDD y esperar revisión humana.

## Assistant

Voy a usar la habilidad `openspec-propose` para auditar los contratos vigentes y redactar la propuesta. La única ejecución de validación será la indicada para OpenSpec.

## Assistant

La auditoría confirmó que Playwright combina un bloqueo de PostgreSQL con una marca local y supervisión de procesos. También encontré dos límites relevantes para la propuesta: `helpers.ts` carga la app antes de los hooks, y el agregador conserva el `NODE_ENV` heredado para Node. La reserva tendrá que verificarse antes de cargar los archivos de prueba, con un alcance explícito por runner.

## Assistant

Completé la fase SDD de `reserva-exclusiva-testing` en la rama `spec/reserva-exclusiva-testing`. `openspec validate reserva-exclusiva-testing --strict` terminó con **salida 0**. Las tareas de implementación y ejecución quedan pendientes de revisión humana.

[Propuesta](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/reserva-exclusiva-testing/proposal.md>) · [Diseño](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/reserva-exclusiva-testing/design.md>) · [Delta OpenSpec](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/reserva-exclusiva-testing/specs/reserva-exclusiva-testing/spec.md>) · [Tareas](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/reserva-exclusiva-testing/tasks.md>)

**Diagnóstico y propuesta.** `base-testing` verifica destino, identidad y privilegios. Playwright coordina sus recorridos mediante un bloqueo de sesión, una marca por copia de trabajo y supervisión de procesos. Falta una acreditación que llegue al proceso que importa la aplicación y siga vigente hasta el cierre. La auditoría confirmó que `helpers.ts` carga la app antes de los hooks y que el agregador conserva el `NODE_ENV` heredado para Node.

El diseño propone una capacidad reutilizable con un supervisor por destino, una marca persistente común a las ejecuciones autorizadas y acreditación por canal privado antes de importar la app. Reutiliza el bloqueo de Playwright para coordinar recorridos. La exclusión de escritores externos depende de una topología privada y controles operativos verificables. Una bandera, un token estático o una instantánea de conexiones aportan evidencia insuficiente. También se evaluó una instancia descartable por ejecución como alternativa si el equipo no puede restringir el acceso a una instancia reutilizable.

**Responsabilidades y cierre.** El runner establece la reserva, supervisa los procesos y confirma su cierre. La infraestructura comprueba la vigencia y valida el cliente que realizará la escritura. Los tests verifican sus precondiciones y limpian solo recursos cuya propiedad pueden acreditar. Ante pérdida de garantías se bloquean los nuevos envíos afectados, se conserva el error original y se informa cualquier residuo o resultado incierto. La marca persiste si el cierre queda sin confirmar.

**Criterios y TDD.** El delta incluye 14 criterios GIVEN / WHEN / THEN que cubren perfiles local y Docker, arranque e imports, pertenencia, concurrencia, conexiones, pérdida de garantías, cierre y aislamiento de Vitest. El plan prueba el orquestador con dobles de inventario, IPC, clientes, procesos y reloj. Las secuencias de eventos hacen observable qué ocurrió antes de cada efecto, y los centinelas de `Pool`, `Client` y red detectan fugas hacia adaptadores reales.

**Adopción y aprobaciones.** El alcance futuro incluye el bootstrap, `src/testing/`, el punto de acceso en `src/db.ts` y los adaptadores de procesos y runners. La reserva cubriría la precondición de CA-10 para los casos REST CA-19/20 y de la falla 30. Las correcciones de esas suites y las adopciones de CSRF, migración funcional y fixtures siguen en sus respectivos cambios. Queda por aprobar la frontera de acceso local y Docker, la recuperación de marcas y la primera selección de ejecución con sus modos efectivos.

Solo agregué los cuatro artefactos OpenSpec y conservé los archivos locales preexistentes. No modifiqué código, tests ni selecciones. No ejecuté suites, Docker ni PostgreSQL, no adquirí reservas y no hice commits ni push.

## User

Trabajaremos exclusivamente en SDD para el cambio OpenSpec
fixtures-usuario-uuid-externo, en la rama
spec/fixtures-usuario-uuid-externo.

Soy Ailén, integrante E, responsable de testing, infraestructura
y documentación.

Contexto:

El integrante C detectó una incompatibilidad contractual entre
el auxiliar conUsuarioExclusivo y la especificación aprobada
verificacion-autorizacion-campos, correspondiente a la falla 30.

El diseño establece expresamente:
«Por caso y rol generar un UUID para nombre de cliente, producto
y usuario».

Actualmente, conUsuarioExclusivo(rol, caso) genera internamente
una marca hexadecimal aleatoria para el username y no admite
una marca UUID externa.

El integrante C confirmó que necesita proporcionar el UUID
de su escenario, manteniendo las garantías actuales del auxiliar.
También aprobó que esta ampliación constituya un cambio
OpenSpec independiente.

Antes de redactar:

1. Leer AGENTS.md, decisiones.md y los contratos OpenSpec
   pertinentes.
2. Revisar tests/usuario-exclusivo.ts, sus pruebas Vitest,
   su documentación y sus consumidores.
3. Revisar el esquema SQL y las restricciones reales del username.
4. Leer el diseño aprobado de verificacion-autorizacion-campos.
5. Revisar reserva-exclusiva-testing, recientemente integrado,
   para evitar duplicar responsabilidades.

Objetivo:

Especificar una ampliación retrocompatible de
conUsuarioExclusivo que admita opcionalmente un UUID externo
y lo incorpore al username antes de realizar el alta.

Evaluar como interfaz candidata:

conUsuarioExclusivo(rol, caso, { uuid })

No imponer esta firma si existe una alternativa más adecuada
y compatible con los contratos vigentes.

Garantías obligatorias:

- Mantener el comportamiento actual cuando no se proporciona
  un UUID.
- Validar el UUID externo y la longitud del username antes
  de cualquier escritura.
- Justificar el formato de UUID admitido de acuerdo con
  el consumidor y las restricciones existentes.
- No truncar silenciosamente ni modificar la identidad
  de manera ambigua.
- Conservar la comprobación de colisiones.
- No sobrescribir ni eliminar usuarios preexistentes.
- No considerar el conocimiento del UUID como prueba suficiente
  de propiedad del usuario.
- Conservar las garantías existentes de identidad, hash,
  recuperación del alta, limpieza y tratamiento de errores.
- Preservar los controles de entorno y privilegios.
- Mantener la compatibilidad con los consumidores existentes.
- Prever la integración futura con reserva-exclusiva-testing,
  sin implementar ni duplicar su mecanismo.

Proponer criterios de aceptación GIVEN / WHEN / THEN para
el comportamiento sin UUID, UUID válido, entradas inválidas,
colisiones, propiedad, recuperación, limpieza y conservación
de errores.

Mantener la numeración y capability existentes cuando
corresponda, previa revisión de los contratos integrados.

Preparar una estrategia TDD aislada con Vitest y dobles,
sin acceso a PostgreSQL real.

Alcance excluido:

- Implementar escenarios de seguridad de la falla 30.
- Modificar productos, pedidos o sesiones de los casos de C.
- Adaptar suites de seguridad a GraphQL.
- Implementar la reserva exclusiva.
- Corregir CA-19 o CA-20.
- Modificar código de producción, helpers o tests existentes.
- Cambiar runners o selecciones aprobadas.
- Ejecutar npm test, Docker o PostgreSQL.
- Leer archivos .env o exponer secretos.

Generar exclusivamente los artefactos OpenSpec:

- proposal.md
- design.md
- tasks.md
- Delta de especificación correspondiente.

Mantener todas las tareas pendientes.

Ejecutar únicamente la validación estricta de OpenSpec
del nuevo cambio y las comprobaciones estáticas documentales
necesarias.

Si aparece una incompatibilidad contractual adicional,
detenerse e informarla.

No realizar commits, push ni avanzar a TDD.

Al finalizar, entregar un resumen del diagnóstico,
interfaz propuesta, criterios de aceptación, dependencias,
resultado de validación y archivos generados.
Detenerse para revisión humana.

## Assistant

Voy a aplicar `openspec-propose` para revisar el contrato del auxiliar, la columna `username` y la dependencia con falla 30 antes de redactar el delta. Me limitaré a los artefactos SDD y su validación documental.

## Assistant

El esquema declara `usuarios.username` como `TEXT NOT NULL UNIQUE`, y los caminos de autenticación revisados admiten `fx_` más un UUID completo. Voy a extender `testing-infrastructure` desde CA-14. Los CA-71 y CA-72 que cita la suite existente corresponden a regresiones de sesión y pedidos.

## Assistant

Completé el SDD de `fixtures-usuario-uuid-externo` en la rama `spec/fixtures-usuario-uuid-externo`. La validación estricta de OpenSpec terminó con **salida 0**. Todas las tareas quedan pendientes de revisión humana.

**Interfaz propuesta:** `conUsuarioExclusivo(rol, caso, { uuid })`. La llamada de dos argumentos conserva la generación aleatoria actual. Con la opción, el auxiliar usa `fx_` seguido del UUID v4 canónico completo en minúsculas. El username resultante tiene 39 caracteres y es compatible con `usuarios.username`, declarado `TEXT NOT NULL UNIQUE`. La validación ocurre antes de adquirir una conexión.

El delta amplía `testing-infrastructure` con **CA-14 a CA-22**. Cubre retrocompatibilidad, entradas inválidas, colisiones antes y durante el alta, recuperación ante respuesta perdida, guardas de conexión, limpieza y conservación de errores. El UUID correlaciona los recursos del escenario de falla 30. La limpieza sigue exigiendo evidencia de propiedad mediante username, hash e id cuando está disponible.

El plan TDD usa Vitest con un pool simulado y hashes distintos por invocación para comprobar los predicados de propiedad y borrado. La adopción en falla 30 queda a cargo de su propio cambio, y la acreditación de la ejecución corresponde a `reserva-exclusiva-testing`. No encontré incompatibilidades contractuales adicionales.

[Propuesta](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/fixtures-usuario-uuid-externo/proposal.md>) · [Diseño](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/fixtures-usuario-uuid-externo/design.md>) · [Delta](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/fixtures-usuario-uuid-externo/specs/testing-infrastructure/spec.md>) · [Tareas](<D:/Programas/Programas/Programacion VI/trabajo-practico-4/openspec/changes/fixtures-usuario-uuid-externo/tasks.md>)

Solo agregué esos cuatro artefactos. No ejecuté suites, Docker ni PostgreSQL, y no hice commits ni push.
