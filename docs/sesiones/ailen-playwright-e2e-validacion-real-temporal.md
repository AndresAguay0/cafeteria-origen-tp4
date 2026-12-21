# Playwright E2E — Validación real de los recorridos

Fecha: 21/12/2026.

## Integración temporal

Rama: test/integracion-playwright-carrito.
Merge local: 8b67edb.
Playwright: 5ae0159.
Frontend carrito y pedidos: 58186bf.

La integración se realizó coordinadamente con D,
sin modificar dev ni las ramas originales.

## Entorno

Windows, PostgreSQL 16.16, base exclusiva origen_test,
usuario origen_test_app, host 127.0.0.1, puerto 5432.
Servidor HTTP propio en el puerto 45001.
Chromium y Playwright reales.
Sin Docker y sin otras aplicaciones conectadas.

La reserva se habilitó temporalmente solo para los
dos archivos autorizados.

## Verificaciones previas

- Typecheck: aprobado.
- Codegen check: aprobado.
- OpenSpec estricto: aprobado.
- Primera ejecución Vitest: 829/831.
- Repetición aislada de limpieza: 27/27.
- Vitest con dos trabajadores: 831/831.
- Supervisor real de lectura: salida 0.

## Recorridos reales

| Comando | Resultado |
| --- | --- |
| npm run test:e2e -- cliente.e2e.ts | Salida 0 |
| npm run test:e2e -- barra.e2e.ts | Salida 0 |
| npm run test:e2e -- cliente.e2e.ts barra.e2e.ts | Salida 0 |
| npm run test:e2e -- barra.e2e.ts cliente.e2e.ts | Salida 0 |

Cuatro invocaciones satisfactorias, seis casos ejecutados.

## Cierre

- Sin marca pendiente de ejecución.
- Sin listener en el puerto 45001.
- Cero conexiones adicionales en origen_test.
- Reserva restaurada a undefined.
- Sin credenciales ni tokens publicados.

La evidencia funcional corresponde a la integración
temporal. Queda pendiente la revisión final sobre dev,
la regresión completa y la validación Docker.
