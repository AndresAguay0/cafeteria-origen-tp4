## Diseño

Conservar los comandos públicos npm test y npm run test:seguridad,
reutilizando los runners y la infraestructura reservada existentes.

Identificar las selecciones efectivas de cada batería y distinguir
los recorridos reservados de las delegaciones históricas.

Cada selección deberá contar con su aprobación previa, modo
efectivo y condiciones de aislamiento. No se permitirá ejecutar
una selección reservada mediante el recorrido histórico como
alternativa ante un rechazo.

Mantener Vitest aislado de PostgreSQL y Docker. npm test deberá
conservar su compatibilidad con un entorno local de testing,
conforme a la consigna y la decisión 56.

La ejecución operativa quedará bloqueada cuando falte acreditar
el perfil, destino, inventario o autorización correspondientes.

Reutilizar el supervisor, la admisión y el cierre existentes.
No incorporar perfiles nuevos ni modificar las suites de C.

La integración concreta de sus selecciones dependerá de los
inventarios efectivos que entregue C.

## Activación de la batería funcional local

- Conservar el inventario funcional aprobado en
  scripts/testing/inventario-funcional-aprobado.json.
- Mantener las delegaciones históricas expresamente autorizadas,
  con sus modos y casos existentes.
- Ejecutar CA-19 y CA-20 de pedidos mediante la reserva exclusiva,
  sin omitir ni duplicar los casos históricos.
- Completar la composición operativa del perfil local ya definido
  en reserva-exclusiva-testing, reutilizando la infraestructura
  de admisión, supervisión, conexiones y cierre existente.
- Utilizar exclusivamente PostgreSQL privado conforme a la
  decisión 56 y base-testing.
- Mantener Vitest independiente de PostgreSQL y Docker.
- No modificar las aserciones funcionales, las suites de C,
  las pruebas de frontend ni los recorridos Playwright.
- No habilitar ejecuciones reales hasta acreditar sus precondiciones.
