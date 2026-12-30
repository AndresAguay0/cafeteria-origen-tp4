# Recuperación supervisada de la marca Docker de CA-31

El intento sobre `9dbd9e800d5c2bb0d3a3c37bbc47c1a051fdc2bc` terminó con salida `1` y cierre incierto. La traza registra la salida del contenedor de control y la falta de confirmación del drenaje. PostgreSQL quedó activo. El procedimiento requiere una orden específica de recuperación emitida por la autoridad del destino y su verificación en WSL 2.

| Campo | Valor aportado |
| --- | --- |
| Proyecto y `ejecucion` | `piloto-99f56e53-7203-41d1-99ec-985090996927` |
| `destino.instancia` | `["b1914c76-4e08-457c-8a2c-c85d04e7fbe1","piloto-99f56e53-7203-41d1-99ec-985090996927_datos_piloto"]` (cadena JSON) |
| `destino.base` | `origen_test` |
| `revision` de la marca | `0576e54e-e2d3-4da6-b25e-965b9f3143fc` |
| Registro original | `$HOME/.local/state/origen/piloto-reservas` |
| Archivo | `82ed2349556dbaead51676d29c937bd55e67abbe2196864bff4955e4da5e83b4.marca` |

1. Mantener bloqueadas las nuevas admisiones al destino. Conservar el log, la marca íntegra, su huella y atributos, y un inventario previo de contenedores, redes y volúmenes. Cotejar el contexto, el socket y el daemon acreditados. Verificar que el registro sea privado y que la marca sea un archivo regular de un enlace bajo el propietario autorizado. Si existe una barrera `.operacion` para esta marca, preservar su estado y aclarar su propiedad antes de continuar.
2. Obtener una orden de descarte exclusivo y recuperación para esta marca. Debe identificar la revisión Git, el contexto y daemon efectivos, el proyecto, el volumen y los campos exactos de la marca. Cotejar esos datos con las etiquetas e identidades de Compose, la red y sus miembros, y los montajes del proyecto. Si la propiedad es inequívoca y la orden está vigente, el operador autorizado puede descartar el destino privado. Conservar evidencia posterior de la ausencia de sus contenedores, red y volumen, y comparar el inventario ajeno con el previo para verificar su preservación.
3. Abrir el registro original con `crearRegistroPersistente` y `crearAlmacenMarcasDisco`. Desde el invocador autorizado, llamar a `crearSupervisorCierre(registro).recuperar({ marca, orden }, puertos)` con el documento exacto leído del registro. `puertos.autorizar` debe cotejar la orden vigente con la marca solicitada. `puertos.verificar` debe aportar evidencia `destino-descartado` con `descarte: 'confirmado'` y esa misma marca únicamente después de verificar el descarte y su inventario. Ante incertidumbre, devolver evidencia insuficiente y conservar la barrera.
4. Registrar el resultado del supervisor. Con `liberada`, verificar la ausencia de esa marca en el registro original y conservar la orden y la evidencia. Ante `retenida` o si falta el invocador autorizado, mantener la marca y documentar el requisito pendiente. El retiro de la marca queda a cargo del supervisor mediante `retirarSiCoincide`.

Este procedimiento queda preparado. La orden, el descarte y la liberación requieren comprobaciones operativas pendientes. [OpenSpec CA-13](../openspec/changes/archive/2026-12-29-reserva-exclusiva-testing/specs/reserva-exclusiva-testing/spec.md#scenario-ca-13-descendiente-o-conexión-sin-cierre-acreditado) · [Supervisor existente](../scripts/testing/cierre-reserva.ts)
