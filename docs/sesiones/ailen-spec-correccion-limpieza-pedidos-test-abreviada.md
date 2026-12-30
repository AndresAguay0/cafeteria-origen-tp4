# Codex conversation

## User

Actuá exclusivamente en fase SDD (Specification-Driven Development).

Soy Ailén Villalba, integrante E, responsable de testing, infraestructura y documentación del proyecto Cafetería Origen.

Estamos trabajando en la rama spec/correccion-limpieza-pedidos-test, creada desde origin/dev después de la integración del PR #172.

CONTEXTO

La especificación migracion-tests-funcionales-tp4 identificó una incidencia preexistente en tests/pedidos.test.ts:

- CA-19 elimina pedidos mediante DELETE WHERE cliente.
- CA-20 elimina pedidos mediante DELETE WHERE cliente OR mesa.

Esto contradice el requisito de limpieza-pedidos-test que establece que solamente pueden eliminarse pedidos cuyos IDs fueron devueltos por POST /api/pedidos durante la suite y prohíbe seleccionar registros para eliminar por cliente o mesa.

El integrante A confirmó que está de acuerdo con que E resuelva esta incidencia mediante un cambio OpenSpec independiente. Ningún integrante está trabajando actualmente sobre esos casos.

La especificación de migración funcional ya está aprobada e integrada.

FASE 1: LECTURA Y DIAGNÓSTICO

Antes de generar documentación, revisar:

- AGENTS.md y las instrucciones locales aplicables.
- decisiones.md.
- openspec/config.yaml.
- openspec/changes/limpieza-pedidos-test/.
- openspec/changes/migracion-tests-funcionales-tp4/.
- Especificaciones vigentes de pedidos y base-testing.
- tests/pedidos.test.ts.
- tests/limpieza-pedidos-test.test.ts.
- tests/helpers.ts.
- Infraestructura de testing y guardas de PostgreSQL.
- package.json y selecciones de runners aprobadas.

Confirmar la contradicción, sus consecuencias potenciales y el alcance normativo vigente.

No ejecutar pruebas ni acceder a PostgreSQL durante esta fase.

FASE 2: DISEÑO DE LA CORRECCIÓN

Proponer una corrección mínima y específica para CA-19 y CA-20.

Para CA-19:

- Registrar el ID válido devuelto por la API antes de cualquier aserción funcional que pueda fallar.
- Acreditar la propiedad del pedido antes de eliminarlo.
- Utilizar exclusivamente SQL parametrizado por ID para la limpieza.
- Preservar los registros anteriores, incluso si coinciden cliente y mesa.
- Conservar todas las aserciones y datos funcionales originales.

Para CA-20:

- Conservar los dos subcasos: ausencia de mesa y ausencia de cliente.
- Mantener las comprobaciones de HTTP 400, mensaje exacto y ausencia de nuevas filas.
- No realizar borrados cuando la operación es rechazada correctamente.
- Si se produce una creación inesperada, permitir limpieza únicamente mediante un ID devuelto y de propiedad inequívocamente acreditada.
- Ante falta de ID válido o propiedad dudosa, fallar y reportar la incidencia sin realizar borrados por aproximación.
- No ocultar el fallo funcional mediante la limpieza posterior.

Para ambos casos:

- No utilizar DELETE por cliente, mesa, coincidencias de datos ni limpieza global.
- No introducir reset o seed como mecanismo de limpieza.
- Preservar los errores originales y los errores de limpieza.
- Mantener las guardas, el aislamiento y los privilegios de testing.
- Conservar las regresiones REST hasta que su retiro sea aprobado.
- No modificar auxiliares compartidos sin coordinación y aprobación independiente.

FASE 3: ESPECIFICACIÓN OPENSPEC

Preparar un cambio independiente denominado correccion-limpieza-pedidos-test con:

- proposal.md
- design.md
- tasks.md
- Delta de especificación en specs/.

Determinar la capability correcta según los contratos vigentes. No duplicar requisitos ni crear una capability innecesaria.

Definir criterios de aceptación GIVEN / WHEN / THEN que cubran:

- Limpieza exclusiva por ID de propiedad acreditada.
- Preservación de pedidos e ítems preexistentes, incluso ante coincidencias.
- Ausencia de borrados ante rechazos correctos.
- Comportamiento ante respuestas inesperadas, IDs inválidos o ausentes y errores de limpieza.
- Conservación de las aserciones funcionales de CA-19 y CA-20.

Asignar la numeración de los criterios respetando las especificaciones existentes.

Diseñar una futura estrategia TDD segura que permita acreditar el defecto mediante dobles o instrumentación controlada, sin ejecutar deliberadamente los DELETE inseguros existentes contra PostgreSQL real.

No fabricar rojos artificiales.

Incluir la aprobación e integración de esta especificación como condición previa a la implementación.

Todas las tareas de implementación y ejecución deben quedar pendientes.

RESTRICCIONES OBLIGATORIAS

- No modificar tests existentes.
- No modificar código de producción.
- No modificar schema.graphql.
- No modificar decisiones.md sin aprobación independiente.
- No ejecutar npm test ni otros runners.
- No ejecutar Docker.
- No acceder a PostgreSQL.
- No realizar escrituras ni eliminaciones en bases de datos.
- No eliminar rutas REST.
- No realizar commits ni push.
- No avanzar a TDD.

Si aparece otra contradicción normativa o dependencia no resuelta, detenerse e informar.

VALIDACIÓN FINAL

Validar exclusivamente la documentación mediante:

openspec validate correccion-limpieza-pedidos-test --strict

Al finalizar, informar:

1. Diagnóstico confirmado.
2. Archivos generados.
3. Criterios de aceptación propuestos.
4. Estrategia futura de pruebas seguras.
5. Dependencias y aprobaciones pendientes.
6. Resultado de la validación estricta.
7. Confirmación expresa de que no se modificaron tests ni código de producción y no se ejecutaron pruebas, Docker o PostgreSQL.

Detenerse al finalizar SDD y esperar revisión humana.

## Assistant

Voy a usar la guía `openspec-propose` para revisar los contratos y preparar el cambio SDD. Primero voy a comprobar qué alcance tiene la regla de limpieza y si hay alguna dependencia que obligue a detenerme.

## Assistant

Confirmé que CA-20 intenta borrar incluso después de un rechazo correcto. Los dos selectores pueden alcanzar pedidos previos y sus ítems por cascada. La lectura no demuestra que se hayan perdido datos. Voy a ampliar `limpieza-pedidos-test` desde CA-4 y conservar CA-19 y CA-20 en `crear-pedido`.

## Assistant

La propuesta ya está escrita. Voy a redactar el delta de `limpieza-pedidos-test` con un requisito adicional. El contrato anterior sigue en `openspec/changes/`, así que dejaré documentado el orden de sincronización para preservar CA-1 a CA-3.

## Assistant

El delta quedó escrito con CA-4 a CA-10. Para el futuro rojo, voy a documentar cómo observar las consultas que intentan emitir los casos originales con dobles en memoria, sin cargar la aplicación ni abrir conexiones.

## Assistant

El diseño ya distingue el registro del ID de la autorización para borrar. Voy a dejar todas las tareas pendientes y comprobar el estado de los archivos antes de la validación estricta.

## Assistant

## SDD finalizado — pendiente de revisión humana

El cambio `correccion-limpieza-pedidos-test` está preparado en la rama `spec/correccion-limpieza-pedidos-test`.

**Validación estricta aprobada. Los cuatro artefactos están completos y todas las tareas permanecen pendientes.**

### 1. Diagnóstico confirmado

Se verificó la contradicción en `tests/pedidos.test.ts`.

| Caso | Incidencia | Riesgo |
|---|---|---|
| CA-19 | Borrado por cliente | Eliminar pedidos preexistentes coincidentes. |
| CA-20 | Borrado por cliente o mesa, incluso ante HTTP 400 | Eliminar pedidos ajenos cuando la operación fue rechazada correctamente. |

Ambos mecanismos incumplen `limpieza-pedidos-test`. La parametrización SQL y las marcas aleatorias no acreditan propiedad. Además, `ON DELETE CASCADE` puede eliminar los ítems asociados.

No se constató pérdida efectiva de datos.

### 2. Archivos generados

Archivos de la especificación archivada.

- [proposal.md](../../openspec/changes/archive/2026-12-29-correccion-limpieza-pedidos-test/proposal.md)
- [design.md](../../openspec/changes/archive/2026-12-29-correccion-limpieza-pedidos-test/design.md)
- [tasks.md](../../openspec/changes/archive/2026-12-29-correccion-limpieza-pedidos-test/tasks.md)
- [specs/limpieza-pedidos-test/spec.md](../../openspec/changes/archive/2026-12-29-correccion-limpieza-pedidos-test/specs/limpieza-pedidos-test/spec.md)
- `.openspec.yaml`, generado automáticamente por OpenSpec.

Se reutilizó la capability `limpieza-pedidos-test`, cuyo contrato original permanece en `openspec/changes/`. Se documentó el orden de sincronización futura.

### 3. Criterios de aceptación propuestos

Se continuó la numeración existente de CA-1 a CA-3.

| Criterio | Cobertura |
|---|---|
| CA-4 | Alta de 100 unidades, limpieza por ID y preservación de coincidencias previas. |
| CA-5 | Limpieza segura ante fallo funcional de CA-19. |
| CA-6 | Ambos rechazos de CA-20 sin intentos de borrado. |
| CA-7 | Creación inesperada acreditada, conservando el fallo funcional. |
| CA-8 | ID ausente, inválido o de propiedad dudosa. |
| CA-9 | Errores de limpieza y conservación de errores originales. |
| CA-10 | Pérdida de garantías de aislamiento o privilegios. |

Todos están definidos en formato GIVEN / WHEN / THEN.

### 4. Estrategia futura de TDD seguro

Se propuso instrumentar los casos originales mediante dobles controlados en memoria bajo Vitest, conservando las guardas de PostgreSQL.

El rojo deberá demostrar los selectores inseguros reales o los intentos de borrado tras respuestas HTTP 400. Los errores de infraestructura, carga o instrumentación no constituirán evidencia válida del defecto.

No se fabricarán rojos artificiales.

### 5. Dependencias y aprobaciones pendientes

- Revisión, aprobación e integración de esta especificación antes de iniciar TDD.
- Revisión de la futura implementación por E y A.
- Coordinación independiente con C si fuera necesario modificar auxiliares compartidos.
- Integración de ambas correcciones antes de levantar el bloqueo de las ejecuciones afectadas.
- Verificación del aislamiento y los privilegios efectivos conforme a la decisión 56.

Se mantienen las regresiones REST y sus aserciones originales.

### 6. Validación estricta

Comando ejecutado:

```text
openspec validate correccion-limpieza-pedidos-test --strict
```

Resultado:

```text
Change 'correccion-limpieza-pedidos-test' is valid
```

**Código de salida 0.**

### 7. Cumplimiento de restricciones

| Restricción | Estado |
|---|---|
| Tests existentes intactos | ✅ |
| Código de producción intacto | ✅ |
| Schema y decisiones intactos | ✅ |
| Sin ejecución de pruebas | ✅ |
| Sin ejecución de Docker | ✅ |
| Sin acceso a PostgreSQL | ✅ |
| Sin escrituras ni eliminaciones en bases de datos | ✅ |
| Sin eliminación de rutas REST | ✅ |
| Sin commits ni push | ✅ |
| Sin avance a TDD | ✅ |

**Puntos para revisión humana:** validación de IDs, acreditación de propiedad, conservación de errores y garantías de aislamiento.

La fase SDD queda cerrada. Me detengo aquí a la espera de revisión humana.
