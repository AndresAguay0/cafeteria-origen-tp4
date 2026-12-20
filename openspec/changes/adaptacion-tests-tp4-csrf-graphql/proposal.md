## Why

El PR #143 cambió la decisión 17. Dos regresiones de cookies aún exigen el GET transitorio. Los auxiliares del TP4 sondean rutas alternativas y algunas aserciones admiten rechazos anteriores a la validación que intentan medir. La inspección de 00bc759 identifica esas condiciones sin atribuirles resultados de ejecución.

## What Changes

- Sustituir únicamente la lectura REST del token en sesion-cookies CA-1 y CA-2. Conservar identidad y todos los demás controles.
- Proponer un lector GraphQL común, envío por cabecera para REST con sesión y flujos anónimos explícitos.
- Reforzar cinco regresiones del TP4 con respuestas específicas y efectos observables. Añadir cobertura de auxiliares y confinamiento de una imagen válida.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `sesion-cookies` modifica el requisito de cookies mal codificadas.
- `sesion` agrega pruebas del lector, transporte y logout REST.
- `crear-pedido` agrega la comparación CSRF sobre el alta REST.
- `imagenes-ruta` agrega regresiones de extensión y confinamiento con token obtenido por GraphQL.
- `administracion` agrega dos regresiones de validación REST de host.

## Impact

Propuesta de C pendiente de revisión de B e integración documental antes de TDD. Afectará a tests/helpers.ts, tests/seguridad.test.ts, tests/seguridad-sesion-cookies.test.ts y consumidores inventariados en el diseño. Sin nuevas dependencias, cambios de producción, eliminación de pruebas ni cambios en contratos de hosts, roles o mensajes. Corresponde a la tarea 3.1 de migracion-csrf-token-graphql. Ese change conserva el campo, la integración del panel con D y el retiro del GET. La ejecución depende de E y la decisión 56.
