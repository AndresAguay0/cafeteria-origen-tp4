# Adaptación de pruebas TP4 al token CSRF GraphQL

## Why

La decisión 17 trasladó la lectura del token CSRF a GraphQL. Las pruebas TP4 todavía incluyen lectores con rutas alternativas y algunas regresiones pueden aceptar un rechazo anterior al control que pretenden verificar. La especificación aprobada en el PR #151 fija las respuestas y efectos que deben observarse. Para implementarla sobre la infraestructura compartida de E se requiere una ruta reservada con registro exclusivo y recursos propios.

## What Changes

- Adecuar la infraestructura prevista para CA-66 a CA-76 y cookies CA-1 a CA-3, con admisión exacta antes de la carga, recursos exclusivos, HTTP privado, persistencia y limpieza posterior al drenaje.
- Conservar la lectura GraphQL y el transporte aprobado de las escrituras, las regresiones de logout, pedidos, imágenes, conexión y cookies, y la cobertura histórica de cookies CA-4 a CA-9.
- Distinguir los casos con persistencia, los que usan HTTP real y el mapa de sesiones en memoria y los tramos de dobles aislados.
- Mantener el alcance de la especificación aprobada mediante PR #151. No agregar dependencias, modificar código productivo, eliminar cobertura ni pruebas históricas, ni cambiar contratos de hosts, roles o mensajes. No modificar infraestructura, runners ni inventarios cuya responsabilidad corresponde a E.
- Separar y delegar los registros históricos conservando todos sus criterios, sin omisiones ni duplicaciones.
- La aprobación grupal de posible verde inicial para la adaptación original del PR #151 ya fue otorgada y se aplica solo a ese alcance. Someter esta adecuación SDD a su propia revisión y aprobación. Entregar luego a E el inventario efectivo para integración, acreditación y autorización separadas de cada selección, y registrar los resultados observados.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

Se conservan los deltas funcionales aprobados.

- `sesion-cookies` adapta la consulta del token en CA-1 y CA-2 y conserva CA-3.
- `sesion` cubre lector, transporte y logout REST en CA-66 a CA-71.
- `crear-pedido` exige comparar el efecto de omitir o enviar el token en CA-72.
- `imagenes-ruta` exige rechazo de HTML y confinamiento de PNG en CA-73 y CA-74.
- `administracion` cubre el rechazo de hosts inválidos con el límite de ejecución observado en CA-75 y CA-76.

## Impact

La futura implementación de C afecta a `tests/helpers.ts`, `tests/seguridad.test.ts`, `tests/seguridad-sesion-cookies.test.ts` y sus consumidores de pruebas inventariados. E mantiene admisión, infraestructura, runners, custodia, acreditación y cierre supervisado. Los recorridos operativos previos de E tienen su propia acreditación. El PR #217 define la custodia y las condiciones del perfil funcional local para pedidos CA-19 y CA-20, con instancia concreta aún por acreditar. Cada ejecución de C requiere su selección exacta integrada y autorizada en un perfil acreditado para ella.

La adecuación corresponde a la tarea 3.1 de `migracion-csrf-token-graphql`. Se conservan los contratos HTTP, GraphQL y REST, las decisiones 17, 47 y 56 y las responsabilidades de B y D sobre la migración del panel y el retiro del GET transitorio. El alcance de C comprende los consumidores de pruebas y sus recursos específicos.
