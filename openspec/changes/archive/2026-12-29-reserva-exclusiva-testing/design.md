### Acreditación de la dirección efectiva de PostgreSQL en Docker

El alias DNS utilizado para establecer la conexión no constituye evidencia
de la dirección efectiva del servidor.

El transporte debe contrastar la dirección IP observada en la sesión
PostgreSQL con la dirección acreditada por el inventario Docker, además
del puerto y la base.

La ausencia de una dirección IP acreditada impide construir el cliente.
No se admite el alias DNS como respaldo.

Esta aclaración conserva los requisitos de CA-2 y CA-8.

### Ciclo de vida del doble de transporte Docker

El doble de spawn debe reiniciarse antes de configurar
el proceso simulado de cada caso. La carga del módulo
bajo prueba no debe eliminar el comportamiento configurado.
Se conservan las expectativas de CA-2 y CA-11 sin cambios.

### Dobles de composición del supervisor

Los dobles de drenaje deben implementar el contrato
PuertosDrenaje completo, incluidas las señales de pérdida.
No deben sustituirse por objetos vacíos mediante
conversiones forzadas de tipos.

### Selección y cierre del piloto Docker

El piloto admite únicamente `tests/integration/catalogo-variedades.integration.test.ts`
para el escenario CA-1 «devuelve variedades distintas con descripción», acordado
con A. La selección del bootstrap identifica el archivo. El lanzador de
integración debe restringir la ejecución al caso acordado. La prueba de Vitest
de catálogo queda en su recorrido aislado. El piloto no habilita reset ni seed.
La prueba de integración y sus datos de caso corresponden a A.

El bootstrap importa exclusivamente el archivo acordado tras instalar la
guarda y verifica que su exportación `nombreCaso` sea exactamente
`CA-1: devuelve variedades distintas con descripción`. Invoca y espera
`ejecutarCaso` con tres fachadas de propósito fijo (preparación,
persistencia y limpieza) y una instancia real de Apollo cuyo resolver usa
el proveedor reservado con propósito petición. Apollo se ejecuta en el
proceso sin abrir un listener ni cargar la extensión destructiva de testing.
El único lote de preparación devuelve los pares de ID y nombre propios.
La limpieza admite exclusivamente esos pares, usa ambos campos como
predicado y exige una confirmación completa del borrado. Una respuesta
ambigua o un fallo conserva la barrera y no autoriza borrar filas dudosas.
El caso exige catálogo inicialmente vacío, `NODE_ENV=test` y contexto sin
sesión. No se admite reset ni seed.

El piloto puede usar Docker Desktop con el contexto WSL autorizado. La
autoridad debe acreditar quién tiene acceso al daemon y a las credenciales
y comprobar el aislamiento observable de los recursos del proyecto.
La identidad del daemon o una etiqueta Compose por sí solas no acreditan
esa custodia.

El supervisor de cierre es el único que puede retirar atómicamente la revisión
propia. La composición le entrega la marca y la sesión del recorrido y consume
su resultado sin releer el registro para decidir otro retiro. Una marca creada
por otra ejecución después del retiro confirmado no cambia ese resultado.

Si la suite falla y el resultado de su trabajo no está acreditado, la
composición debe comunicar la incertidumbre al cierre antes de que este pueda
retirar la marca. Debe bloquear trabajo nuevo y drenar los recursos alcanzables.
El cierre de recursos y un catálogo sin actividad no resuelven por sí solos
la incertidumbre de la suite. La marca persiste y el fallo original se
propaga después del intento de drenaje, conforme a CA-11, CA-12 y CA-13.

### Perfil Docker privado y descartable del piloto

Usar `docker-compose.reserva-piloto.yml` como entrada independiente y
seleccionarla explícitamente. El supervisor del host asigna un proyecto nuevo
por ejecución en el contexto Docker autorizado y comprueba que no reutiliza
recursos. El archivo declara solo `db-test` y `control-piloto`, en una única red
interna. La red y el volumen de PostgreSQL pertenecen al proyecto, sin nombres
globales ni recursos externos. Ningún servicio publica puertos.

El volumen nuevo se prepara con `docker/testing/preparar.sql` y el DDL que ya
usa el Compose de testing. No se instalan datos iniciales. El host aporta claves
obligatorias del piloto (`PILOTO_DB_ADMIN_PASSWORD` y `PILOTO_DB_PASSWORD`),
nuevas para cada ejecución y distintas entre ambos roles. El control recibe
solo la de `origen_test_app`.
El host aprovisiona el proyecto y ejecuta el DDL de inicialización antes de
invocar al supervisor. Dentro del supervisor, la inspección verifica el
aislamiento efectivo del destino sin conectarse a PostgreSQL. La evidencia
del esquema que usa el inspector proviene del aprovisionamiento del host.
Solo después de admitir el inventario, el preflight comprueba el esquema y
el catálogo vacío con sondas de solo lectura vinculadas a ese inventario.
Las sondas deben terminar y cerrar sus conexiones antes de crear la marca.
Luego se abre la sesión dedicada de control y se acredita al participante.
El arranque del contenedor no acredita por sí solo disponibilidad ni esquema.

El supervisor del host conserva la autoridad Docker y el registro de
`crearRegistroPersistente` sobre `crearAlmacenMarcasDisco`. El directorio vive en
un sistema de archivos local del host Linux, bajo una cuenta dedicada, en una
ruta absoluta privada (0700) ajena al checkout y al proyecto descartable.
Ningún contenedor monta el registro ni recibe acceso al socket o endpoint Docker.
El control se ejecuta en la red privada y mantiene la misma sesión de
`conectarSesionControl`. El host coordina con ese proceso mediante un canal
controlado y vinculado a su identidad. Los participantes se inician después de
la reserva, mediante el bootstrap acreditado y sin heredar acceso al daemon,
al registro ni a las credenciales administrativas.

Antes de habilitar el piloto, el transporte autorizado y el inspector deben
contrastar daemon, proyecto, miembros, red, volumen, ausencia de publicaciones
y resolución de `db-test` desde control. La evidencia del host debe cubrir
también montajes, aislamiento, ausencia de escritores ajenos y procedencia de
las credenciales, sin volcar entornos. La sesión verifica el endpoint IP,
puerto y base efectivos y los privilegios del rol. Una declaración de Compose,
una comprobación de disponibilidad o un catálogo vacío por sí solos no acreditan
la frontera. Las credenciales y el acceso Docker del host forman parte de esa
frontera y requieren custodia comprobada.

La primera habilitación requiere integrar el lanzamiento controlado, las
sondas de frontera y el drenaje con `ejecutarPilotoDocker`. El inspector sigue
limitado a sus operaciones de lectura y resolución. Se descarta el proyecto
propio tras acreditar el cierre. Ante incertidumbre se retiene la marca y el
descarte queda sujeto a recuperación autorizada. El RED sobre el manifiesto
verifica requisitos declarativos. La evidencia efectiva se verifica por
separado y sigue siendo necesaria para cualquier ejecución operativa.

### Imágenes del piloto y custodia del volumen gestionado por Docker

Construir dos imágenes dedicadas desde el Compose independiente, con
`docker/testing/piloto-postgres.Dockerfile` y
`docker/testing/piloto-control.Dockerfile`. La de
PostgreSQL incorpora `docker/testing/preparar.sql` como
`/docker-entrypoint-initdb.d/01-preparar.sql` y el DDL compartido como
`/initdb/01-esquema.sql`, respetando el include relativo del preparador.
La de control incorpora el código autorizado del piloto y las dependencias
instaladas desde el archivo de bloqueo. Cada Dockerfile usa copias explícitas
y su propio archivo de exclusión con lista de inclusión. El contexto y las
capas excluyen archivos de entorno, credenciales, metadatos de Git y
documentos privados. Las claves se entregan al aprovisionar, fuera de la
construcción de imágenes. El piloto sigue sin seed ni reset.

Ningún servicio utiliza bind mounts. PostgreSQL monta únicamente el volumen
de datos del proyecto en `/var/lib/postgresql/data`. Compose declara el
driver `local`, sin opciones, nombre global ni recurso externo. Control
no tiene montajes. El registro sigue bajo custodia privada del host.

La custodia contrasta el inventario acreditado con observaciones del mismo
daemon autorizado. Exige identidad y proyecto de ambos contenedores, el
montaje único de tipo `volume` en PostgreSQL, nombre idéntico al volumen
autorizado y destino exacto. La inspección del volumen debe confirmar nombre,
proyecto, clave de Compose `datos_piloto`, ámbito y driver `local`, y
opciones explícitamente nulas o vacías. Una consulta completa de usuarios
del volumen, incluidos los detenidos, debe identificar únicamente al
PostgreSQL del proyecto. Se rechazan montajes adicionales, opciones del
driver y resultados ausentes o ambiguos. El aprovisionamiento sigue
obligado a crear recursos nuevos y rechazar recursos externos. Una etiqueta
o nombre observado no acredita por sí solo esa procedencia.

La evidencia Docker se decide por identidad y tipo de recurso. `Source` y
`Mountpoint` no se resuelven con `realpath` en WSL. Las rutas del registro,
del checkout y del directorio de aprovisionamiento se verifican por separado
en el host. La decisión de custodia requiere las observaciones efectivas y
mantiene vigente la verificación de frontera aprobada.
