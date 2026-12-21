# Sesión abreviada de Codex

Fuente original: ailen-spec-playwright-e2e.md

Extracción editorial de mensajes User y Assistant. Se omiten bloques Activity de herramientas. El original se conserva localmente.

## User

Estamos trabajando en la rama spec/playwright-e2e del TP Final Cafetería Origen.

Soy Ailén, integrante E, responsable de testing, infraestructura y documentación.

Necesito elaborar exclusivamente una propuesta OpenSpec denominada playwright-e2e, respetando el flujo SDD/TDD del equipo.

Primero inspeccioná AGENTS.md, decisiones.md, package.json, las especificaciones aprobadas de infra-testing, base-testing y las funcionalidades frontend y GraphQL relacionadas con sesión, catálogo, carrito, creación de pedidos y cola de barra.

La implementación de base-testing está en origin/feat/base-testing-impl y todavía tiene pendiente la validación efectiva de Docker y aprobación del PR. Podés consultarla mediante git show y git diff, sin integrarla en esta rama.

La especificación infra-testing excluye expresamente Playwright de su alcance.

Requisitos obligatorios de la consigna:

1. Incorporar Playwright con al menos dos recorridos E2E reales.
2. Primer recorrido: un cliente selecciona productos y realiza un pedido mediante el frontend.
3. Segundo recorrido: una barista visualiza un pedido y cambia su estado a listo mediante el frontend.
4. Ejecutar resetear y sembrar antes de cada recorrido.
5. Utilizar exclusivamente NODE_ENV=test y la base PostgreSQL aislada de testing.
6. Incorporar npm run test:e2e.
7. Mantener operativo el Docker Compose habitual.
8. No utilizar mocks para sustituir las operaciones reales del recorrido E2E.

La propuesta deberá contemplar:

- Aislamiento respecto de Node Test Runner y Vitest.
- Ejecución secuencial, sin recorridos simultáneos sobre la misma base.
- Contextos de navegador independientes.
- Verificación de configuración y destino autorizado antes de cualquier operación destructiva.
- Reset y seed mediante las mutaciones GraphQL aprobadas, comprobando que ambas respondan true antes de continuar.
- Manejo del token exclusivamente del lado del proceso de pruebas, sin exponerlo al frontend, logs ni evidencias.
- Preparación independiente de los datos necesarios para el recorrido de la barista, sin depender del pedido creado por otro test.
- Gestión del ciclo de vida del servidor de pruebas, sin reutilizar accidentalmente un servidor de desarrollo.
- Selectores estables y aserciones observables desde el navegador.
- Credenciales provenientes del entorno.
- Compatibilidad con Windows sin Docker y con el entorno Docker aislado.
- Compatibilidad de dependencias con las versiones de Node y TypeScript aprobadas.
- Separación de fases roja y verde, con criterios de aceptación verificables.
- Documentación de dependencias pendientes respecto del frontend y base-testing.
- Verificación de no regresión de las suites y comandos existentes.

No inventes operaciones, rutas, estados, selectores ni contratos GraphQL. Contrastalos con las especificaciones aprobadas y el código existente. Si existen decisiones pendientes, registralas explícitamente.

Generá únicamente:
- proposal.md
- design.md
- tasks.md
- spec delta correspondiente
- metadatos OpenSpec necesarios

No implementes Playwright, no instales dependencias, no modifiques package.json, no modifiques el SDL de producción, no ejecutes PostgreSQL ni Docker, y no realices operaciones destructivas.

No hagas commits, push ni merges.

Ejecutá openspec validate playwright-e2e --strict y presentá un resumen de criterios, decisiones requeridas, dependencias y riesgos.

Detenete para revisión humana.

## Assistant

Voy a usar la habilidad `openspec-propose` para preparar la propuesta. Primero voy a contrastar las decisiones y specs con el código de la rama y consultar `base-testing-impl` en modo lectura.

## Assistant

Encontré una dependencia concreta. El catálogo y la barra ya usan GraphQL, pero `app.js` todavía envía el pedido por REST. Voy a dejar la migración de ese formulario como condición para validar el recorrido y a usar el seguimiento público para comprobar que el pedido quedó listo.

## Assistant

Ya están redactadas la propuesta y el diseño. Dejé para revisión cómo impedir dos ejecuciones sobre la misma base y cómo confirmar que el servidor pertenece a la corrida antes de enviarle el token. Ahora voy a convertir esas condiciones en criterios verificables y tareas de fase roja y verde.

## Assistant

## Propuesta OpenSpec `playwright-e2e` completada

**Validación estricta exitosa.** Los cuatro artefactos de planificación están completos y pendientes de revisión humana.

### Archivos generados

Dentro de `openspec/changes/playwright-e2e/`:

- [proposal.md](openspec/changes/playwright-e2e/proposal.md)
- [design.md](openspec/changes/playwright-e2e/design.md)
- [tasks.md](openspec/changes/playwright-e2e/tasks.md)
- [specs/playwright-e2e/spec.md](openspec/changes/playwright-e2e/specs/playwright-e2e/spec.md)
- [.openspec.yaml](openspec/changes/playwright-e2e/.openspec.yaml)

### Criterios de aceptación

Se definieron **15 criterios CA-N** en formato GIVEN / WHEN / THEN.

| Criterios | Cobertura |
|---|---|
| CA-1 a CA-6 | Aislamiento de runners, configuración, destino autorizado, servidor propio, exclusión mutua y cierre. |
| CA-7 a CA-10 | Reset y seed, tratamiento de fallos, confidencialidad y contextos independientes. |
| CA-11 | Cliente selecciona dos productos, realiza el pedido y verifica su seguimiento. |
| CA-12 | Barista visualiza un pedido independiente y lo lleva de `PENDIENTE` a `EN_PREPARACION` y `LISTO`. |
| CA-13 a CA-15 | Windows sin Docker, Docker aislado y ausencia de regresiones. |

### Dependencias pendientes

- **`base-testing`**. Aprobación del PR, integración y validación efectiva en Docker.
- **`frontend-carrito-pedidos`**. El código actual todavía envía pedidos mediante REST. El recorrido queda condicionado a la integración de la creación y seguimiento mediante GraphQL.
- **Frontend integrado**. Confirmar los selectores definitivos del formulario y del seguimiento.

### Decisiones y riesgos para revisión

- Aprobar la versión de Playwright y su navegador compatible con Node `^22.22.2` y TypeScript `^5.7.2`.
- Definir la imagen Docker compatible con Chromium.
- Acordar el bloqueo exclusivo de la base entre ejecuciones concurrentes.
- Confirmar el mecanismo de identificación y disponibilidad del servidor propio.
- Acordar las variables de entorno para las identidades de testing.

La propuesta contempla explícitamente los riesgos de **borrado accidental de datos, exposición del token, permisos, validación del destino y manejo de errores**.

### Validación ejecutada

```text
openspec validate playwright-e2e --strict
Change 'playwright-e2e' is valid
```

**Estado de OpenSpec:** 4/4 artefactos completos.

No instalé dependencias, modifiqué código, `package.json` ni SDL. Tampoco ejecuté Docker, PostgreSQL, suites de pruebas ni operaciones destructivas. La rama de implementación de `base-testing` se consultó únicamente en modo lectura.

No realicé commits, push ni merges.

**Me detengo en la fase SDD, a la espera de revisión y aprobación humana.**

## User

Revisión humana de la propuesta playwright-e2e.

La propuesta es aceptable en términos generales, pero necesito ajustar los siguientes puntos antes de presentar el PR:

1. Diferenciar la obligación de conservar operativo el Docker Compose habitual de la ejecución de Playwright dentro de Docker. La consigna exige que docker compose up -d --build siga funcionando. Dejar la ejecución E2E con Chromium dentro de Docker como modalidad opcional, sujeta a aprobación del equipo, sin eliminar los controles de aislamiento de base-testing.

2. Ajustar CA-13 para admitir Windows con Git Bash o PowerShell, sin exigir exclusivamente PowerShell.

3. Ajustar CA-15 y las tareas de regresión para comparar contra la línea de base documentada. Existe un fallo preexistente CA-22 de tests/administracion.test.ts relacionado con ping en Windows. No ocultarlo, modificarlo ni aceptar nuevas regresiones.

4. Precisar el alcance de CA-5: el bloqueo propuesto evita solapamientos entre ejecuciones E2E que participen del mecanismo. No afirmar exclusión técnica respecto de test:db mientras ese comando no comparta el bloqueo. Mantener la reserva operativa exclusiva de la base.

5. Distinguir las dependencias necesarias para comenzar las pruebas de infraestructura de aquellas necesarias para ejecutar y acreditar los dos recorridos reales completos. No declarar aprobada ninguna dependencia pendiente.

Actualizar de manera consistente proposal.md, design.md, tasks.md y spec.md.

Conservar los dos recorridos reales, reset y seed obligatorios, protección del token, autorización previa, aislamiento y todas las aserciones funcionales.

No implementar código, no instalar dependencias, no ejecutar PostgreSQL ni Docker, no modificar especificaciones ajenas y no realizar commits.

Ejecutar openspec validate playwright-e2e --strict y presentar únicamente el resumen de las correcciones.

## Assistant

Voy a usar la habilidad `openspec-update-change` para ajustar los cuatro documentos y verificar que los criterios y las tareas reflejen la revisión.

## Assistant

Estoy trabajando sobre `playwright-e2e`. Confirmé que CA-22 corresponde a `probarConexion` y al resultado del ping. Voy a dejar explícito que se conserva su resultado real y que cualquier fallo nuevo bloquea el cierre.

## Assistant

Actualicé los cuatro documentos de `playwright-e2e` con las correcciones solicitadas.

- **Docker:** se mantiene obligatorio `docker compose up -d --build`. Chromium dentro de Docker queda como modalidad opcional, pendiente de aprobación.
- **CA-13:** admite Windows con Git Bash o PowerShell.
- **CA-15:** exige comparar contra la línea de base documentada, registrar el fallo preexistente CA-22 de ping y rechazar nuevas regresiones.
- **CA-5:** limita el bloqueo técnico a ejecuciones E2E participantes y conserva la reserva operativa exclusiva frente a `test:db`.
- **Dependencias:** distingue los requisitos para iniciar pruebas de infraestructura de aquellos necesarios para acreditar los recorridos completos, sin dar por aprobadas dependencias pendientes.

Se conservaron los 15 criterios, ambos recorridos reales y todos los controles de seguridad y aislamiento.

**Validación estricta exitosa:** `Change 'playwright-e2e' is valid`.

Solo se modificaron los cuatro documentos solicitados. No se realizaron implementaciones ni commits.
