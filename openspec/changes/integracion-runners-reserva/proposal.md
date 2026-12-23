## Why

La infraestructura de reserva exclusiva ya dispone de mecanismos
compartidos de admisión, conexiones, supervisión y cierre.

Falta acordar su integración con las baterías generales exigidas
por la consigna y solicitadas por C.

## What Changes

- Integrar las selecciones reservadas expresamente autorizadas
  con los mecanismos generales de ejecución.
- Conservar los casos existentes sin omisiones ni duplicaciones.
- Mantener npm test ejecutable sin depender de Docker.
- Reutilizar los mecanismos de aislamiento y cierre existentes.

## Impact

El alcance se limita a la infraestructura de ejecución de testing.

No se modifican los casos específicos de seguridad de C, sus
aserciones, hooks ni recursos propios. No se modifica el esquema
GraphQL, la aplicación productiva ni Playwright.

La aprobación de este cambio no autoriza por sí sola destinos,
perfiles ni selecciones operativas pendientes.
