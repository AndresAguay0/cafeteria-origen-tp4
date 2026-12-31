# Codex conversation

> Sesión abreviada. El original completo se conserva localmente.

## User

Vamos a trabajar exclusivamente en el auxiliar de fixtures exclusivas de usuarios para desbloquear la adaptación de los tests TP4 a Query.csrfToken.

Rama: feat/testing-fixtures-exclusivas.

Antes de modificar archivos, revisar AGENTS.md, la decisión 56, base-testing, infra-testing y la especificación aprobada adaptacion-tests-tp4-csrf-graphql, especialmente su sección Limpieza por caso y las tareas 1.4 y 2.6.

Problemas confirmados:
- crearUsuarioDePrueba utiliza ON CONFLICT DO UPDATE.
- borrarUsuarioDePrueba elimina por username.
- Existen hooks de limpieza general que no garantizan propiedad individual.

Alcance exclusivo de E:
Preparar un auxiliar reutilizable para usuarios exclusivos de testing, sin modificar el comportamiento de los helpers anteriores.

Requisitos:
- Reutilizar validarEntornoTesting, verificarPrivilegiosTesting y el pool existente.
- Verificar configuración, identidad y privilegios en la misma conexión dedicada que realizará cada escritura.
- Crear usuarios con identificadores exclusivos, sin sobrescribir registros existentes.
- Utilizar SQL parametrizado y capturar inmediatamente el ID propio.
- Conservar el mecanismo de contraseña hasheada vigente.
- Establecer la limpieza antes de crear recursos.
- Limpiar exclusivamente el usuario propio, verificando su identidad y ausencia posterior de residuos.
- Ante propiedad ambigua, no borrar y fallar.
- Conservar el fallo original y los fallos adicionales de limpieza.
- Liberar las conexiones correctamente.
- No exponer secretos.
- No utilizar any.

La limpieza de sesiones, pedidos, reseñas y archivos de los recorridos específicos corresponde a C, quien deberá coordinarlos con el ciclo de vida de la fixture de usuario.

Restricciones:
- No modificar src/, configuración, guardas, reset/seed, esquema GraphQL, lectores CSRF ni las suites de seguridad que está adaptando C.
- No crear otra infraestructura general de testing.
- No utilizar TEST_RESET_TOKEN como autorización de una fixture individual.
- No modificar aserciones existentes ni cambiar el comportamiento de crearUsuarioDePrueba o borrarUsuarioDePrueba para otros consumidores.
- No ejecutar PostgreSQL, Docker, Chromium ni mutaciones reales.
- No realizar commits ni push.
- No duplicar trabajo de C.

Primero quiero una revisión del alcance y del contrato del auxiliar. Confirmar que la especificación aprobada lo cubre; si requiere un delta, detenerse antes de implementar.

Si el alcance está cubierto, preparar exclusivamente una fase roja mínima mediante pruebas aisladas y dependencias controladas, siguiendo la infraestructura vigente. Cubrir colisiones, independencia, rechazo previo a escrituras, propiedad exclusiva, limpieza ante fallo, confirmación de ausencia de residuos y conservación de errores de limpieza.

No fabricar un rojo por ausencia de módulos, errores de importación o configuración. No implementar todavía el comportamiento funcional del auxiliar.

Limitar el análisis y las ejecuciones a los archivos necesarios. Informar archivos afectados, resultados, códigos de salida y cualquier decisión pendiente.

Detenerse para revisión humana antes del verde.

## Assistant

Voy a revisar las reglas del repositorio y la especificación con la guía `openspec-explore`. Antes de editar, voy a comprobar si el contrato de E está cubierto y cómo obtener un rojo por comportamiento.

## Assistant

El diseño aprobado y las tareas 1.4 y 2.6 cubren el auxiliar como soporte de CA-71 y CA-72. No veo necesidad de un delta. Propongo `conUsuarioExclusivo(rol, caso)`. C recibiría el ID, el nombre de usuario y la contraseña temporal, y limpiaría sus recursos antes de salir del callback. E verificaría y retiraría el usuario al final.

Cierro la exploración. Para el rojo voy a ejecutar el contrato contra los helpers actuales mediante un adaptador local al test, con base, HTTP y hooks sustituidos por dobles. Así se podrán observar los fallos reales sin crear un módulo vacío.

## Assistant

La suite quedó en un único archivo nuevo. Voy a ejecutar solo ese archivo con el guard de Vitest y sin variables `DB_*`, y a verificar el tipado. También voy a revisar que los fallos correspondan a las aserciones previstas.

## Assistant

## Revisión del alcance

**La especificación aprobada cubre el auxiliar. No requiere un delta.**

La decisión 56, `base-testing`, `infra-testing` y la sección *Limpieza por caso* respaldan el trabajo de E como soporte de las tareas 1.4 y 2.6.

## Contrato propuesto

`conUsuarioExclusivo(rol, caso)`

- **E** controla la creación, validación, propiedad, limpieza y liberación de conexiones.
- **C** recibe `id`, `username` y `password` temporal dentro del callback y limpia sus recursos dependientes antes de finalizarlo.

## Fase roja

Único archivo agregado: [usuario-exclusivo.vitest.test.ts](tests/vitest/usuario-exclusivo.vitest.test.ts).

Las pruebas utilizan los helpers actuales mediante un adaptador local y dependencias controladas. No se implementó el auxiliar funcional.

| Cobertura | Resultado |
|---|---|
| Colisiones | 🔴 |
| Independencia entre casos | 🟢 |
| Rechazo por configuración | 🔴 |
| Rechazo por privilegios | 🔴 |
| Conexión dedicada, hash e ID inmediato | 🔴 |
| Alta sin respuesta | 🔴 |
| Propiedad ambigua | 🔴 |
| Limpieza ante fallo y relectura | 🔴 |
| Detección de residuos | 🔴 |
| Conservación de errores | 🔴 |

### Verificaciones

| Ejecución | Resultado | Código |
|---|---|---:|
| Vitest selectivo | 9 fallidas, 1 aprobada | 1 |
| TypeScript estricto de Vitest | Aprobado | 0 |

Los fallos son de aserciones de comportamiento. El verde inicial de independencia corresponde al adaptador con identificadores aleatorios.

No ejecuté `npm test` completo porque incluye recorridos incompatibles con las restricciones de esta fase. Tampoco ejecuté PostgreSQL, Docker, Chromium ni mutaciones reales.

## Pendiente de revisión humana

- Aprobar el contrato del callback y su coordinación con C.
- Revisar la cobertura de validación, privilegios, propiedad y conservación de errores.
- Autorizar la fase verde.

Rama correcta `feat/testing-fixtures-exclusivas`. Sin modificaciones de archivos existentes, commits ni push.

**Trabajo detenido en rojo.**

## User

Apruebo el contrato de `conUsuarioExclusivo(rol, caso)` y la división de responsabilidades entre E y C.

Fabricio continuará mañana con la adaptación de sus pruebas de seguridad. Necesito completar hoy exclusivamente la infraestructura correspondiente al integrante E.

Antes de cerrar la fase roja, revisar y reforzar, si corresponde, las siguientes garantías:

- Una configuración inválida impide adquirir una conexión.
- Una colisión no permite sobrescribir ni eliminar usuarios preexistentes.
- La limpieza exige una identidad inequívoca y no elimina registros ajenos si cambia el ID o el username.
- Los privilegios se verifican sobre la misma conexión utilizada para cada escritura, incluida la limpieza.
- Se conservan los errores originales y los errores de limpieza.
- La recuperación de un alta sin respuesta no permite apropiarse de registros ambiguos.

Conservar las aserciones existentes. Agregar solamente las pruebas necesarias para cubrir garantías faltantes.

Ejecutar Vitest selectivo, typecheck de Vitest y git diff --check. No conectar a PostgreSQL ni ejecutar Docker, Chromium, reset o seed.

No modificar los helpers anteriores, código de producción, schema.graphql ni las suites de seguridad a cargo de Fabricio.

Mantener la rama feat/testing-fixtures-exclusivas.

Detenerse al terminar la revisión del rojo, sin realizar commits ni push. Informar resultados y archivos modificados.

## Assistant

Voy a contrastar las seis garantías con las aserciones actuales y reforzar solo los huecos. Mantendré el adaptador de la fase roja y ejecutaré las tres verificaciones solicitadas.

## Assistant

## Fase roja revisada y reforzada

Se conservaron todas las aserciones existentes y se agregaron tres pruebas nuevas.

| Garantía | Cobertura |
|---|---|
| Configuración inválida antes de adquirir conexión | Reforzada |
| Colisión sin sobrescritura ni eliminación | Reforzada |
| Cambio de ID durante el caso | Existente |
| Cambio de username durante el caso | Nueva |
| Privilegios sobre la conexión de escritura | Existente |
| Revocación de privilegios antes de limpiar | Nueva |
| Conservación del error original y de limpieza | Existente |
| Recuperación ambigua de alta sin respuesta | Nueva |

### Resultados

| Verificación | Resultado | Código |
|---|---|---:|
| Vitest selectivo | 🔴 12 fallidas, 1 aprobada | 1 |
| Typecheck de Vitest | 🟢 Correcto | 0 |
| `git diff --check` | 🟢 Correcto | 0 |

Los fallos corresponden a aserciones de comportamiento. No hubo errores de importación, configuración ni compilación.

Como el archivo todavía está sin seguimiento, también comprobé por separado que no contiene espacios finales.

### Archivo afectado

- [tests/vitest/usuario-exclusivo.vitest.test.ts](tests/vitest/usuario-exclusivo.vitest.test.ts)

### Estado final

- Rama `feat/testing-fixtures-exclusivas`.
- Sin cambios en producción, helpers anteriores ni suites de Fabricio.
- Sin PostgreSQL, Docker, Chromium, reset o seed.
- Sin commits ni push.
- Sin implementación funcional del auxiliar.

**Fase roja cerrada con 13 pruebas.** Queda pendiente la autorización para comenzar el verde.

## User

Apruebo la fase roja revisada de 13 pruebas y autorizo comenzar la fase verde.

Implementar exclusivamente el auxiliar reutilizable `conUsuarioExclusivo(rol, caso)` dentro de la infraestructura de testing existente.

Requisitos:

- Reutilizar `validarEntornoTesting` y `verificarPrivilegiosTesting`.
- Validar el entorno antes de adquirir conexiones y comprobar que la configuración efectiva corresponda al destino autorizado.
- Verificar los privilegios sobre la misma conexión utilizada para cada escritura.
- Generar usuarios exclusivos con identificadores aleatorios y contraseñas temporales protegidas mediante bcrypt.
- Utilizar consultas parametrizadas e INSERT con RETURNING id, sin ON CONFLICT DO UPDATE.
- Entregar id, username y password al callback.
- Garantizar la limpieza individual incluso ante fallos del callback.
- No eliminar registros cuya propiedad sea ambigua.
- Confirmar la ausencia de residuos tras la limpieza.
- Conservar los errores originales y los de limpieza.
- Liberar correctamente todas las conexiones.

No modificar las aserciones de las 13 pruebas aprobadas. Únicamente sustituir el adaptador provisional del rojo por la importación del auxiliar real y realizar los ajustes de vinculación estrictamente necesarios.

No modificar código de producción, schema.graphql, helpers anteriores, reset/seed ni las suites de seguridad correspondientes a Fabricio.

Mantener TypeScript estricto, sin any ni credenciales versionadas.

Ejecutar:

- Vitest selectivo del auxiliar.
- npm run typecheck.
- npm run codegen:check.
- Validación estricta de la especificación correspondiente.
- git diff --check.

No ejecutar PostgreSQL real, Docker ni Chromium hasta la revisión humana del verde.

Informar los archivos modificados, resultados, códigos de salida y un ejemplo de utilización del auxiliar para Fabricio.

No realizar commits ni push. Detenerse para revisión humana.

## Assistant

Voy a revisar cómo el pool expone su destino efectivo y cómo trabajan las guardas. Después voy a sustituir el adaptador por el auxiliar real y ejecutar las cinco verificaciones sin servicios externos.

## Assistant

El pool y el cliente exponen host, puerto, base y usuario. Voy a comparar ambos con el entorno validado y a completar esos campos en los dobles. Para recuperar un alta sin respuesta, exigiré que coincidan el nombre aleatorio y el hash generado para ese caso.

## Assistant

Las 13 pruebas pasaron y `npm run typecheck` terminó con código 0. Estoy comprobando el resultado de Codegen y OpenSpec, y revisando el diff para confirmar que las aserciones siguen intactas.

## Assistant

## Fase verde completada

Implementé `conUsuarioExclusivo(rol, caso)` en la rama `feat/testing-fixtures-exclusivas`.

**Las 13 pruebas aprobadas pasan sin modificar sus aserciones.**

### Archivos afectados

| Archivo | Cambio |
|---|---|
| [tests/usuario-exclusivo.ts](tests/usuario-exclusivo.ts) | Nuevo auxiliar reutilizable. |
| [tests/vitest/usuario-exclusivo.vitest.test.ts](tests/vitest/usuario-exclusivo.vitest.test.ts) | Sustitución del adaptador provisional y vinculación de los dobles. |

### Garantías implementadas

- Validación del entorno antes de adquirir conexiones.
- Comprobación del destino configurado y efectivo del cliente.
- Verificación de privilegios antes de cada escritura sobre su conexión dedicada.
- Identificadores aleatorios y contraseñas temporales protegidas con bcrypt, factor 12.
- SQL parametrizado con `INSERT ... RETURNING id`.
- Limpieza individual mediante ID, username y hash.
- Recuperación de altas sin respuesta únicamente con propiedad inequívoca.
- Verificación posterior de ausencia de residuos.
- Conservación de errores mediante `AggregateError`.
- Liberación de conexiones mediante `finally`.

### Verificaciones

| Verificación | Resultado | Código |
|---|---|---:|
| Vitest selectivo | 🟢 13/13 | 0 |
| `npm run typecheck` | 🟢 Correcto | 0 |
| `npm run codegen:check` | 🟢 Correcto | 0 |
| OpenSpec `adaptacion-tests-tp4-csrf-graphql --strict` | 🟢 Válida | 0 |
| `git diff --check` | 🟢 Correcto | 0 |

### Ejemplo para Fabricio

Desde `tests/seguridad.test.ts`:

```typescript
import { conUsuarioExclusivo } from './usuario-exclusivo';

await conUsuarioExclusivo('barista', async ({ id, username, password }) => {
  try {
    // Realizar el login con username y password.
    // Ejecutar el recorrido y sus aserciones.
    // Registrar los recursos asociados al usuario.
  } finally {
    // Retirar sesiones y demás recursos propios del recorrido.
  }
});
```

El auxiliar se encarga de retirar el usuario cuando termina el callback, incluso si este falla. Fabricio conserva la responsabilidad sobre los recursos dependientes.

### Estado para revisión humana

- Sin cambios en producción, esquema, helpers anteriores, reset/seed ni suites de Fabricio.
- Sin dependencias nuevas, `any` ni credenciales versionadas.
- Sin PostgreSQL real, Docker ni Chromium.
- Sin commits ni push.

**Pendiente:** verificar la integración con PostgreSQL real después de la revisión humana. El verde actual acredita el comportamiento mediante dependencias controladas.

Me detengo en esta fase.
