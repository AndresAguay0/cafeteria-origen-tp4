# Entrega de E para CA-31 de la migración CSRF

La rama parte de `origin/dev` en `f636dbb`. El PR #264 integró `spec/reserva-seguridad-ca31` en `46790b8`. El alcance aprobado para E comprende CA-27 a CA-30 de `adopcion-reserva-seguridad`.

## Interfaz para C

- `registroSeguridadCa31(seleccion)` en `scripts/testing/registro-seguridad-tp4.ts` entrega el inventario acordado y el rol requerido. El archivo es `tests/reservados/seguridad-csrf-ca31.test.ts`. Debe registrar un `describe` de nivel 0 número 1, «Seguridad · Migración CSRF reservada», con un único caso directo de nivel 1 número 1, «CA-31: rechaza el token CSRF de otra sesión ADMIN y acepta el propio». El registro se coteja con `observarRegistroSeguridad` y la revisión efectiva debe verificar la ausencia de subcasos y hooks.
- `prepararComposicionCa31(alcance, puertos, operaciones)` en `tests/autenticacion-tp4-reservada.ts` valida la selección `migracion-csrf-token-graphql / imagenes-ruta` y su inventario. Usar su `abrirCasoHttp` como puerto del ciclo HTTP reservado. La composición requiere la provisión por el proveedor fijado, el mapa de sesiones efectivo de la aplicación, escucha privada y el árbol acreditado ya vinculado al ciclo.
- Dentro del único caso, llamar una vez a `conImagenesCa31({ nombre, contenidoBase64 }, comprobar)` con el PNG acordado. E abre una fixture ADMIN con un UUID propio, efectúa dos logins sin cookie previa y verifica los tokens propios por GraphQL. E conserva la misma cookie B, el mismo origen y el mismo cuerpo durante ambos POST. El callback de C recibe `({ respuesta, url, evidencia }, origenToken)`, con `origenToken` igual a `'A'` o `'B'`. Se invoca tras confirmar el fin del handler, su trabajo asociado y la observación del árbol. El segundo envío espera que termine el primer callback. C aporta el PNG y sus aserciones funcionales.
- `confirmarFinAdmin()` es la condición de la composición para el puerto `confirmarFinCasos` del supervisor. La confirmación requiere un caso ADMIN finalizado, listener cerrado y ausencia de retención. El ciclo acredita la restauración del árbol mediante su control de archivos. La fixture retira las sesiones antes de eliminar su usuario. Una pérdida de respuesta de login se concilia únicamente después de confirmar el trabajo y solo al identificar su alta inequívoca. Si se pierde la certeza del drenaje o de la propiedad, el ciclo retiene la barrera e impide las bajas afectadas.

## Evidencia aislada de E

| Criterio | Evidencia |
| --- | --- |
| CA-27 | RED por ausencia de contrato para la selección independiente. GREEN para inventario exacto, rechazo de duplicados, conservación de la constancia y los casos CA-73/74, y rechazo sin lectura, guarda, provisión, escucha ni carga cuando falta el grafo. |
| CA-28 | RED por ausencia del control de dos sesiones. GREEN para atribuir una sesión por login, mantener ambas y rechazar una cookie duplicada. |
| CA-29 | RED por ausencia del enlace que retiene ante fin incierto. GREEN para esperar el trabajo antes de entregar la respuesta al observador y conservar el error del envío junto al error de drenaje. |
| CA-30 | RED por ausencia del seguimiento de altas y bajas. GREEN para conciliación simulada de respuesta perdida, detección de residuos y conservación de la sesión ajena. Las pruebas aisladas del ciclo compartido cubren la precedencia del drenaje, el bloqueo de bajas y el cierre. |

Commits RED con coautoría de Codex. `4e61cec` cubre el inventario y las sesiones. `534fb63` cubre el drenaje individual. El commit GREEN es `32075a2`. Pasaron 131 pruebas de 8 archivos. Se ejecutaron las regresiones aisladas de CA-31, inventario, ciclo HTTP, transporte y cierre, revocación, confinamiento de imágenes, fixture de usuario y registro Node. También se verificaron typecheck, OpenSpec strict y `git diff --check`.

## Pendiente para la acreditación operativa

El manifiesto TP4 actual conserva sus selecciones y actualiza únicamente las huellas de las fuentes compartidas modificadas. CA-31 carece de inventario operativo, autorización, huellas del consumidor integrado y acreditación del perfil. La composición y el registro lógico de CA-31 quedan disponibles para C. E debe revisar el grafo efectivo integrado, incluidas las dependencias transitivas, sus huellas y el registro físico, y acreditar los recursos y la autorización de la revisión concreta antes de habilitar una ventana conforme a CA-26. Las pruebas usan puertos simulados. La evidencia de ejecución operativa sigue pendiente.
