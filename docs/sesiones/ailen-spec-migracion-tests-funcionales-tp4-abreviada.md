# Codex conversation

## User

Actuá exclusivamente en fase SDD (especificación), para el integrante E del proyecto Cafetería Origen.

Objetivo: preparar el cambio OpenSpec `migracion-tests-funcionales-tp4`, destinado a completar y acreditar la migración de los tests funcionales originales del TP4 REST a GraphQL.

Antes de escribir archivos, leer AGENTS.md, decisiones.md, el esquema GraphQL, las especificaciones vigentes y archivadas pertinentes y las reglas de aislamiento de base-testing.

Comparar el commit REST original d13b5c0 con el estado actual de la rama basada en origin/dev.

La auditoría humana asistida por ChatGPT identificó 28 pruebas funcionales originales:

- auth.test.ts: 6.
- productos.test.ts: 9.
- pedidos.test.ts: 5.
- reportes.test.ts: 8, incluyendo tres pruebas HTTP del sitio y salud.

Preparar una matriz individual de trazabilidad para estos 28 casos, identificando el archivo y criterio de aceptación GraphQL equivalente, las aserciones conservadas, las diferencias autorizadas y la cobertura faltante.

Hallazgos preliminares que deben verificarse contra el código:

1. Autenticación: preservar el login real con rol ADMIN y el logout con rol MOZO. Los casos de credenciales incorrectas y usuario inexistente ya tienen equivalentes en seguridad-sesion-graphql.test.ts, CA-4 y CA-5.
2. Productos: preservar la comprobación de nombres concretos y los seis precios originales: 5020, 11140, 4040, 9200, 2500 y 4200, asociados a sus productos correspondientes.
3. Pedidos: evaluar la cobertura de los importes originales 13980, 20100 y 11140 y preservar las aserciones funcionales pertinentes. Respetar las decisiones de autorización, privacidad, cantidades, estados y límites.
4. Reportes: conservar una comprobación real de que crear un pedido incrementa la facturación y la cantidad de pedidos, sin aceptar NaN ni omitir aserciones.
5. El reporte por origen ya tiene cobertura en administracion.test.ts, CA-14 y CA-17. No duplicarlo si la equivalencia se confirma.
6. Las pruebas HTTP de la página principal, panel administrativo y salud deben conservarse según sus contratos.
7. Existen pruebas de compatibilidad REST agregadas después del TP4 original, incluyendo CA-19 y CA-20 de pedidos. Inventariarlas por separado y no eliminarlas mientras corresponda mantener REST.
8. Identificar dependencias REST en la preparación de pruebas GraphQL, particularmente en tests/helpers.ts y productoPorNombre.
9. No superponer cambios con adaptacion-tests-tp4-csrf-graphql, asignado al integrante C. Identificar explícitamente las dependencias y coordinaciones necesarias.
10. Evaluar la reutilización de conUsuarioExclusivo, sin alterar sus guardas ni asumir que los runners Node actuales funcionan bajo NODE_ENV=test.

Restricciones obligatorias:

- No implementar código ni modificar tests existentes.
- No cambiar el esquema GraphQL, rutas REST, resolvers, servicios ni dependencias.
- No editar globalmente helpers.ts.
- No ejecutar tests contra PostgreSQL.
- No iniciar Docker.
- No realizar commits ni push.
- No eliminar pruebas para conseguir resultados verdes.
- Distinguir los casos cuya cobertura ya existe de los que necesitan nuevas regresiones.
- No fabricar una fase roja si el comportamiento ya está implementado. Documentar los posibles casos verdes iniciales y someter su tratamiento a aprobación del equipo.
- Si existe una contradicción con decisiones.md o un cambio aprobado, detenerse e informar.

Generar únicamente los documentos de especificación OpenSpec correspondientes: proposal.md, design.md, tasks.md y los deltas de especificaciones necesarios, con criterios de aceptación numerados y verificables.

Incluir una estrategia de validación que preserve el aislamiento, los datos preexistentes, la limpieza individual, los runners aprobados y las regresiones de seguridad.

Al terminar, presentar el diagnóstico, los archivos generados, los criterios propuestos, las dependencias con el integrante C y las decisiones pendientes de aprobación humana.

Detenerse al finalizar la especificación. No avanzar a TDD hasta que el PR de la spec esté revisado, aprobado e integrado.

## Assistant

Voy a usar la habilidad `openspec-propose` para preparar la especificación. Primero voy a comparar el TP4 con la rama local y revisar las reglas de aislamiento. Todo el análisis será estático, sin iniciar Docker ni ejecutar pruebas.

## Assistant

Confirmé los 28 casos y que `HEAD` coincide con la referencia local `origin/dev` en `63fd2da`. En seguridad, CA-4 cubre el usuario inexistente y CA-5 la contraseña incorrecta. También encontré que el agregador solo fija `NODE_ENV=test` para Vitest. Voy a dejar explícita esa condición para la reutilización de `conUsuarioExclusivo`.

## Assistant

La propuesta distingue 17 equivalencias GraphQL, tres contratos HTTP y ocho casos con cobertura incompleta. Propongo siete regresiones porque una sola consulta al catálogo permite comprobar los cuatro nombres y los seis precios. El reporte por origen ya verifica el filtro Brasil y los importes por producto.

## Assistant

Ya están escritos la matriz y el delta con siete criterios. Dejé señalada una equivalencia para revisión del equipo. El listado de pedidos sin filtros se prueba con datos controlados y la barra usa pedidos reales con filtros. Voy a verificar el alcance de esa cobertura y validar los documentos con OpenSpec.

## Assistant

**Detuve la especificación por una contradicción con `limpieza-pedidos-test`**, siguiendo tu instrucción.

### Contradicción encontrada

La especificación integrada de `limpieza-pedidos-test` exige eliminar únicamente pedidos identificados por su ID y prohíbe seleccionar registros por cliente o mesa.

Sin embargo, en `tests/pedidos.test.ts` existen dos regresiones posteriores al TP4 que incumplen esa condición.

| Caso | Limpieza actual |
|---|---|
| CA-19 | Por cliente |
| CA-20 | Por cliente o mesa |

Ambas deben conservarse mientras corresponda mantener REST. No modifiqué ninguna.

### Diagnóstico de los 28 originales

| Archivo | Cubiertos en GraphQL | Pendientes | HTTP conservados |
|---|---:|---:|---:|
| auth.test.ts | 4 | 2 | 0 |
| productos.test.ts | 7 | 2 | 0 |
| pedidos.test.ts | 2 | 3 | 0 |
| reportes.test.ts | 4 | 1 | 3 |
| **Total** | **17** | **8** | **3** |

Propuse siete criterios para cubrir los ocho casos pendientes, agrupando nombres y precios del catálogo.

### Documentos generados

En `openspec/changes/migracion-tests-funcionales-tp4/`:

- `proposal.md`
- `design.md`, con la matriz individual de los 28 casos.
- `specs/migracion-tests-funcionales-tp4/spec.md`, con CA-1 a CA-7.

Quedaron pendientes `tasks.md` y la validación final de OpenSpec.

### Decisiones pendientes

- Resolver el incumplimiento de limpieza de CA-19 y CA-20.
- Aprobar el tratamiento de regresiones inicialmente verdes.
- Confirmar la compatibilidad de los runners con `conUsuarioExclusivo`.
- Coordinar con C los auxiliares CSRF y las dependencias REST compartidas.

**¿Autorizás continuar exclusivamente en SDD, documentando la contradicción de CA-19 y CA-20 como incidencia preexistente y dejando su corrección para un cambio separado?**

No ejecuté tests, inicié Docker, modifiqué código ni realicé commits. No avancé a TDD.

## User

Autorizo continuar exclusivamente en fase SDD, con las siguientes condiciones:

1. Revisar el alcance exacto de la especificación y el diseño aprobados de limpieza-pedidos-test. Su proposal.md mencionaba expresamente que CA-19 y CA-20 ya se limpiaban solos. Determinar si la obligación de eliminar únicamente por ID abarca efectivamente esas dos regresiones.

2. Documentar el hallazgo con referencias precisas al contrato vigente y al código. Si se confirma el incumplimiento, registrarlo como incidencia preexistente pendiente de resolución mediante un cambio independiente.

3. No modificar ni eliminar CA-19 y CA-20. No declarar resuelta la incidencia ni introducir excepciones a una especificación aprobada. Si el incumplimiento impide una ejecución segura, establecer su resolución como condición previa a las pruebas afectadas.

4. Completar tasks.md y los documentos OpenSpec necesarios para los siete criterios de aceptación propuestos, preservando la matriz de trazabilidad individual de los 28 casos originales.

5. Documentar el tratamiento propuesto de los posibles casos inicialmente verdes, sujeto a aprobación expresa del equipo. No fabricar fallos ni modificar pruebas para producir artificialmente una fase roja.

6. Documentar cómo se verificará la compatibilidad entre conUsuarioExclusivo, los runners Node y las restricciones de NODE_ENV. No modificar ni debilitar las guardas de aislamiento.

7. Mantener la coordinación con el integrante C como condición para cualquier modificación de auxiliares compartidos.

8. Ejecutar únicamente la validación estática de OpenSpec:

openspec validate migracion-tests-funcionales-tp4 --strict

9. Presentar los documentos definitivos, los siete criterios, las tareas pendientes, el resultado de la validación y un resumen de los cambios.

Esta autorización permite continuar redactando la propuesta SDD. No constituye aprobación grupal de cambios contractuales ni autorización para implementar.

No modificar código, no ejecutar tests contra PostgreSQL, no utilizar Docker, no realizar commits ni push. Detenerse al finalizar la especificación.

## Assistant

Voy a contrastar la propuesta, el diseño y el requisito de limpieza con los dos casos REST. Después completaré los documentos y ejecutaré únicamente la validación estricta de OpenSpec.

## Assistant

Confirmé que el diseño acotaba qué pruebas se iban a editar, mientras que el requisito por ID alcanza al archivo completo. Documenté la incidencia como abierta y marqué las ejecuciones directas e indirectas que deben esperar su resolución. CA-19 y CA-20 siguen intactos.

## Assistant

## Especificación SDD completada

El cambio `migracion-tests-funcionales-tp4` quedó preparado para revisión del equipo.

**Validación estricta de OpenSpec exitosa.**

```text
openspec validate migracion-tests-funcionales-tp4 --strict

Change 'migracion-tests-funcionales-tp4' is valid
```

### 1. Documentos definitivos

- [proposal.md](openspec/changes/migracion-tests-funcionales-tp4/proposal.md) — Objetivo, alcance e impacto.
- [design.md](openspec/changes/migracion-tests-funcionales-tp4/design.md) — Auditoría, matriz individual de 28 casos, aislamiento, incidencias y coordinación.
- [tasks.md](openspec/changes/migracion-tests-funcionales-tp4/tasks.md) — Tareas futuras, todas pendientes.
- [spec.md](openspec/changes/migracion-tests-funcionales-tp4/specs/migracion-tests-funcionales-tp4/spec.md) — Siete criterios de aceptación en formato GIVEN / WHEN / THEN.

### 2. Resultado de la auditoría

Comparación entre `d13b5c0` y `63fd2da`, coincidente con la referencia local `origin/dev`.

| Archivo original | Existentes | Pendientes | HTTP | Total |
|---|---:|---:|---:|---:|
| auth.test.ts | 4 | 2 | 0 | 6 |
| productos.test.ts | 7 | 2 | 0 | 9 |
| pedidos.test.ts | 2 | 3 | 0 | 5 |
| reportes.test.ts | 4 | 1 | 3 | 8 |
| **Total** | **17** | **8** | **3** | **28** |

Las ocho filas pendientes se cubren mediante siete regresiones propuestas. Los nombres y precios del catálogo comparten un criterio.

### 3. Criterios de aceptación propuestos

| Criterio | Regresión |
|---|---|
| CA-1 | Login ADMIN real, identidad, cookie y sesión. |
| CA-2 | Logout MOZO e invalidación efectiva de la sesión. |
| CA-3 | Nombres concretos y precios 5020, 11140, 4040, 9200, 2500 y 4200. |
| CA-4 | Pedido de Ana por 13980, dos líneas y privacidad del cliente. |
| CA-5 | Tres filtrados por 20100. |
| CA-6 | Consulta autorizada del pedido de Caro por 11140. |
| CA-7 | Incremento exacto de facturación en 10040 y cantidad de pedidos en uno, sin aceptar valores no finitos. |

### 4. Incidencia de limpieza confirmada

La revisión del cambio `limpieza-pedidos-test` confirmó lo siguiente.

- Su propuesta y diseño reconocían que CA-19 y CA-20 ya disponían de limpieza propia.
- El alcance de implementación previsto se concentraba en los pedidos que quedaban sin retirar.
- El requisito normativo de las líneas 24-25 de su especificación exige eliminar exclusivamente por ID y prohíbe seleccionar por cliente o mesa, sin excluir esas regresiones.

Por lo tanto, queda registrada una **incidencia preexistente abierta** en `tests/pedidos.test.ts`, líneas 105-107 y 138-142.

Su resolución mediante un cambio independiente es condición previa para ejecutar las pruebas afectadas, incluido `npm test`. Ambos casos permanecen intactos.

### 5. Tareas y decisiones pendientes

- Aprobar e integrar el PR de especificación.
- Aprobar expresamente el tratamiento de los posibles verdes iniciales.
- Resolver independientemente la incidencia de limpieza.
- Acreditar la compatibilidad de `conUsuarioExclusivo` con los runners Node y `NODE_ENV=test`, manteniendo todas sus guardas.
- Coordinar con C cualquier intervención sobre auxiliares compartidos y la adaptación CSRF.
- Implementar posteriormente las siete regresiones y acreditar la cobertura completa.

La especificación también identifica las dependencias REST de `productoPorNombre`, `login` y `crearUsuarioDePrueba`, y conserva las regresiones de compatibilidad posteriores al TP4.

### 6. Estado final

| Control | Estado |
|---|---|
| Matriz de 28 casos | ✅ Completa |
| Documentos OpenSpec | ✅ Completos |
| Validación estricta | ✅ Exitosa |
| Código y tests existentes | Sin modificaciones |
| PostgreSQL y Docker | Sin ejecutar |
| Commits y push | Sin realizar |
| Implementación TDD | No iniciada |

**Fase SDD finalizada.** El cambio queda pendiente de revisión, aprobación e integración grupal.
