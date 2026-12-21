# Propuesta de corrección de la limpieza REST de pedidos

## Motivo

En `tests/pedidos.test.ts`, CA-19 borra por cliente y CA-20 por cliente o mesa incluso tras un rechazo correcto. Una coincidencia puede eliminar pedidos anteriores y sus ítems, lo que infringe la regla de propiedad y bloquea ejecuciones de `migracion-tests-funcionales-tp4` (tarea 1.4).

## Cambios propuestos

- Registrar de inmediato el ID devuelto por cada alta y comprobar su propiedad antes de limpiar.
- Omitir el borrado ante un rechazo correcto. Si hay anomalías, conservar el fallo funcional y comunicar cualquier problema de limpieza o residuo.
- Probar ambos comportamientos con dobles antes de habilitar las ejecuciones afectadas.

## Capacidades

### Capacidades nuevas

Ninguna.

### Capacidades modificadas

- `limpieza-pedidos-test` incorpora la conducta ante rechazos, respuestas anómalas y fallos en los dos casos REST. El contrato integrado permanece en `openspec/changes/limpieza-pedidos-test/specs/limpieza-pedidos-test/spec.md`. El delta agrega un requisito específico sin repetir CA-1 a CA-3.

## Impacto

E propone limitar la futura corrección a los dos casos y su verificación aislada. Se mantienen los datos y aserciones de `crear-pedido` CA-19 y CA-20 hasta el retiro aprobado de REST. Se revisarán validación de ID y errores de prueba. Permanecen intactos permisos, auxiliares compartidos, producción, esquema, decisiones, dependencias y selecciones de ejecución.
