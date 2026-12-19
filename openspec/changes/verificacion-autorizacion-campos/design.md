# Diseño de la verificación de campos

## Context

En `d497732`, los resolvers registrados aplican `tieneRol` a `Pedido.cliente` y `requerirRol` a `Mesa.pedidos`. La mutación devuelve el cliente y, con mesa, un objeto con número e historial provisional. El SDL admite `cliente: String` y `mesa: Mesa`. Como `pedidos` es `[Pedido!]!`, su error anula la mesa y conserva el pedido. La escritura puede haberse confirmado antes de resolver el campo.

## Goals / Non-Goals

Cubrir la falla 30 en la batería HTTP sin redefinir `autorizacion-rol` ni repetir los casos funcionales de `crear-pedido`. Se mantienen los escenarios de consulta, incluido CA-19. El integrante A conserva `consulta-pedido`, `gestion-pedidos`, `cola-barra` y `dataloader-pedidos`. No se necesita esperar por esas lecturas ni fijar el resultado provisional de la lista.

## Decisions

### Recorrido HTTP

En `tests/seguridad-graphql.test.ts`, usar un `describe` independiente de los esquemas de prueba y de introspección. Cada test de `node:test` cita su CA y la capacidad. CA-26 y CA-29 tienen subtests secuenciales independientes por rol. Usar Supertest contra `app` de producción en proceso, POST JSON a `/graphql` con variables, SDL, resolvers y contexto reales. Sin sustituciones, servicios externos ni dependencias nuevas. Tipar entradas y validar el cuerpo desde `unknown` sin `any`.

Enviar un ítem de cantidad uno con precio conocido, cliente único de menos de 100 caracteres y mesa válida entre 1 y 20 para CA-27 a CA-29. Mantener el id raíz sin alias. En CA-25 seleccionar `nombre: cliente` dentro de un fragmento sobre Pedido y en CA-28 `historial: pedidos { id }` en un fragmento sobre Mesa. Verificar las claves según la selección. En CA-24 y CA-25 cotejar el nombre por id en la base y buscarlo en todo el cuerpo HTTP. En CA-27 y CA-28 comparar la estructura completa de datos y errores con el contrato público, sin path, locations, trazas, SQL ni extensiones adicionales. En CA-29 validar cada elemento si existe, sin exigir una cantidad.

### Entorno y preparación

Aplicar la decisión 56. Antes de implementar, confirmar que el proceso de los comandos previstos puede usar PostgreSQL local exclusivo de testing con configuración explícita, rol dedicado y privilegios aislados. Verificar destino, identidad efectiva y permisos del pool de la app contra la configuración aprobada antes de escribir. Solo el bloque nuevo prepara sus datos en un entorno de test verificado. Si no se puede demostrar aislamiento, detenerse y pedir decisión al grupo. El nombre del servicio Docker por sí solo no acredita el destino.

`base-testing` prevé un entorno separado. No depender de sus futuras mutaciones, ejecutar reset o seed global ni alterar Vitest. Exigir esquema de pruebas listo. Evitar `prepararBase()` en este bloque porque inicializa datos comunes. Aprovechar el pool y su cierre de raíz en `helpers.ts`. El alta de `crearUsuarioDePrueba` actualiza en conflicto y `limpiarDatosDePrueba` borra por prefijo. Ninguna garantiza propiedad exclusiva.

### Aislamiento y recuperación

1. Por caso y rol generar un UUID para nombre de cliente, producto y usuario. Registrar antes de toda escritura un `t.after` con acceso al registro mutable de recursos. Comprobar ausencia previa de las marcas y ejecutar sin escritores concurrentes. Usar SQL parametrizado en todas las operaciones.
2. Insertar producto activo propio con precio válido siguiendo CA-1 de creación y, si corresponde, usuario propio con rol persistido y contraseña aleatoria procesada según el proyecto. Usar altas sin actualización en conflicto y registrar ids de `RETURNING` inmediatamente. Ante colisión detener el caso sin apropiarse de filas ajenas.
3. Como en administración y reportes, registrar una sesión vigente en el almacén real `sesiones` con identidad leída de la fila propia, sid y token aleatorios exclusivos. Anotar el sid antes de insertarlo, enviar su cookie y verificar la identidad y el rol por `yo` antes de crear. El visitante usa una petición sin cookie. No compartir agentes entre casos.
4. Tras el POST recoger el id positivo de `data.crearPedido.id` antes de cualquier aserción, incluso con errores. En el cierre buscar siempre candidatos por el producto exclusivo mediante `pedido_items`, aunque falte la respuesta o el id. Contrastar los ids con los registrados y el nombre único. Un nombre mal persistido no impide identificar un pedido por el producto exclusivo en ejecución aislada. Nunca confiar solo en un id recibido, nombre o mesa. Ante propiedad dudosa conservar la fila, informar y detener.
5. Siguiendo `limpieza-pedidos-test`, borrar solo ids propios confirmados, con verificación del vínculo al producto. Los ítems se eliminan por la FK en cascada. Luego retirar el producto, cerrar sesiones propias y eliminar el usuario por id y marca. Garantizar con cierres independientes que un error no omita los demás intentos y reportar fallos de limpieza. Completar antes del cierre del pool, incluso si falla una aserción. Una transacción del test no revierte escrituras HTTP de otras conexiones.
6. Comparar antes y después del bloque los ids preexistentes de pedidos, ítems, productos y usuarios y la presencia de sesiones ajenas. Verificar ausencia de marcas, ids y sesiones propios. Repetir en serie. No borrar residuos previos ni reiniciar secuencias.

## Risks / Trade-offs

El cierre cubre fallos de aserción y respuestas parciales. Una caída del proceso o de PostgreSQL puede impedirlo. Registrar identificadores sintéticos para conciliación individual sin publicar cookies ni secretos.

### Excepción metodológica pendiente

Se espera verde inicial por los controles existentes. Requiere aprobación grupal específica junto con la spec antes de TDD. El precedente de introspección no la concede. No fabricar un rojo, desactivar protecciones ni modificar tests para hacer pasar una implementación incorrecta. Si todo pasa, corresponde un commit `test: verificacion-autorizacion-campos (regresión)` tras la spec, sin `feat` vacío. Distinguir problemas de entorno y preparación de incumplimientos reales. Ante incumplimiento registrar evidencia y detenerse antes de tocar producción. Si el criterio es incorrecto, corregir primero la spec en un commit propio y obtener aprobación.
