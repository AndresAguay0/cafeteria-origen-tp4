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

### Custodia y acreditación del perfil local

Ailén, integrante E y responsable de infraestructura de testing, asume la
custodia de una instancia PostgreSQL privada y exclusiva en su propia
computadora. Le corresponde custodiar las credenciales de escritura y el
registro persistente del destino, emitir la constancia operativa y autorizar
la recuperación de una marca retenida. Esta autorización de custodia se
documenta para revisión mediante PR. La acreditación de una instancia
concreta sigue pendiente.

Antes de conectar, el adaptador local debe contrastar una constancia vigente
de Ailén con la evidencia del host. La constancia identifica el servicio, la
instancia canónica y la base `origen_test`, el listener `127.0.0.1` con puerto
explícito, el ámbito supervisado y la política de acceso de escritura. La
evidencia debe confirmar que el servicio observado corresponde a esa instancia
y escucha solo en loopback, que el aprovisionamiento dejó preparado el
esquema de `base-testing` y que el acceso sigue restringido a los participantes
admitidos. La instancia es exclusiva de testing, sin bases de negocio ni
escritores ajenos durante la reserva. La constancia carece de credenciales y
el adaptador rechaza evidencia ausente, vencida o contradictoria antes de
conectar o cargar la suite. Una vez admitido el perfil, las guardas existentes
comprueban el destino efectivo, la identidad y los privilegios de
`origen_test_app` en cada conexión que opera. Ante pérdida observable de las
garantías, se revoca la acreditación y se bloquean las operaciones afectadas.

El ámbito supervisado abarca CA-19 y CA-20 de pedidos en `NODE_ENV=test`,
desde la admisión hasta el cierre confirmado. Incluye la sesión de control,
el participante acreditado, sus descendientes, listeners, pools, clientes y
backends registrados, así como las operaciones de preparación, petición,
persistencia y limpieza. Las delegaciones históricas conservan sus casos y
modos fuera de ese recorrido, sin escribir en el destino mientras esté
reservado.

El recorrido reutiliza el registro persistente por instancia y base, bajo
custodia de Ailén y compartido entre invocaciones al mismo destino, el
bloqueo de sesión y el supervisor de cierre. El supervisor bloquea trabajo
nuevo, confirma el drenaje de los recursos y la ausencia de actividad con
visibilidad completa, libera el bloqueo, confirma el cierre de la sesión de
control y retira atómicamente la revisión propia de la marca.

Ante un cierre o una escritura inciertos, se conserva la marca y se bloquean
nuevas admisiones. La recuperación usa el supervisor existente y requiere
una orden autorizada por Ailén para la marca y revisión exactas, junto con
evidencia de cierre de recursos y sesión, resolución de residuos y ausencia
de actividad con visibilidad completa, o descarte confirmado del destino.
El supervisor retira la marca solo tras verificar la autorización y la
evidencia correspondientes.

### Adaptación del perfil local para Linux

Seleccionar el adaptador por el sistema operativo del runtime de Node.
En Ubuntu WSL2, Node y PostgreSQL se ejecutan dentro de la misma distribución
con systemd. El camino Windows conserva PowerShell y su supervisión actual.
Ambos entregan evidencia al mismo inventario local y reutilizan la admisión,
el canal de acreditación, la sesión de control, el registro y el supervisor.

- Contrastar la constancia vigente de Ailén con la unidad activa de systemd,
  la identidad del proceso de PostgreSQL 16 (PID y tiempo de inicio) y el
  directorio de datos canónico. Verificar que ese proceso sirve el endpoint
  `127.0.0.1` y el puerto explícito acreditados, con escucha solo en loopback.
  Acreditar el esquema preparado y la restricción efectiva de escritores,
  incluyendo sockets Unix y posibles reenvíos desde Windows. Mantener las
  comprobaciones de base, usuario y privilegios efectivos por conexión.
- Mantener la constancia y el registro en rutas absolutas y canónicas del
  sistema de archivos nativo de Linux, fuera del checkout y bajo custodia de
  Ailén, con propietario y permisos verificados. Las claves quedan fuera de
  esos artefactos. Las invocaciones desde cualquier checkout o alias usan el
  mismo registro por instancia y base, incluso después de reiniciar WSL.
- Acreditar antes del arranque un ámbito de procesos controlado por systemd
  mediante cgroups para el tramo reservado y para la delegación histórica
  autorizada. El observador debe poder identificar procesos por PID e inicio,
  contener a los descendientes durante todo el recorrido e informar pérdida
  de cobertura. El cierre del hijo directo o un listado puntual vacío no
  acredita el cierre del ámbito. Los participantes no reciben control del
  ámbito ni acceso de escritura al registro.
- Usar la evidencia Linux en el supervisor existente. Durante la reserva,
  bloquear trabajo nuevo y confirmar el cierre de procesos y descendientes,
  listeners, pools, clientes y backends con visibilidad completa antes de
  liberar el bloqueo, confirmar el cierre de la sesión de control y retirar
  atómicamente la revisión propia. La delegación histórica conserva su marca
  mientras se ejecuta y exige cierre confirmado para retirarla. Ante pérdida
  de garantías o cierre incierto se aplican la retención y la recuperación
  autorizada definidas para el perfil local.

## Validación funcional completa en Docker

- Reutilizar `docker-compose.reserva-piloto.yml` y la entrada
  `--pedidos-ca19-ca20` para la selección reservada existente en
  `NODE_ENV=test`. Exigir la constancia vigente para esa selección, la
  acreditación efectiva del daemon y del proyecto, y el registro privado
  del host. Conservar el aprovisionamiento descartable, la comprobación
  del destino y rol efectivos, el cierre supervisado y la recuperación
  autorizada de `reserva-exclusiva-testing`.
- Tras confirmar el cierre reservado, delegar el complemento de
  `scripts/testing/inventario-funcional-aprobado.json` en una ejecución
  efímera de `app-test` del `docker-compose.test.yml` existente, con
  `NODE_ENV=test` explícito. Usar un proyecto y volumen de testing propios
  para la validación, distintos de los del piloto y desarrollo, con el
  esquema preparado, la base `origen_test` y el rol `origen_test_app`
  verificados según la decisión 56 y `base-testing`. Acreditar el acceso
  restringido y la ausencia de escritores ajenos. Mantener el servicio
  HTTP persistente detenido y ejecutar sin publicar puertos. Conservar
  la selección Node serial y excluir solo el grupo `Pedidos reservados`.
  Las invocaciones hijas de la regresión de limpieza forman parte de esa
  prueba y conservan sus filtros y aserciones.
- Ejecutar `test:vitest` con sus guardas en un contenedor separado, sin
  credenciales, acceso al daemon ni red hacia PostgreSQL. Proveer los
  archivos versionados que leen las pruebas, incluidos el manifiesto del
  piloto, sus Dockerfiles y sus `.dockerignore`, ausentes en la imagen
  habitual. Usar artefactos de la misma revisión en los tres tramos.
- Acordar con D la aceptación del resultado conjunto como evidencia
  funcional en Docker. Registrar revisión, entorno, selecciones,
  resultados y cierre. La autorización del piloto de pedidos cubre solo
  CA-19 y CA-20. La delegación histórica y su destino requieren aprobación
  y acreditación propias. Se conserva la entrada local de `npm test`.
