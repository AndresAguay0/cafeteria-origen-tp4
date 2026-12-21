# Diseño de la corrección

## Contexto y límites

El alcance de edición del cambio original dejó intactos dos cierres locales. Su requisito de propiedad rige para todo el archivo. En `tests/pedidos.test.ts` el cierre de CA-19 selecciona por cliente y el de cada omisión de CA-20 por cliente o mesa, incluso con HTTP 400. Parametrizar las marcas aleatorias evita interpolación, pero no prueba propiedad. La clave foránea de `docker/initdb/01-esquema.sql` propaga el borrado a los ítems. No hay evidencia de pérdida efectiva.

CA-1 y CA-3 de `tests/limpieza-pedidos-test.test.ts` lanzan pedidos en procesos hijos. Comparar IDs y preservar Ana/3 y Test/9 no detecta necesariamente un intento sin coincidencias. CA-2 cubre reportes. El delta continúa esa numeración. Al sincronizar, incorporar primero el contrato original aún en cambios y después este requisito adicional.

Se mantienen las regresiones REST de `crear-pedido` hasta retiro aprobado. Las decisiones 22 y 23 regulan GraphQL. Se conservan los cinco casos anteriores, el registro colectivo y su cierre, la dependencia del listado y el cierre del pool de `tests/helpers.ts`. No invocar la limpieza por marcas de seguridad ni modificar auxiliares compartidos sin coordinación con C y aprobación independiente.

## Decisiones

### Propiedad por petición

Mantener el alcance local de cada caso o subcaso con un registro independiente y una sola limpieza en `finally`. Antes del POST, bajo reserva exclusiva sin otros escritores, obtener una instantánea lógica de pedidos e ítems con IDs, vínculos y valores. Conservar el prefijo CA19-, los diez bytes aleatorios en hexadecimal y las marcas de cada omisión. Mantener producto, cantidades, datos omitidos y todas las comprobaciones originales.

Al recibir la respuesta registrar como candidato solo un ID numérico entero positivo dentro del rango de INTEGER, sin coerción y antes de cualquier aserción. Nunca incorporarlo al borrado colectivo. Capturar el estado posterior antes de limpiar. Mantener en CA-20 la comparación de ambos conteos por subcaso y la igualdad exacta del cuerpo. Recoger por separado errores de estado, cuerpo y persistencia para que uno no impida observar los demás. Un rechazo correcto sin cambios termina sin borrar. Un error de transporte o una respuesta anómala sin evidencia suficiente deja el caso fallido y sin borrado.

Para acreditar propiedad exigir exclusividad continua, ID del propio POST ausente al inicio y presente como única cabecera nueva, filas previas intactas y todos los ítems nuevos vinculados exclusivamente a ella. Si hay indicios de otro escritor, sustitución o duda, detener y reportar. Nunca deducir el ID de un conteo, máximo, diferencia, marca o datos funcionales.

### Limpieza y errores

Revalidar las garantías y la evidencia en una transacción con un único cliente, bloqueando la fila por ID. Usar exclusivamente `DELETE FROM pedidos WHERE id = $1` con el ID acreditado como parámetro. Exigir una fila afectada y verificar la igualdad con la instantánea tras la cascada antes de confirmar. Revertir ante fallo cuando sea posible y liberar el cliente. Conservar cada causa, incluida una reversión fallida, mediante error agregado si hay varias. Ante estado incierto, informar y aislar la base sin otro intento por aproximación. No reiniciar secuencias ni usar reset, seed o limpieza masiva.

### Rojo seguro y reproducible

Después de aprobar e integrar esta especificación, usar una prueba nueva bajo `tests/vitest/**/*.vitest.test.ts` con la guarda vigente. Leer como texto el archivo real de pedidos y transpilarlo en memoria con TypeScript sin alterar sus cuerpos. Evaluarlo en contexto controlado con importaciones limitadas a una lista cerrada. Sustituir el registro de Node, auxiliares, aleatoriedad y acceso a datos por dobles tipados antes de evaluar. No exponer el cargador real, red, aplicación, procesos hijos, credenciales ni PostgreSQL. Rechazar cualquier importación desconocida. Restaurar el estado entre pruebas.

Capturar las funciones reales de los dos casos, subcasos y cierres. Simular el ciclo de ejecución incluidos los cierres tras fallo. Registrar SQL y parámetros sin reenviar consultas. Usar filas en memoria con colisiones deterministas, respuestas controladas, observación del acceso al ID y de las aserciones, y fallos de limpieza. Verificar que se ejercitaron ambos casos y las dos omisiones. El rojo debe mostrar el selector real por cliente o mesa o el intento de borrar tras 400. Una carga fallida, un doble incompleto o un fallo forzado del verificador no lo acreditan. Documentar verdes iniciales sin fabricar rojos.

## Riesgos y habilitación de ejecuciones

Hasta revisión e integración de **ambas correcciones** mantener el bloqueo de la migración sobre la ejecución real directa o indirecta de pedidos, los hijos de CA-1 y CA-3, `test:node`, `npm test`, `test:node:todo` y `test:todo`. El análisis en memoria no lanza la suite. Una base descartable o un filtro no levanta el bloqueo. Mantener las selecciones de `approved-node-selections.json` y la separación de Vitest, Node, seguridad, E2E y `test:db`.

Antes de cualquier ejecución real acreditar decisión 56 y controles de base-testing en cada proceso. Verificar entorno privado de prueba, host y puerto permitidos, red y volumen aislados, base `origen_test`, rol `origen_test_app` y ausencia de acceso a desarrollo o producción. Verificar identidad y privilegios efectivos en la conexión escritora, incluida preparación y limpieza. La guarda de Vitest no protege Node y la serialización no excluye escritores externos. Auditar antes de cargar la aplicación o inicializar. Si faltan garantías, bloquear e informar sin ampliar permisos ni cambiar infraestructura. La restauración destructiva de integración queda fuera.
