# Recuperación supervisada de la marca local de migración funcional TP4

La corrida observada se ejecutó sobre `adaeb51`. La orden privada de Ailén debe identificar los siguientes valores y autorizar la recuperación con preservación del destino.

| Campo | Valor |
| --- | --- |
| Registro | `/var/lib/origen-testing/reservas` |
| Archivo | `fcd7037b3a521e5376b8bb169c6842a42d639e1d3075be5bc2dfd159c886289d.marca` |
| Instancia | `/var/lib/postgresql/16/main` |
| Base | `origen_test` |
| Ejecución | `7473003d-fd39-4e58-82b0-5e3fd0ae46ab` |
| Revisión de marca | `039f87ef-314e-41a4-933f-94d2eadbfbfa` |

## Comprobaciones para la persona autorizada

1. Excluir nuevas admisiones al destino durante la intervención. Preservar en custodia privada la marca completa, su SHA-256, los atributos obtenidos con `stat` y la cronología disponible. Verificar el propietario efectivo del registro, sus permisos privados y que la marca sea un archivo regular de un enlace. Comparar el documento íntegro con la orden. Si existe el directorio `fcd7037b3a521e5376b8bb169c6842a42d639e1d3075be5bc2dfd159c886289d.operacion`, conservarlo y detener el retiro hasta aclarar esa barrera.
2. Identificar la unidad transitoria propia a partir de la evidencia de lanzamiento y del journal. Enumerar con `systemctl list-units 'origen-testing-reservado-*.service' --all --no-pager`. Para la unidad acreditada, contrastar `InvocationID`, `ControlGroup`, `MainPID` y el intervalo de ejecución con la corrida. Si el cgroup persiste, comprobar `cgroup.events` con `populated 0` y contrastar las identidades de proceso por PID e inicio. Si systemd ya recolectó la unidad, correlacionar el cierre de esa invocación con la desaparición del cgroup y de los procesos identificados. Una lista vacía por sí sola no establece esa correlación.
3. En el namespace acreditado, inspeccionar sockets con `nsenter --net=/run/netns/origen-testing -- ss -ltnp` y `nsenter --net=/run/netns/origen-testing -- ss -H -ntp state established`. Conservar el listener observado en `127.0.0.1:55432`. Acreditar aparte el cierre del participante, sus listeners y pools, y el cierre de la sesión de control y de su bloqueo. En una intervención posterior autorizada, un operador con visibilidad completa debe contrastar `pg_stat_activity` y `pg_locks` en la instancia y base exactas con las identidades de backend (PID e inicio), la sesión de control y la etiqueta `origen-reserva-7473003d-fd39-4e58-82b0-5e3fd0ae46ab`. Distinguir la sesión de observación y cualquier recurso ajeno. Los sockets son evidencia complementaria.
4. Conciliar los datos con una línea base acreditada y los registros de escritura disponibles. Comparar las identidades externas y los IDs de las fixtures de usuario, los pedidos y sus ítems por ID y vínculo, y las sesiones propias si existe evidencia del almacén correspondiente. Verificar también que se preservaron las filas preexistentes y que los recuentos y la facturación coinciden con la línea base pertinente. Los recuentos por sí solos no acreditan igualdad ni propiedad. La falta de resultados de CA-3 a CA-7 no acredita ausencia de escrituras. Si aparece un residuo, conservarlo hasta acreditar su propiedad y autorizar el tratamiento individual. Si falta la línea base o la conciliación queda incierta, mantener la marca.
5. Con la orden y todas las comprobaciones aún vigentes, utilizar el registro privado y `crearSupervisorCierre(registro).recuperar({ marca, orden }, puertos)`. El puerto de autorización debe validar la orden para el documento exacto. El de verificación debe devolver evidencia `recursos-cerrados` vinculada a esa misma marca, con `ceseRecursos` y `cierreSesion` confirmados, `residuos: 'resueltos'` y catálogo con visibilidad completa, actividad ninguna y activos vacíos. El supervisor compara y retira la marca exacta. Registrar `liberada` y verificar la ausencia del archivo. Ante `retenida`, preservar la marca, registrar qué comprobación falta y mantener bloqueadas las nuevas admisiones.

La captura disponible identifica la marca y muestra el listener esperado, sin conexiones TCP establecidas visibles en ese momento. Siguen pendientes la correlación del cgroup, el cierre acreditado de control, la visibilidad completa y la conciliación de datos. Este procedimiento queda preparado para una intervención autorizada.
