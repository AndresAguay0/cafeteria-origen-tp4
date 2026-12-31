## Motivación

Las pruebas de Node y Vitest no demuestran que una persona pueda enviar un pedido y que la barra pueda completarlo en un navegador real. El diseño de `infra-testing` excluye expresamente Playwright. Esta propuesta independiente cubre esa parte de la consigna bajo la decisión 56.

## Cambios propuestos

- Incorporar en una fase posterior `npm run test:e2e` con Playwright para dos recorridos autónomos, uno de compra pública y otro de atención por BARISTA.
- Ejecutar la aplicación, GraphQL y PostgreSQL reales en testing exclusivo. Antes de cada caso se validará el destino y se exigirá éxito de reset y seed.
- Separar descubrimiento, procesos, sesiones y evidencias de los comandos habituales. Documentar Windows con Git Bash o PowerShell. Conservar operativo `docker compose up -d --build`. Ejecutar Chromium dentro de Docker queda como opción sujeta a aprobación del equipo.

## Capacidades

### Capacidades nuevas

- `playwright-e2e` verifica desde el navegador la creación y el avance de pedidos con datos reproducibles.

### Capacidades modificadas

Ninguna. Se consumen los contratos de testing y negocio sin ampliar sus permisos.

## Impacto

La implementación futura requerirá aprobación de la dependencia de desarrollo, navegador, configuración TypeScript, script npm, pruebas y guía de ejecución. Las pruebas de infraestructura sin conexión pueden comenzar tras aprobar la spec y las herramientas necesarias. La integración real requiere `base-testing` autorizado y los recorridos completos requieren además el frontend GraphQL integrado. El bloqueo cubre solo ejecuciones E2E participantes. Se reserva la base en exclusiva y se compara la regresión con la línea documentada, incluido el fallo de ping CA-22 en Windows. Quedan fuera la migración de pantallas, cambios al SDL de producción, cambios al Compose habitual y la incorporación de E2E a las suites generales. Esta entrega se limita a planificación para revisión humana.
