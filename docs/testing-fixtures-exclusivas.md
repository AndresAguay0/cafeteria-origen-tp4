# Fixtures exclusivas de usuarios de prueba

## Objetivo

Proporcionar usuarios exclusivos por caso de prueba, evitando sobrescribir registros preexistentes y depender de limpiezas generales.

El auxiliar complementa la infraestructura existente de `base-testing` y `infra-testing`, dentro de la especificación aprobada `adaptacion-tests-tp4-csrf-graphql`.

## Uso

El auxiliar se encuentra en `tests/usuario-exclusivo.ts` y expone el contrato `conUsuarioExclusivo(rol, caso)`.

```typescript
import { conUsuarioExclusivo } from './usuario-exclusivo';

await conUsuarioExclusivo('barista', async ({ id, username, password }) => {
  try {
    // Realizar la autenticación y ejecutar el caso.
    // Registrar los identificadores de los recursos creados.
  } finally {
    // Limpiar individualmente las sesiones y recursos dependientes.
  }
});
```

## Responsabilidades

### Infraestructura de testing (integrante E)

- Validar el entorno y los privilegios efectivos.
- Generar usuarios exclusivos y contraseñas temporales.
- Almacenar las contraseñas mediante bcrypt.
- Crear usuarios mediante consultas parametrizadas y recuperar su identificador.
- Eliminar únicamente usuarios cuya propiedad pueda comprobarse.
- Verificar la ausencia de residuos.
- Conservar los errores originales y de limpieza.
- Liberar las conexiones utilizadas.

### Adaptación de pruebas de seguridad (integrante C)

- Realizar la autenticación y las peticiones GraphQL.
- Registrar los identificadores de los recursos creados.
- Limpiar las sesiones, pedidos, reseñas y demás recursos propios antes de finalizar el callback.
- Evitar los hooks de limpieza general en los nuevos casos.
- Conservar las aserciones de seguridad aprobadas.

El auxiliar no realiza el login ni elimina automáticamente los recursos dependientes. Tampoco debe utilizarse para modificar el username o la contraseña del usuario sin contemplar la recuperación de su identidad original, ya que estos atributos intervienen en la comprobación de propiedad para la limpieza.

## Restricciones

- Ejecutar exclusivamente sobre una base autorizada de testing.
- Requiere `NODE_ENV=test` y la configuración documentada en [base-testing](base-testing.md).
- No utiliza reset, seed, TRUNCATE ni reinicio de secuencias.
- No modifica usuarios preexistentes mediante ON CONFLICT DO UPDATE.
- No ejecutar simultáneamente con recorridos destructivos de testing.
- No registrar credenciales en archivos, capturas ni logs.

## Evidencia de validación

Fecha: 21/12/2026.

- Commit rojo: `12eb565`.
- Commit verde: `3cbcf53`.
- Fase roja: 12 pruebas fallidas y 1 aprobada.
- Fase verde: 13/13 pruebas aprobadas.
- Regresión Vitest: 859/859 pruebas, 45 archivos, salida 0.
- Typecheck, codegen y validación estricta de OpenSpec: correctos.
- PostgreSQL 16.16, base exclusiva `origen_test` y rol `origen_test_app`.
- CA-5 en modo de solo lectura: aprobado.
- Validación manual con PostgreSQL real: alta, bcrypt, independencia, limpieza ante éxito y fallo, conservación del error original y ausencia de modificaciones en usuarios preexistentes.
- Conexiones adicionales al finalizar: 0.

La validación real se realizó sin reset ni seed.

## Alcance y pendientes

Se completa el auxiliar de infraestructura correspondiente al integrante E.

La adaptación de las suites de seguridad, la acreditación de sus criterios de aceptación y la regresión conjunta quedan pendientes de la implementación correspondiente al integrante C.

No se acredita ejecución en Docker.

Ese alcance corresponde a la validación original del auxiliar. Posteriormente,
el PR #178 integró el UUID externo y la selección reservada de falla 30 que
consume la fixture quedó acreditada en `a9d6c5b`. E documentó su admisión y
cierre supervisado. C conserva el cotejo por caso de sus aserciones y limpieza.
[Acreditación de la selección](base-testing.md#acreditación-operativa-de-seguridad-del-26122026).

Antes de usar la fixture en un recorrido reservado, comprobar el perfil, el
destino y los propósitos autorizados. Si queda una marca retenida, aplicar la
recuperación supervisada del destino correspondiente antes de volver a admitir
trabajo. [Perfiles, preflight y recuperación](base-testing.md#perfiles-preflight-y-recuperación).

## UUID externo opcional

El auxiliar admite un tercer argumento opcional que permite
correlacionar el usuario con otros recursos de un escenario.

```typescript
import { randomUUID } from 'node:crypto';

const uuid = randomUUID();

await conUsuarioExclusivo('admin', async usuario => {
  // Ejecutar el caso con la identidad exclusiva.
}, { uuid });
```

El UUID debe ser de versión 4, con formato canónico de 36 caracteres en minúsculas.

El username generado será `fx_` seguido del UUID completo, con una longitud total de 39 caracteres.

Las llamadas de dos argumentos conservan su comportamiento anterior y la generación aleatoria del username.

Las opciones inválidas se rechazan antes de adquirir una conexión. El UUID no constituye prueba suficiente de propiedad del usuario.

Se mantienen las comprobaciones de colisiones, identidad, hash, privilegios, recuperación del alta y limpieza.

El callback debe retirar sus recursos dependientes antes
de finalizar y conservar los atributos utilizados para
acreditar la propiedad del usuario.

La ejecución real de los consumidores que requieren reserva exclusiva permanece condicionada a su acreditación según `reserva-exclusiva-testing`.

Si el username ya existe o se produce una colisión durante el alta, el auxiliar informa el fallo sin modificar ni eliminar la fila ajena y sin generar un nombre alternativo.
