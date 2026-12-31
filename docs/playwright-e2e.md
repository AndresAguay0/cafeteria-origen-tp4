# Pruebas E2E con Playwright

Los recorridos E2E utilizan Chromium, la interfaz real,
un servidor propio, GraphQL y una base PostgreSQL
exclusiva de testing.

## Recorridos disponibles

| Archivo | Criterio | Recorrido |
| --- | --- | --- |
| cliente.e2e.ts | CA-11 | Catálogo, carrito, creación y seguimiento del pedido |
| barra.e2e.ts | CA-12 | Autenticación, cola de barra y transiciones de estado |

Antes de cada recorrido se ejecutan automáticamente las
mutaciones de testing resetear y sembrar.

**Advertencia:** estas operaciones borran datos y reinician
secuencias. Nunca ejecutar sobre bases de desarrollo,
producción o bases compartidas.

## Requisitos

- Node.js 22, según la versión requerida por el proyecto.
- Dependencias instaladas mediante npm ci.
- PostgreSQL 16 y base dedicada preparada según
  [base-testing](base-testing.md).
- Playwright y Chromium.
- Entorno local Windows para la supervisión de procesos
  implementada y verificada.

Para instalar las dependencias y Chromium:

```bash
npm ci
node node_modules/@playwright/test/cli.js install chromium
```

La validación local se realizó con Node 22.23.3,
npm 12.2.0, Playwright 1.66.1 y Chromium 161.0.8219.4.

## Configuración del entorno

Ejemplo desde Git Bash para la instancia local revisada.
Adaptar el puerto únicamente a una instancia autorizada.

```bash
export NODE_ENV=test
export DB_HOST=127.0.0.1
export DB_PORT=5432
export DB_NAME=origen_test
export DB_USER=origen_test_app
export PORT=45001

read -rsp "Contraseña de origen_test_app: " DB_PASSWORD
echo
export DB_PASSWORD

export SESSION_SECRET="$(node -p 'require("node:crypto").randomBytes(48).toString("hex")')"
export TEST_RESET_TOKEN="$(node -p 'require("node:crypto").randomBytes(32).toString("hex")')"
export TEST_CLIENT_PASSWORD="$(node -p 'require("node:crypto").randomBytes(24).toString("hex")')"
export TEST_BARISTA_PASSWORD="$(node -p 'require("node:crypto").randomBytes(24).toString("hex")')"
```

Usar exclusivamente secretos de testing. No escribirlos en
el repositorio, archivos de configuración, capturas o logs.

El ejecutor rechaza variables PG heredadas y exige una
configuración válida antes de conectar.

## Verificaciones previas

Reservar la base exclusivamente para esta ejecución.
No mantener otros servidores, recorridos E2E, test:db
ni clientes concurrentes sobre la misma base.

Comprobar los privilegios e identidad:

```bash
NODE_ENV=test TEST_BASE_TESTING_RESET_SEED=0 npm run test:db
```

La comprobación debe terminar con salida 0.

Verificar que el puerto HTTP reservado esté libre y
que no existan conexiones adicionales a la base.

No continuar si existe la marca .e2e-en-curso.

## Reserva explícita

El archivo scripts/e2e/reserva.ts está deshabilitado
por defecto.

Solo después de la revisión humana de la instancia y
los recorridos autorizados, configurar temporalmente
la reserva local. Por ejemplo:

```typescript
export const reserva: {
  readonly puerto: number;
  readonly archivos: readonly string[];
} | undefined = {
  puerto: 5432,
  archivos: ['cliente.e2e.ts', 'barra.e2e.ts'],
};
```

El puerto indicado corresponde a PostgreSQL, no al
servidor HTTP.

No ampliar la lista mediante variables de entorno ni
argumentos. No versionar la reserva local habilitada.

El 31/12/2026 se acreditó la suite completa sobre `8f745b0`,
en PostgreSQL privado de Windows, puerto 55433. CA-5 de solo
lectura y los recorridos de cliente y barra terminaron con salida 0.
Se restauró la reserva deshabilitada y se confirmó la ausencia de
la marca de ejecución y de conexiones residuales.

## Ejecutar los recorridos

Recorrido de cliente:

```bash
npm run test:e2e -- cliente.e2e.ts
```

Recorrido de barista:

```bash
npm run test:e2e -- barra.e2e.ts
```

Todos los recorridos autorizados:

```bash
npm run test:e2e
```

Orden inverso explícito:

```bash
npm run test:e2e -- barra.e2e.ts cliente.e2e.ts
```

Ejecutar los comandos secuencialmente.

Cada invocación devuelve salida 0 si finaliza
correctamente y una salida distinta de cero ante
un fallo.

No ejecutar directamente los recorridos mediante
el CLI de Playwright, porque el comando test:e2e
es responsable de las guardas y la preparación.

## Aislamiento y cierre

El ejecutor verifica el destino, adquiere el bloqueo
de la base, inicia su propio servidor y prepara cada
recorrido de forma independiente.

Los archivos temporales se crean en directorios
exclusivos del sistema. El ejecutor intenta eliminarlos
cuando el cierre está confirmado.

Ante una interrupción o cierre no confirmado, puede
permanecer la marca .e2e-en-curso. No eliminarla sin
revisar los procesos y conexiones pendientes.

La marca protege la copia local del repositorio.
El bloqueo PostgreSQL complementa el aislamiento
entre participantes sobre la misma base.

Los recorridos pueden dejar datos de testing.
Antes de ejecutar otras suites, verificar su estado
y utilizar el mecanismo de preparación autorizado
cuando corresponda.

## Finalización

Verificar que el servidor propio se haya cerrado,
que no queden conexiones adicionales y que no
exista una marca pendiente.

Restaurar la reserva deshabilitada si solamente
se modificó para la ejecución local:

```bash
git restore -- scripts/e2e/reserva.ts
```

Cerrar la terminal exclusiva para eliminar los
secretos de su entorno.

## Docker

### Continuidad del Compose habitual en `aa398b6`

Constancia aportada por E para la revisión `aa398b6`, merge del PR #292
en `dev`. La ejecución se realizó en Windows mediante WSL y Docker Desktop.

| Comprobación | Resultado informado |
| --- | --- |
| `docker compose up -d --build` | Completado correctamente. `origen_app` y `origen_db` quedaron saludables. |
| Servicio HTTP | Puerto `8090`. `/api/salud` respondió `{"ok":true,"servicio":"cafeteria-origen"}`. |
| Persistencia | Se conservó el volumen original `tp-4-cafeteria-origen_datos_origen`. |
| Arranque habitual | Operativo sin Chromium. |
| `docker compose exec app npm run check:security` | ✔ 37/37 controles críticos, salida `0`. Se registraron los tres avisos históricos `AUTH-13`, `AUTH-15` y `CFG-05`. |

La constancia acredita **CA-14** y el checklist en Compose de **CA-15**.
La [conciliación de tareas OpenSpec](../openspec/changes/archive/2026-12-29-playwright-e2e/tasks.md#conciliación-de-evidencia-por-revisión)
detalla la regresión pendiente. Los recorridos con Chromium corresponden a
la [validación en Windows local](sesiones/ailen-playwright-e2e-validacion-local-final.md).

## Verificación de compatibilidad

Usar la revisión que se quiere acreditar y conservar por ejecución el commit,
la plataforma, las versiones, el comando exacto, el resultado por caso y
el código de salida. Guardar las salidas saneadas.

| Criterio | Procedimiento reproducible | Constancia disponible |
| --- | --- | --- |
| CA-13 | En Windows con Docker detenido, verificar el destino y la reserva según esta guía. Ejecutar los comandos de cliente, barista y suite completa, en ese orden y por separado. Los tres deben salir con código 0 y confirmar el cierre. | Windows local, `3fa198e`, con evidencia adicional de ejecución en orden inverso. |
| CA-14 | En el entorno Compose habitual autorizado, ejecutar `docker compose up -d --build`, verificar los servicios con `docker compose ps` y consultar `/api/salud` en el puerto configurado. Confirmar que la aplicación y la base siguen operativas sin requerir Chromium. | Windows mediante WSL y Docker Desktop, `aa398b6`. |
| CA-15 | Comparar los resultados de la matriz común con la línea de base de la misma plataforma. Confirmar que los comandos generales excluyen Playwright y la preparación E2E, y verificar la guarda de PostgreSQL de Vitest. | Evidencia parcial por revisión en la [conciliación de OpenSpec](../openspec/changes/archive/2026-12-29-playwright-e2e/tasks.md#conciliación-de-evidencia-por-revisión). |

Para CA-15, usar la [matriz común de regresión de 4.1](../openspec/changes/archive/2026-12-29-playwright-e2e/tasks.md#matriz-de-regresión-de-41).
Registrar las invocaciones efectivas de los perfiles autorizados y sus salidas.
El Compose habitual acredita su arranque y el checklist. El funcional y la
seguridad se acreditan en los perfiles aprobados de reserva e integración.

Antes de cada invocación que pueda escribir, confirmar que el perfil y el
destino efectivo están autorizados y que se dispone de la reserva que
requiere ese perfil. Usar los [controles previos y de recuperación](base-testing.md#perfiles-preflight-y-recuperación).

En Windows, conservar CA-22 de `tests/administracion.test.ts` y registrar
el código de salida real del comando. Comparar el diagnóstico de ping con
la línea de base y bloquear el cierre ante nuevas regresiones u omisiones.
Las corridas acreditadas se documentan con su revisión y entorno. Los
procedimientos de esta sección permiten reproducirlas y completar la
matriz de CA-15. Registrar explícitamente los faltantes del corte rojo y de
la línea de base previa, y conservar las constancias posteriores con su
revisión y alcance.

## Evidencia

- [Validación local](sesiones/ailen-playwright-e2e-validacion-local-final.md)
- [Supervisión de procesos](sesiones/ailen-playwright-e2e-ca6-arbol-verde.md)
- [Validación de solo lectura](sesiones/ailen-playwright-e2e-lectura.md)
- [Tareas OpenSpec](../openspec/changes/archive/2026-12-29-playwright-e2e/tasks.md)

La validación local de `3fa198e` acreditó los dos recorridos con Chromium y
PostgreSQL de testing. El PR #164 integró la implementación. Se conserva el
fallo preexistente de ping CA-22 observado en Windows y el fallo de carga en
seguridad de ese corte. La batería común posterior tiene su propia revisión.

Para los consumidores de la reserva compartida, consultar el preflight y la
recuperación de cada perfil acreditado. Playwright conserva su reserva local
explícita y el cierre supervisado del servidor propio. Si queda una marca,
suspender otra ejecución hasta comprobar el cierre en el perfil aplicable.
[Perfiles y recuperación de la reserva](base-testing.md#perfiles-preflight-y-recuperación).
