## Why

La consigna exige retirar el GET de obtención del token. La subida REST de imágenes sigue necesitando la protección CSRF de la sesión. El panel de este HEAD todavía apunta al nombre anterior de la subida y omite el token.

## What Changes

- Proponer una consulta nullable del token propio, reutilizando la lectura de sesión de GraphQL.
- Coordinar con D la integración del panel y con B la adaptación independiente de las pruebas del TP4.
- **BREAKING** Retirar GET /api/auth/csrf-token después de migrar los consumidores. La coexistencia es transitoria.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `sesion`: consultar el token de la sesión actual, verificar su uso en la subida y retirar el GET.

## Impact

Afecta al SDL, Codegen, contexto, Query, pruebas y ruta de autenticación. La integración depende de frontend-admin y cliente-graphql. El commit y el PR documentales incluirán la especificación y la propuesta de sustitución de la decisión 17. B revisará ambas en el PR. La implementación requiere su aprobación y la integración del PR en `dev`. Una ampliación separada de sesion-cookies debe resolver sus CA-1 y CA-2 antes del retiro. Se conservan las protecciones de Apollo y REST, sin dependencias nuevas. Esta propuesta queda pendiente de aprobación.
