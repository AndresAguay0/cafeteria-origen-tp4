## Why

Las pruebas de integración y E2E necesitan datos reproducibles sin poder modificar las bases de desarrollo o producción. La infraestructura actual carga datos de desarrollo al arrancar y no ofrece reset/seed aislados; este cambio concreta la decisión aprobada 56.

## What Changes

- Incorporar una base y un rol PostgreSQL exclusivos para testing, preparados de forma administrativa separada.
- Incorporar un SDL y resolvers de reset y seed solo en servidores `NODE_ENV=test`; mantenerlos fuera del esquema y del arranque de producción.
- Exigir configuración explícita, autorización por token y comprobación en la misma conexión de identidad y privilegios efectivos antes de escribir.
- Hacer reset y seed transaccionales, acotados a tablas autorizadas y repetibles; invalidar sesiones tras confirmar el reset.
- Proveer procedimientos compatibles con PostgreSQL local y un compose de testing aislado que no publique el puerto de PostgreSQL.
- Mantener Vitest bloqueado de PostgreSQL y separar explícitamente los tests de integración reales.
- Documentar credenciales por entorno, preparación, comandos y límites de seguridad.
- Ampliación CA-16 a CA-20 aprobada formalmente por Fabricio Maida en el PR #149 (`198f558`). La suite destructiva puede dejar datos de rollback incompatibles con las pruebas funcionales posteriores. Al terminar, incluso ante fallos, deberá ejecutar `resetear` y luego `sembrar` antes de cerrar los recursos. Solo el éxito de ambas operaciones acredita la restauración. Se conservan `inicializarBase()`, las aserciones existentes y el modo de solo lectura.

## Capabilities

### New Capabilities

- `base-testing`: aislamiento, preparación reproducible y seguridad de la base para pruebas.

### Modified Capabilities

Ninguna capacidad de producción cambia su contrato.

## Impact

Configuración y bootstrap de la aplicación, SDL/resolvers/servicio de testing, scripts de pruebas, configuración Docker separada, documentación y pruebas automatizadas. No agrega dependencias ni modifica el SDL de producción ni los tipos de Codegen de producción.

## Fuera de alcance

- Implementar recorridos E2E de Playwright o migrar suites existentes.
- Cambiar reglas de negocio, rutas REST o SDL de producción.
- Cambiar el guard/lifecycle de Vitest existente salvo lo necesario para demostrar que permanece efectivo.
- Ejecutar reset, seed o preparación de bases durante este cambio de especificación.
