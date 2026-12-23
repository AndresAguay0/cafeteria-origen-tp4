## Why

La migración funcional del TP4 requiere siete casos complementarios GraphQL.
La infraestructura de reserva exclusiva integrada mediante los PR #195 y
#196 acredita consumidores específicos, pero no habilita automáticamente
esta nueva selección.

La preparación de los casos identificó además una incompatibilidad entre
la fachada de conexiones reservadas y las comprobaciones de destino
exigidas por el auxiliar de usuarios exclusivos.

Es necesario acreditar la integración operativa antes de ejecutar los casos.

## What Changes

- Incorporar una selección reservada específica para CA-1 a CA-7 de
  migracion-tests-funcionales-tp4.
- Reutilizar el supervisor, las guardas y los transportes reservados.
- Acreditar la preparación del catálogo y las mesas de referencia.
- Habilitar usuarios exclusivos y sesiones propias sin debilitar sus guardas.
- Conectar los casos a un servidor GraphQL HTTP privado.
- Acreditar la propiedad, persistencia y limpieza individual de los pedidos.
- Verificar la adopción mediante regresiones aisladas y una ejecución
  operativa posteriormente autorizada.
- Acordar la integración al runner sin habilitar selecciones incompatibles.

## Impact

- Capacidad afectada: migracion-tests-funcionales-tp4.
- Infraestructura relacionada: reserva-exclusiva-testing, base-testing,
  testing-infrastructure y adopcion-reserva-limpieza-pedidos.
- Código afectado: participante reservado, adaptadores de testing,
  auxiliares pertinentes y suite funcional complementaria.

No se modifica la API, el SDL, los resolvers ni el comportamiento productivo.
No se retiran pruebas REST ni se modifica la cobertura de seguridad.
No se autoriza reset, seed, restauración destructiva ni ejecución general.

La incorporación a runners existentes y cualquier modificación de
contratos compartidos requieren revisión y acuerdo explícitos.
