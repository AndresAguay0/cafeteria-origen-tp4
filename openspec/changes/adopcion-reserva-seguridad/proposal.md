# Adopción de la reserva para pruebas de seguridad

## Por qué

Los consumidores de C necesitan ejecutar casos HTTP de seguridad con recursos propios y cierre verificable. La entrada reservada actual admite catálogo y pedidos, mientras que las suites históricas de seguridad cargan hooks y dependencias adicionales.

## Qué cambia

- Incorporar admisiones explícitas e independientes para falla 30, CSRF TP4 y CSRF de cookies. Acreditar el participante y su selección antes de cargar el grafo de la suite.
- Reutilizar el destino privado de la decisión 56, la reserva persistente, el proveedor de conexiones, el transporte HTTP privado y el supervisor de cierre. Conservar el contrato de la fixture de usuario y exigir drenaje HTTP antes de retirar sus sesiones y su fila.
- Definir la verificación aislada y la acreditación operativa de las interfaces de E mediante un recorrido controlado, específico y autorizado que pueda ejecutarse antes de que C implemente sus casos. La entrega incluye el contrato de preparación, persistencia, limpieza y evidencia. Los consumidores reales se validan después, por selección.

## Capacidades

### Capacidades nuevas

Ninguna.

### Capacidades modificadas

- `reserva-exclusiva-testing` incorpora la admisión, el ciclo de vida y la verificación de las selecciones de seguridad. El contrato previo está en el change homónimo. Los contratos de los consumidores y de la fixture se referencian desde el diseño.

## Impacto

E mantiene la entrada, las guardas, el transporte y el cierre. C mantiene los casos, auxiliares, agentes, aserciones y la limpieza específica de sus recursos. Una vez aprobada e integrada esta especificación, E puede desarrollar las adaptaciones sobre `feat/infra-reserva-compartida-impl` y presentar la infraestructura completa para C a revisión e integración conjunta. La revisión de todos sus mecanismos y la integración preceden a la acreditación operativa.

El alcance se limita a infraestructura de testing y su documentación. Quedan fuera producción, SDL, dependencias, frontend, retiro del GET CSRF, Playwright, adaptación de los casos de C y habilitación de runners generales. Catálogo, pedidos, migración funcional, falla 30 y los recorridos CSRF conservan autorizaciones independientes.
