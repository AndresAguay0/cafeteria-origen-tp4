# PostgreSQL aislado para base-testing

`npm run test:db` ejecuta CA-5 en modo de solo lectura. Con
`TEST_BASE_TESTING_RESET_SEED=1` ejecuta además CA-6 a CA-11, en otro proceso y
solo si CA-5 terminó correctamente. **La segunda fase borra datos y reinicia
secuencias.** Usá exclusivamente una base descartable. Ejecutá los recorridos
de a uno, sin otros clientes, E2E ni sesiones de aplicación activas. No hay
aislamiento entre dos recorridos simultáneos sobre la misma base.

Usá Node 22 (desde 22.22.2), dependencias instaladas con `npm ci` y PostgreSQL
16. Ejecutá los comandos desde la raíz en una terminal exclusiva. Los ejemplos
usan PowerShell. Las claves se inyectan en el entorno desde un gestor de secretos.
No las pongas en el repositorio, en argumentos, en capturas ni en salidas de
`docker compose config` o `docker inspect`. Usá valores distintos de desarrollo
y producción. Cerrá la terminal al terminar.

## Configuración

El comando valida el entorno completo antes de lanzar cualquier suite, incluso
en modo de lectura. El servidor comparte la misma validación.

| Uso | Variable local | Variable del host para Compose |
|---|---|---|
| Clave de origen_test_app | `DB_PASSWORD` | `TEST_DB_PASSWORD` |
| Clave del administrador | Solicitud interactiva de psql | `TEST_DB_ADMIN_PASSWORD` |
| Token exclusivo de testing | `TEST_RESET_TOKEN` | `TEST_RESET_TOKEN` |
| Secreto de sesión independiente del token | `SESSION_SECRET` | `TEST_SESSION_SECRET` |
| Clave de testing_cliente | `TEST_CLIENT_PASSWORD` | `TEST_CLIENT_PASSWORD` |
| Clave de testing_barista | `TEST_BARISTA_PASSWORD` | `TEST_BARISTA_PASSWORD` |

Generá el token con 32 bytes aleatorios codificados en 64 caracteres
hexadecimales. Usá claves distintas para administrador y aplicación. La app
recibe solo las credenciales del rol limitado. Elegí claves de seed compatibles
con bcrypt (hasta 72 bytes UTF-8). No uses el administrador en `DB_USER`.

### Generación de secretos

Para generar secretos exclusivos de testing, se puede utilizar el módulo
criptográfico de Node.js desde PowerShell:

```powershell
$env:SESSION_SECRET = node -p 'require("node:crypto").randomBytes(48).toString("hex")'
$env:TEST_RESET_TOKEN = node -p 'require("node:crypto").randomBytes(32).toString("hex")'
$env:TEST_CLIENT_PASSWORD = node -p 'require("node:crypto").randomBytes(24).toString("hex")'
$env:TEST_BARISTA_PASSWORD = node -p 'require("node:crypto").randomBytes(24).toString("hex")'
```

Para Docker, utilizar TEST_SESSION_SECRET en lugar de SESSION_SECRET.
Las credenciales administrativas y de aplicación deben ser independientes.
Si la base ya está preparada, utilizar la contraseña existente del rol
dedicado.

### Disponibilidad de las mutaciones de testing

Las mutaciones `resetear` y `sembrar` únicamente se incorporan al esquema
del servidor de pruebas iniciado con `NODE_ENV=test` y configuración válida.
No forman parte del SDL ni de los tipos generados de producción.

Ambas operaciones requieren autorización mediante el encabezado
`X-Test-Token`. Antes de cada recorrido E2E se deberá ejecutar `resetear`
y luego `sembrar`, comprobando que ambas operaciones respondan `true`.
Los recorridos deberán ejecutarse secuencialmente, sin compartir la base
con otras pruebas o sesiones activas.

## PostgreSQL local sin Docker

Si Ailén ya tiene la base preparada, omití la creación y pasá directamente a
las comprobaciones. Para una instalación nueva usá una **instancia exclusiva**
en loopback, sin bases de negocio. El ejemplo usa el puerto 55432. Sustituilo
por el puerto real de esa instancia y comprobá el destino antes de continuar.

```powershell
$env:NODE_ENV = 'test'
$env:DB_HOST = '127.0.0.1'
$env:DB_PORT = '55432'
$env:DB_NAME = 'origen_test'
$env:DB_USER = 'origen_test_app'
```

Con las variables anteriores y los secretos locales cargados, un administrador
prepara la base una sola vez. Primero inspeccioná las bases y roles del clúster.
No continúes si el destino es compartido, ya existe el rol o hay datos previos.

```powershell
psql -X -W -h 127.0.0.1 -p $env:DB_PORT -U postgres -d postgres -c '\l' -c '\du'
```

Solo para esa instancia nueva, ejecutá los siguientes comandos. El script
requiere psql 16, lee `DB_PASSWORD` del entorno y se detiene si la base no
es la autorizada, hay otras bases de usuario, el rol ya existe o el esquema
public contiene relaciones. No uses registro de sentencias con claves en claro.

```powershell
createdb -W -h 127.0.0.1 -p $env:DB_PORT -U postgres origen_test
if ($LASTEXITCODE -ne 0) { throw 'No se creó la base de testing' }
psql -X -W -h 127.0.0.1 -p $env:DB_PORT -U postgres -d origen_test -f docker/testing/preparar.sql
if ($LASTEXITCODE -ne 0) { throw 'Falló la preparación administrativa' }
```

El administrador conserva la base. El rol de la aplicación solo recibe
conexión y creación de tablas temporales en origen_test, uso del esquema
y propiedad de las cinco tablas y sus secuencias. TEMPORARY es necesario
para los fixtures funcionales que utilizan CREATE TEMP TABLE. No se
concede CREATE sobre la base ni el esquema public. La propiedad permite
reiniciar las identidades. No se ejecuta el bootstrap de desarrollo.

Revisá como administrador los permisos efectivos, membresías y ACL de otras
bases, incluido cualquier permiso heredado de PUBLIC. CA-5 no inspecciona los
objetos internos de otras bases. Si no podés garantizar el aislamiento, usá
otra instancia. Repetí la revisión si cambia el clúster.

### Comprobaciones locales

```powershell
$env:TEST_BASE_TESTING_RESET_SEED = '0'
npm run test:db
```

Esperá CA-5 aprobado y salida 0. Para ejecutar también la fase destructiva en
la base dedicada, habilitala solo durante la invocación.

```powershell
try {
  $env:TEST_BASE_TESTING_RESET_SEED = '1'
  npm run test:db
  if ($LASTEXITCODE -ne 0) { throw 'Falló la integración' }
} finally {
  $env:TEST_BASE_TESTING_RESET_SEED = '0'
}
```

La selección de CA-5 la controla el comando. No hace falta exportar
`TEST_BASE_TESTING_INTEGRATION`. La integración usa Apollo dentro de su proceso
y no necesita un servidor escuchando. Verificá CA-5 y los seis subtests de
reset/seed sin omisiones y salida 0. Los fallos inyectados pueden producir
mensajes genéricos de error interno.

### Batería funcional con reserva local

En el host Windows de Ailén, `ORIGEN_RESERVA_LOCAL` indica la ruta absoluta
de la constancia emitida bajo su cuenta para el recorrido `pedidos-ca19-ca20`.
La constancia y el directorio existente del registro son privados, están en
discos locales fuera del checkout y permanecen bajo esa custodia. El registro
es común a todas las invocaciones sobre la misma instancia y base.

La constancia JSON identifica `servicio` (nombre del servicio de Windows),
`instancia` (ruta canónica del directorio de datos, en minúsculas), `base`
(`origen_test`), `puerto`, `ambito` (`pedidos-ca19-ca20`), `registro` (ruta
absoluta) y `vigenteHasta` (fecha y hora ISO con zona). Incluye
`esquemaPreparado` y `accesoRestringido` con valor `true` cuando Ailén puede
acreditar el aprovisionamiento y la política de acceso. Las credenciales se
entregan por el entorno, con el destino explícito indicado arriba y
`SESSION_SECRET` configurado. La custodia y el inventario del servicio y sus
listeners se contrastan en el host antes de abrir una conexión de control.

Una vez acreditada la instancia, `npm test` ejecuta Vitest aislado y reserva
CA-19 y CA-20. Tras el cierre confirmado, delega los demás casos en Node e
incluye los cinco históricos de pedidos. La delegación también usa el
registro para impedir que otra ejecución admita el destino mientras se
ejecutan los casos históricos. Si queda una marca retenida, se
aplica la recuperación autorizada descrita en el diseño de
`integracion-runners-reserva`.

#### Precondiciones para Ubuntu WSL2 con systemd

- Ejecutar Node 22 y PostgreSQL 16 de Ubuntu en la misma distribución WSL2,
  con systemd como PID 1 y cgroups v2. La custodia prepara una unidad
  `postgresql@16-<cluster>.service` activa y un namespace de red exclusivo
  para la instancia y el runner, con `lo` levantada como única interfaz.
  El supervisor observa el ejecutable del postmaster, su PID e inicio,
  su cgroup y su directorio de datos en el filesystem nativo. El
  postmaster debe escuchar en `127.0.0.1` en el puerto declarado y tener
  deshabilitados los sockets Unix de PostgreSQL (`unix_socket_directories`
  vacío). Ailén verifica la ausencia de puentes, proxies y reenvíos desde
  Windows u otros namespaces y restringe el ingreso a los procesos
  acreditados.
- Preparar el esquema de `base-testing` en `origen_test`, con el rol
  `origen_test_app` y el acceso de escritura restringido a los
  participantes admitidos. Acreditar las reglas efectivas de PostgreSQL,
  la ausencia de bases de negocio y de escritores ajenos. Entregar por
  entorno `NODE_ENV=test`, `DB_HOST=127.0.0.1`, el `DB_PORT` explícito,
  `DB_NAME=origen_test`, `DB_USER=origen_test_app`, `DB_PASSWORD` y
  `SESSION_SECRET`. La constancia incluye las mismas claves del formato
  local, con la unidad systemd en `servicio`, la ruta canónica exacta del
  directorio de datos en `instancia` y dos números adicionales,
  `uidParticipante` y `gidParticipante`. Corresponden a una cuenta
  dedicada sin login, distinta de PostgreSQL, de root y de la cuenta
  que ejecuta Vitest.
- Usar rutas absolutas y canónicas en el ext4 nativo, fuera del checkout.
  La constancia indicada en `ORIGEN_RESERVA_LOCAL` pertenece a root y
  tiene modo `0600`. El valor de `registro` es
  `/var/lib/origen-testing/reservas`, con propietario root y modo
  `0700`. Los directorios padre pertenecen a root y excluyen escrituras
  de grupo u otros usuarios. Ailén custodia ambos artefactos. La misma
  ruta de registro se usa desde cualquier checkout y tras reiniciar WSL.
- Iniciar el `npm test` de la revisión aprobada desde el namespace
  privado mediante la elevación de la cuenta de custodia. Conservar
  `SUDO_UID` y `SUDO_GID` de esa cuenta sin privilegios. La cuenta debe
  poder ejecutar Vitest y escribir sus archivos temporales de prueba.
  La cuenta participante debe poder leer y ejecutar el checkout, Node
  y sus dependencias, con el grupo primario habilitado para ping local
  sin capacidades elevadas. Ailén comprueba que ambas cuentas carezcan
  de vías de delegación mediante systemd, Docker o la interoperabilidad
  de WSL. El supervisor requiere visibilidad de `/proc` y del árbol
  cgroup, además de `systemctl`, `systemd-run`, `busctl`, `ip`, `getent`,
  `setpriv` y `unshare` de Ubuntu.

El supervisor acredita dos ámbitos systemd bajo control exclusivo de root
antes de abrir la sesión de control. Los procesos de Node ingresan en su ámbito antes de
cargar las pruebas y bajan a la cuenta participante. Cada ámbito tiene un
límite de 15 minutos. Vitest conserva su selección y guardas, corre con la
cuenta de custodia sin privilegios en otra red de loopback y recibe el
entorno filtrado. Tras cerrar el ámbito histórico, el supervisor verifica
el catálogo con una sesión de control antes de retirar la marca.

Si queda una marca, Ailén debe autorizar la recuperación existente para
esa marca y revisión. Debe aportar evidencia de cese de recursos, cierre
de la sesión, resolución de residuos y ausencia de actividad con visibilidad
completa, o evidencia de descarte del destino. El reinicio de WSL conserva
la marca y la decisión de recuperación sigue sujeta a esa evidencia.

#### Acreditación operativa de CA-6 a CA-8 del 24/12/2026

- La revisión `b774ed22867c847ae71c0d3fc7e54301b3f4c6e3` se ejecutó en
  Ubuntu 24.04 WSL2 con systemd, cgroups v2, Node 22.24.0 y PostgreSQL
  16.16 privado. El registro operativo es
  `origen-npm-test-20261224T032954Z.log`.
- **CA-6.** `npm test` sin Docker terminó con código de salida 0. Node
  aprobó 304/304 pruebas y Vitest aprobó 2025/2025 en 115 archivos. Al
  cierre, el registro de reservas quedó vacío, con cero ámbitos systemd
  pendientes y cero conexiones PostgreSQL pendientes.
- **CA-7.** Las pruebas aisladas del runner respaldan el rechazo de
  evidencia insuficiente antes de abrir una conexión o cargar la suite
  afectada.
- **CA-8.** El fallo previo de CA-22 dejó una marca retenida. La
  recuperación se autorizó y se ejecutó mediante el supervisor, con
  descarte confirmado del destino de esa ejecución.
- El PR #234 corrigió el `PATH` del supervisor y del participante. El
  PR #235 adaptó la aserción de ping de CA-22 a Ubuntu. El ping se
  ejecutó dentro del namespace privado sin capacidades elevadas, con
  el ejecutable original del host.

## Docker aislado

Cargá las variables de la columna Compose en una terminal limpia. Usá el
proyecto `origen-testing` y únicamente el archivo de testing. No combines
archivos con el compose habitual. La imagen de PostgreSQL ejecuta el script
administrativo solo al inicializar un volumen vacío. Cambiar variables no rota
claves de un volumen existente. Ante un fallo de preparación, revisá el estado
con el administrador antes de reutilizarlo.

```powershell
docker compose -p origen-testing -f docker-compose.test.yml config --quiet
docker compose -p origen-testing -f docker-compose.test.yml up -d --build --wait
docker compose -p origen-testing -f docker-compose.test.yml ps
docker network inspect origen-testing_red_test --format '{{range .Containers}}{{println .Name}}{{end}}'
docker volume inspect origen-testing_datos_test --format '{{.Name}}'
```

Comprobá que la red solo contenga app-test y db-test. La base no debe tener
un puerto publicado. HTTP debe responder en `http://127.0.0.1:3107/api/salud`
(o el puerto de `TEST_HTTP_PORT`). Dentro de la red, la aplicación usa
`db-test:5432`, `origen_test` y `origen_test_app`. Revisá por separado que
el compose habitual conserve sus servicios, volumen y red.

Para evitar tráfico HTTP durante las pruebas, detené solo app-test y usá
contenedores efímeros con la misma configuración, sin publicar sus puertos.
El segundo comando de integración **borra datos** y requiere que la comprobación
anterior haya pasado.

```powershell
docker compose -p origen-testing -f docker-compose.test.yml stop app-test
docker compose -p origen-testing -f docker-compose.test.yml run --rm --no-deps app-test npm run test:db
if ($LASTEXITCODE -ne 0) { throw 'Falló CA-5' }
docker compose -p origen-testing -f docker-compose.test.yml run --rm --no-deps -e TEST_BASE_TESTING_RESET_SEED=1 app-test npm run test:db
```

Para cerrar el entorno conservando el volumen de testing, ejecutá
`docker compose -p origen-testing -f docker-compose.test.yml down`.

### Piloto reservado de catálogo en Ubuntu WSL 2

Desde la raíz del repositorio, con las dependencias Node instaladas y el
contexto de Docker Desktop autorizado, ejecutá:

```bash
node --import tsx scripts/testing/entrada-piloto-docker.ts "$HOME/.config/origen/piloto-autoridad.json" "$HOME/.local/state/origen/piloto-reservas"
```

La autoridad acordada entrega la constancia JSON del acceso al daemon y a
las credenciales. Guardala fuera del checkout, con modo `0600` y bajo la
cuenta que ejecuta el piloto. La constancia contiene:

- `contexto`, `daemonId` y `endpoint` obtenidos del contexto autorizado.
  El endpoint debe ser el socket Unix local de Docker Desktop en WSL.
- `uidSocket` y `gidSocket` numéricos del socket efectivo.
- `custodios` como lista de cuentas autorizadas, `referencia` al acuerdo que
  acredita el alcance, y `vigenteHasta` como fecha ISO con zona horaria.
- `alcance` con el valor `custodia-daemon-y-credenciales`.

El archivo no contiene contraseñas ni sustituye la comprobación del daemon,
del socket y del proyecto. El directorio del registro debe existir en el
filesystem Linux local, fuera del checkout, con modo `0700`. El piloto
genera sus propias credenciales y selecciona únicamente
«CA-1: devuelve variedades distintas con descripción». Si el cierre queda
incierto, el registro y el proyecto quedan disponibles para la recuperación
autorizada.

### Piloto reservado de pedidos en Ubuntu WSL 2

Usá el mismo registro privado del piloto y una constancia de custodia específica
para CA-19 y CA-20. La constancia conserva los campos y permisos anteriores,
incluye la referencia a la aprobación de A y C y lleva `"seleccion": "CA-19,CA-20"`.

```bash
node --import tsx scripts/testing/entrada-piloto-docker.ts "$HOME/.config/origen/piloto-autoridad-pedidos.json" "$HOME/.local/state/origen/piloto-reservas" --pedidos-ca19-ca20
```

El participante inserta el Muffin de chocolate activo mediante la conexión de preparación reservada y retira esa fila por ID y atributos al finalizar. Los helpers REST usan listeners efímeros en `127.0.0.1` dentro del contenedor privado.
La confirmación de cierre cubre listeners, pools, procesos y backends de PostgreSQL. Ante incertidumbre, se aplica el procedimiento de recuperación del piloto. La validación operativa de CA-19 y CA-20 se completó exitosamente el 2026-12-22 en Docker Desktop con Ubuntu WSL 2, sobre el commit `05eb5e6`. El piloto finalizó con código de salida 0, eliminó sus recursos privados y dejó vacío el registro persistente, conservando los contenedores, redes y volúmenes ajenos.

Esta acreditación corresponde exclusivamente a la selección autorizada de CA-19 y CA-20. No habilita automáticamente otros consumidores, la falla 30 ni las ejecuciones generales contra PostgreSQL.

### Validación funcional completa en Docker (CA-5 de integracion-runners-reserva)

Antes de ejecutar los tres tramos, acordá con D la aceptación del resultado
conjunto y acreditá por separado los dos destinos Docker. Usá un checkout
limpio de la misma revisión para el piloto, la imagen de `app-test` y Vitest.
Registrá el SHA, el daemon y contexto autorizados, las referencias a las
autorizaciones, el proyecto, el volumen y la identidad de la imagen.

1. Ejecutá el [piloto reservado de pedidos](#piloto-reservado-de-pedidos-en-ubuntu-wsl-2)
   con su constancia vigente, el registro privado del host y
   `--pedidos-ca19-ca20`. El participante exige CA-19 y CA-20, con los
   subcasos sin mesa y sin cliente. Continuá tras la salida 0 y el cierre
   supervisado, incluido el descarte confirmado del proyecto del piloto.
   Ante retención, conservá el registro y aplicá la recuperación autorizada
   del piloto.

2. Para el histórico, usá un proyecto y un volumen de testing propios y
   distintos de los del piloto y de desarrollo. En WSL, asigná a
   `proyecto` el nombre de ese proyecto acreditado y cargá las variables
   de Compose mediante el canal autorizado. Verificá acceso restringido,
   ausencia de escritores ajenos, esquema preparado y ausencia de
   puertos publicados. Mantené `app-test` persistente detenido. Prepará
   únicamente la base y construí la imagen de la revisión acordada.

   ```bash
   docker compose -p "$proyecto" -f docker-compose.test.yml stop app-test
   docker compose -p "$proyecto" -f docker-compose.test.yml up -d --wait db-test
   docker compose -p "$proyecto" -f docker-compose.test.yml build app-test
   imagen=$(docker image inspect --format '{{.Id}}' "${proyecto}-app-test")
   ```

   Contrastá la red y el volumen efectivos con la acreditación. En un
   único contenedor efímero, el control de solo lectura verifica la
   identidad y los privilegios de `origen_test` y `origen_test_app` antes
   de iniciar Node.

   ```bash
   docker compose -p "$proyecto" -f docker-compose.test.yml run --rm --no-deps \
     -e NODE_ENV=test -e TEST_BASE_TESTING_RESET_SEED=0 app-test \
     sh -ec 'npm run test:db && npm run test:node:docker'
   ```

   El complemento se ejecuta en serie, excluye el grupo `Pedidos reservados`
   y exige los cinco casos históricos de pedidos. La regresión de limpieza
   conserva sus procesos hijos. Registrá la salida y confirmá que el
   contenedor efímero se retiró. Cerrá el proyecto propio con
   `docker compose -p "$proyecto" -f docker-compose.test.yml down`, que
   conserva el volumen.

3. Ejecutá la selección habitual de Vitest una vez sobre el ID de imagen
   registrado. El contenedor carece de red, montajes y credenciales de
   PostgreSQL o Docker. La imagen incluye los archivos versionados que
   las pruebas leen y conserva las guardas de Vitest.

   ```bash
   docker run --rm --network none --no-healthcheck -e NODE_ENV=test "$imagen" npm run test:vitest
   ```

Registrá los casos, los códigos de salida y el cierre de los tres tramos.
Una selección incompleta o duplicada, un fallo o un cierre incierto impide
acreditar el resultado conjunto. El registro del 23/12/2026 acredita los
tres tramos de CA-5 sobre la revisión `d7829a6`.
[Resultado de la validación funcional Docker](#resultado-de-la-validación-funcional-docker--23122026).

### Validación operativa del recorrido de seguridad de E
Fecha: 23/12/2026.
Revisión integrada: 0077dad81e13bef8a4164d5a994c8f6ebafc673e (PR #209).
Perfil: Docker, ejecutado desde WSL2.
Destino: PostgreSQL privado y exclusivo del piloto.
Autorización: custodia exclusiva y ventana autorizada por el equipo.
Selección: scripts/testing/recorrido-seguridad-e.ts.
Bloque: recorrido-seguridad-e.
Capacidad: sesion-cookies.
Criterio: CA-24 del recorrido operativo de E.

Resultados:

Admisión: confirmada.
Bootstrap: código de salida 0.
CA-24: aprobado.
Cierre del supervisor: liberada.
Código de salida del lanzador: 0.

Incidencias resueltas:

PR #208: corrección del contexto de construcción Docker.
PR #209: corrección de la URL entregada a Supertest.
Recuperación autorizada del piloto anterior, con
descarte del destino privado y retiro de la marca
mediante el supervisor existente.

La evidencia corresponde exclusivamente al recorrido
operativo de E. No acredita la ejecución de las suites
de seguridad correspondientes al integrante C.

### Integración y entrega de interfaces de seguridad
La infraestructura compartida de E fue revisada,
aprobada e integrada mediante el PR #204, con
evidencia TDD RED/GREEN y regresiones aisladas.

Las correcciones operativas posteriores fueron
integradas mediante los PR #208 y #209.

El 23/12/2026 se comunicó a C la disponibilidad
de las interfaces compartidas y el resultado
exitoso de la validación operativa de E.

La activación de los consumidores de C queda
sujeta a sus selecciones y precondiciones
específicas. Su implementación y validación
no forman parte de esta acreditación.

Queda pendiente confirmar con C la recepción
y compatibilidad de las interfaces entregadas.

### Validaciones locales de integración — 23/12/2026

- Entorno: Windows, Node 22 y PostgreSQL 16 privado de testing.
- Revisión c17237c: Vitest, 2005/2005 pruebas aprobadas.
- Node Test Runner: 301 pruebas aprobadas y 3 fallidas.
- CA-22 de administración: incompatibilidad del comando ping con Windows.
- CA-1 y CA-3 de limpieza de pedidos: corrección integrada mediante PR #224, con 108 regresiones aisladas aprobadas en ese corte.
- Revisión d7148c6: Playwright, ambos recorridos existentes aprobados, salida 0 y sin marca de bloqueo pendiente.
- Revisión d7148c6: checklist de seguridad, 37/37 controles críticos aprobados, 3 recomendaciones pendientes y salida 0.

Las validaciones funcionales posteriores se registraron por perfil. La
corrida Docker `d7829a6` cubrió el piloto de pedidos, el complemento
histórico de Node y Vitest aislado. La corrida Linux `b774ed2` acreditó
`npm test` sin Docker. La batería integral de seguridad y las selecciones
operativas de falla 30, CSRF TP4 y cookies de C siguen pendientes de sus
propias precondiciones y autorizaciones.
[CA-5 en Docker](#resultado-de-la-validación-funcional-docker--23122026) ·
[CA-6 a CA-8 en Linux](#acreditación-operativa-de-ca-6-a-ca-8-del-24122026).

### Batería de seguridad en el perfil Docker privado

Fabricio confirmó el uso del perfil existente para el complemento histórico
de seguridad y el uso del observador de Apollo para el drenaje de falla 30.
Cada ejecución requiere una revisión aprobada y limpia, custodia, destino
privado y ventanas acreditadas por el equipo según CA-26.

1. Desde Ubuntu WSL2, con Node 22 y el usuario custodio sin privilegios de
   root, preparar fuera del checkout un directorio para las constancias
   y el registro persistente existente del perfil, privado y con modo
   `0700`. Usar rutas absolutas y canónicas del sistema de archivos de
   Linux.
2. Colocar en el directorio seis constancias vigentes e independientes de
   modo `0600`, propiedad del custodio. Usar el formato de autoridad del
   piloto con `contexto`, `daemonId`, `endpoint`, `uidSocket`,
   `gidSocket`, `referencia`, `custodios`, `vigenteHasta`,
   `alcance: "custodia-daemon-y-credenciales"` y el objeto `seleccion`.
   Cada selección lleva `cambio`, `archivo`, `bloque`, `capacidades`
   (un elemento), `revision` (SHA completo de `HEAD`) y `perfil`.
   Los seis archivos comparten daemon, endpoint, propietario y grupo del
   socket, revisión y perfil. Las constancias no contienen credenciales.

| Constancia | Cambio | Archivo | Bloque | Capacidad |
| --- | --- | --- | --- | --- |
| `sesion.json` | `adaptacion-tests-tp4-csrf-graphql` | `tests/seguridad.test.ts` | Seguridad · Token CSRF GraphQL reservado | `sesion` |
| `imagenes-ruta.json` | `adaptacion-tests-tp4-csrf-graphql` | `tests/seguridad.test.ts` | Seguridad · Validación de entrada | `imagenes-ruta` |
| `administracion.json` | `adaptacion-tests-tp4-csrf-graphql` | `tests/seguridad.test.ts` | Seguridad · Inyección de comandos | `administracion` |
| `sesion-cookies.json` | `adaptacion-tests-tp4-csrf-graphql` | `tests/seguridad-sesion-cookies.test.ts` | Seguridad · Cookies mal codificadas | `sesion-cookies` |
| `autorizacion.json` | `verificacion-autorizacion-campos` | `tests/seguridad-graphql.test.ts` | Seguridad · Falla 30 en crearPedido | `autorizacion` |
| `historico.json` | `integracion-runners-reserva` | `scripts/testing/runner-seguridad.ts` | complemento histórico de seguridad | `historico` |

3. Dentro del checkout Linux de la revisión aprobada, ejecutar el comando
   con las rutas que emitió E.

   ```sh
   ORIGEN_RESERVA_SEGURIDAD_DOCKER=/ruta/canonica/constancias \
   ORIGEN_REGISTRO_RESERVA_DOCKER=/ruta/canonica/registro \
   npm run test:seguridad
   ```

El runner acredita el proyecto del complemento mediante inspección y
sonda de solo lectura. Después despacha en serie las cinco reservas
independientes y exige el resultado completo y el cierre positivo de
cada una. Sesión recibe los accesos de preparación, persistencia y limpieza
para sus recursos propios. CA-72 y su constancia crear-pedido.json
ya no corresponden al inventario vigente tras retirada-rest. Imágenes usa un árbol temporal privado. Administración
conserva el doble de procesos. Cookies solo recibe permiso de escucha.

Tras verificar otra vez el mismo destino histórico, el runner ejecuta
los 17 archivos en Node serial, con las exclusiones aprobadas por caso. Las
delegaciones a `development` quedan en el mismo contenedor y red interna,
con credenciales dedicadas y destino `db-test/origen_test` cuando necesitan
base. La salida 0 requiere también el cierre del complemento. Ante
drenaje o cierre incierto se conserva la marca para la recuperación
autorizada. Este procedimiento queda sujeto a la acreditación operativa
del destino y las ventanas.

### Resultado de la validación funcional Docker — 23/12/2026

Revisión: d7829a65a980e6f3ee5722d70145d061fb4f21c7.
Referencias: PR #227, #228 y #229.
Perfil: Docker Desktop, Ubuntu WSL2.
Contexto: default.
Daemon: b1914c76-4e08-457c-8a2c-c85d04e7fbe1.
Proyecto histórico: origen-testing-ca5-20261223233848.
Volumen: origen-testing-ca5-20261223233848_datos_test.
Imagen: sha256:ee8ff1564d757dde9ee7efce7fd2d2958c235960cc5bab43745b53f27497bfca.

Resultados:
Piloto CA-19 y CA-20: salida 0 y registro vacío.
Node histórico: 304/304 aprobados, sin omisiones ni fallos.
Vitest aislado sin red: 2016/2016 aprobados en 114 archivos.
Cierre del proyecto histórico confirmado, conservando el volumen.

Los tres tramos finalizaron con código de salida 0. El PR #231 integró
el registro de CA-5 de `integracion-runners-reserva`. El alcance de esta
corrida fue la selección funcional Docker descrita arriba.

### Acreditación operativa de seguridad del 26/12/2026

El integrante E acreditó la ejecución integral de `npm run test:seguridad`
en la revisión `a9d6c5bc6e5a76de603d1753f39608a459ec4859` del PR #260,
con Docker Desktop, Ubuntu WSL2 y Node 22.24.0.

- Las cinco selecciones TP4 aprobaron 12/12 casos.
- Falla 30 aprobó 10 escenarios. El runner emitió 12 registros de
  resultado al contar los dos registros padre.
- Se liberaron las seis reservas. El complemento histórico ejecutó sus
  20 archivos con salida `0` y cierre confirmado.
- La salida general fue `0`. El registro persistente quedó vacío y la
  inspección final confirmó la ausencia de contenedores, redes y volúmenes
  de los pilotos. El checkout quedó limpio y los demás proyectos Docker
  permanecieron activos.

El registro original es `origen-seguridad-a9d6c5b-20261226T071511Z.log`.
El SHA256 informado es
`8c8efa71b7dfbae527314fa3ab39372fc5fc90ff83987282b98a0836de112b2b`.

| PR y revisión | Resultado operativo |
| --- | --- |
| [#257](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/257) · `2aa062b` | La composición integrada interrumpió la batería en la primera selección, sesión, con salida `1`, cierre incierto y retención `limpieza-pendiente`. |
| [#258](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/258) · `dcb1b4a` | El diagnóstico recuperó la primera causa del reintento fallido. CA-66 vigente informó `apollo-no-observado` durante la petición y luego `reserva-perdida` durante el drenaje. |
| [#259](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/259) · `138ad83` | La corrección del observador de CA-66 permitió aprobar y liberar las cinco selecciones TP4 (12/12). Falla 30 quedó retenida con salida `1`, cierre incierto y `limpieza-pendiente`. |
| [#260](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/260) · `a9d6c5b` | La corrección de la observación de Apollo en falla 30 precedió a la ejecución integral exitosa registrada arriba. |

Las recuperaciones supervisadas de los intentos retenidos correspondieron
al cierre de sus destinos y marcas. La acreditación de la batería completa
corresponde a la ejecución del PR #260.

### Acreditación operativa de la migración funcional TP4 del 27/12/2026

El integrante E informó la validación de la selección reservada de la
migración funcional TP4 en `0249f29b8ff14f0a6bc335404344fe4b063300f7`,
revisión integrada en `dev` mediante el PR #270. Se usó PostgreSQL local
aislado en WSL, sin Docker.

- CA-1, CA-2, CA-3, CA-4, CA-5, CA-6 y CA-7 aprobaron. La salida fue `0`.
- El supervisor liberó la reserva y el registro persistente quedó sin marcas.

En esa revisión, el supervisor exige el ámbito del perfil local y la
selección exacta. La liberación requiere custodia vigente, los siete
resultados aprobados y el cierre supervisado. Los casos incluyen la
limpieza de los recursos propios y las comprobaciones de restauración
lógica que corresponden a sus fixtures. El resultado informado acredita
las tareas 5.3 a 5.5 de la adopción reservada. La revisión e integración
del cambio y la validación general de la migración original siguen
sujetas a sus respectivas tareas de OpenSpec.

- Log original informado: `/home/ailu_v/origen-migracion-0249f29-20261227T060145Z.log`
- SHA-256 informado: `16589926ad3dab928ed14abe17d92e849c19e19e8e1f9f9bae8ead9befe7b8ed`

La ruta y el hash se registran según la constancia de E. El log quedó en
el entorno de ejecución y su hash quedó sin cotejo independiente desde
este checkout.

### Acreditación operativa de CA-31 de la migración CSRF del 28/12/2026

El integrante E informó el resultado del recorrido reservado de CA-31 de
`migracion-csrf-token-graphql`, capacidad `imagenes-ruta`, sobre la revisión
`2e4809638d6321364c43cd2fd80256f8b6a7f87d`, integrada en `dev` por el PR #278.

| Campo | Resultado informado |
| --- | --- |
| CA-31 | Aprobado |
| Admisión | `true` |
| Código de salida | `0` |
| Cierre de la reserva | `liberada` |
| Registro de reservas | Vacío |
| Contenedores ajenos | Preservados |

- Log original informado: `/home/ailu_v/origen-ca31-2e48096-20261228T055402Z.log`
- SHA-256 informado: `d927c46ed75e4a4122103b4cbb4d6ffa52580271446fec49a960752afc0db7f0`

La ruta y el SHA-256 provienen de la constancia de E. El hash queda sin
cotejo independiente desde este checkout.

La evidencia acredita el recorrido reservado de CA-31. En ese corte seguían
pendientes CA-32 y las validaciones integrales finales. El PR #280 integró el
retiro del GET transitorio en `1411fb6`. El cotejo de la regresión específica
CA-24 a CA-31 y el cierre de la migración corresponden a su propio cambio.

### Acreditación integral de la revisión común

Revisión ejecutada e integrada en `dev` por el PR #281:
`43b173378c80c696d127c4400b22a26439136839`.

| Comando | Resultado informado por E | Salida y cierre |
| --- | --- | --- |
| `npm test` | 304/304 pruebas Node y 2172/2172 Vitest | Salida `0`, reserva liberada y registro vacío. |
| `npm run test:seguridad` | Seis selecciones aprobadas y complemento histórico de 20 archivos | Salida `0`, seis reservas liberadas, cierre del complemento confirmado y registro vacío. |

E confirmó también la recuperación supervisada de CA-13 de `reserva-exclusiva-testing`.
El registro de recuperación tiene evidencia propia. Un registro final vacío, por sí
solo, no acredita el procedimiento. La constancia de esta revisión identifica
ambas baterías y sus cierres. El checklist, `test:db` y los recorridos Playwright
conservan sus resultados, revisiones y alcances propios.

#### Validación integral de E sobre `c899660`

E informó la ejecución de `npm test` sobre
`c899660ed98b2a8bc8607733d8a8178ecdbcdb32` (PR #290), con PostgreSQL
privado en WSL2, sin Docker.

| Comprobación | Resultado informado |
| --- | --- |
| `npm test` | Salida `0`. |
| Node Test Runner | 304/304 pruebas. |
| Vitest | 2184/2184 pruebas en 130 archivos. |
| Preflight de `test:db` | Modo solo lectura. |
| Cierre | Reserva liberada y registro de reservas vacío. |

El log informado es `origen-npm-test-c899660-20261229T020503Z.log`, con
SHA-256 `ce5738a89704c4200cbb224ff1318241c5ed6a502b22d4ba2034763e9264dc9e`.
La huella se registra según la constancia de E y queda sin cotejo independiente.

En una ejecución independiente anterior sobre `0b57f3e` (PR #284),
`npm run test:vitest` aprobó 2174/2174 pruebas con salida `0), en un solo
proceso de Vitest con el pool predeterminado.

#### Verificaciones estáticas con entradas equivalentes

El cotejo se hizo contra `43b173378c80c696d127c4400b22a26439136839` desde
`docs/cierre-trazabilidad-e`, con base `51d73a5`. Git no muestra cambios en
las entradas de los tres comandos entre la revisión común y el directorio
de trabajo, ni hay archivos locales adicionales en las rutas analizadas.

| Comando | Evidencia conciliada |
| --- | --- |
| `npm run check:security` | Ejecutado en Windows con Node 22.23.3, npm 12.2.0 y `tsx` 4.23.15. Salida `0`, ✔ **37/37 controles críticos**, con los avisos `AUTH-13`, `AUTH-15` y `CFG-05`. El resultado de `d7148c6` queda como antecedente porque cambiaron `Dockerfile` y archivos de `src/` que lee el script. |
| `npm run typecheck` | Se reutiliza la aprobación de `8edbf85`. Coinciden los archivos de `src/`, `tests/` y `scripts/`, ambos `tsconfig`, la configuración de Vitest, `package.json` y el lockfile. El comando ejecuta ambos proyectos de TypeScript con `--noEmit`. [Registro de typecheck](../USO-DE-IA.md#2026-12-28--regresiones-de-la-validación-integral). |
| `npm run codegen:check` | Se reutiliza la aprobación de `254b669`. Coinciden el SDL, `codegen.ts`, `src/graphql/generated/types.ts`, `package.json` y el lockfile. La configuración usa el SDL local y el modo `--check`. [Registro de Codegen](cierre-frontend-integrante-d.md#verificación-aislada-final-del-integrante-d--27122026). |

`check:security` lee archivos locales con `fs` y `path`. Aunque inspecciona
`Dockerfile` y `docker-compose.yml`, no lanza servicios ni abre conexiones.
Ninguno de los tres scripts tiene pasos npm previos o posteriores asociados.
El primer intento de checklist se detuvo en el arranque de `tsx` dentro del
sandbox (`uv_os_get_passwd` devolvió `ENOMEM`, salida `1`). La repetición
autorizada del mismo comando completó el análisis estático local. Los dos
resultados reutilizados conservan sus revisiones originales. No se ejecutó
el comando equivalente mediante Compose.

#### Perfiles, preflight y recuperación

| Perfil acreditado | Evidencia operativa y comprobaciones previas |
| --- | --- |
| Local en Ubuntu WSL2 con systemd | `b774ed2` acredita CA-6 a CA-8. Confirmar instancia privada, identidad, privilegios, custodia, registro y ámbito supervisado antes de cargar la suite. [Precondiciones de Linux](#precondiciones-para-ubuntu-wsl2-con-systemd) · [Acreditación local](#acreditación-operativa-de-ca-6-a-ca-8-del-24122026). |
| Docker privado en Ubuntu WSL2 | `05eb5e6` acredita el piloto de pedidos, `d7829a6` los tres tramos funcionales CA-5 y `a9d6c5b` la batería de seguridad. Confirmar daemon y contexto autorizados, propiedad del proyecto, destino privado, constancia vigente e inventario exacto. [Piloto de pedidos](#piloto-reservado-de-pedidos-en-ubuntu-wsl-2) · [Funcional Docker](#validación-funcional-completa-en-docker-ca-5-de-integracion-runners-reserva) · [Preflight de seguridad](#batería-de-seguridad-en-el-perfil-docker-privado). |

Ante un cierre incierto, el supervisor conserva la marca. Solo la recuperación
autorizada para esa marca y destino puede levantarla, tras acreditar el cierre y
conciliar los recursos propios o confirmar el descarte del destino privado. Los
procedimientos preparados para incidentes concretos conservan el estado de
evidencia que registraron.
[CA-13 de reserva exclusiva](../openspec/changes/archive/2026-12-29-reserva-exclusiva-testing/specs/reserva-exclusiva-testing/spec.md#scenario-ca-13-descendiente-o-conexión-sin-cierre-acreditado)
· [Recuperación local TP4](recuperacion-marca-migracion-funcional-tp4.md)
· [Recuperación Docker de CA-31](recuperacion-marca-ca31.md).

### Validación final de retirada REST (31/12/2026)

La revisión `d500ac5` acreditó el perfil funcional local PostgreSQL privado de Ubuntu WSL2 (302/302 Node, 2257/2257 Vitest), los tres tramos CA-5 en Docker (piloto liberado, 302/302 Node y 2257/2257 Vitest aislado), la batería de seguridad con cinco selecciones y 17 archivos históricos, y CA-31 independiente. Las reservas se liberaron y los cierres se confirmaron según cada perfil. Compose reconstruido y checklist 39/39 críticos. Se reutiliza la evidencia Playwright de `0dd20cc` sin atribuirle otra revisión. [Registro por selección, fallos previos, autorizaciones y huellas](sesiones/retirada-rest-validacion-final-d500ac5.md).

### Revalidación común del 31/12/2026

Consultar las [evidencias de la revisión 8f745b0 y del archivado](sesiones/retirada-rest-validacion-comun-8f745b0.md).
