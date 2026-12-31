## Contexto

CA-10 exige interrumpir las escrituras afectadas cuando no se acreditan exclusividad, identidad efectiva o privilegios autorizados.

La infraestructura de reserva exclusiva distingue los propósitos de preparación, petición, persistencia y limpieza. El piloto de catálogo constituye un antecedente, pero su selección y adaptador específicos no autorizan automáticamente otros consumidores.

## Objetivos

- Completar la acreditación efectiva de CA-19 y CA-20.
- Reutilizar los mecanismos reales de reserva y control de operaciones.
- Conservar los casos REST, sus datos, aserciones y subcasos.
- Mantener el aislamiento de las regresiones Vitest.

## Decisiones propuestas

### 1. Acreditación efectiva

El consumidor deberá obtener la acreditación desde el proveedor reservado asociado al participante y destino autorizados.

NODE_ENV, variables de entorno, nombres de bases, identidad del rol o una conexión exitosa no constituyen por sí solos evidencia suficiente de exclusividad.

La interfaz concreta deberá acordarse durante la revisión del cambio. No se admitirán mecanismos alternativos que omitan la autoridad de la reserva.

### 2. Control de operaciones

La acreditación deberá mantenerse vigente antes de la preparación, petición y limpieza.

Las operaciones deberán utilizar conexiones y capacidades autorizadas para su propósito. Las comprobaciones de identidad y privilegios deberán corresponder al cliente efectivo.

La limpieza transaccional conservará el mismo cliente durante la comprobación de propiedad, borrado individual y verificación final.

Ante pérdida de garantías se impedirán nuevas operaciones afectadas. Si existe incertidumbre sobre una escritura enviada, se conservará la barrera y se informará el riesgo.

### 3. Integración del consumidor

La adopción deberá instalar las guardas correspondientes antes de importar módulos que construyan conexiones o ejecuten operaciones.

Se mantendrán las selecciones existentes. Cualquier modificación adicional del runner o de contratos compartidos requerirá aprobación independiente.

No se habilitarán modalidades heredadas que carezcan de acreditación.

### 4. Pruebas aisladas

Se reutilizará el RED existente del commit c035873.

Las nuevas regresiones deberán ejercitar el mecanismo real de acreditación mediante puertos simulados, sin conexiones, sockets ni aplicación real.

Se preservará el aislamiento de la VM y el comportamiento de los hooks de los grupos y subcasos.

No se sustituirá la acreditación por una función que siempre confirme éxito.

### 5. Validación operativa

El GREEN aislado no habilita las ejecuciones reales.

La validación operativa requiere integrar las correcciones, acreditar el perfil autorizado y verificar el ciclo completo de reserva y cierre.

Las reservas retenidas permanecerán bajo el procedimiento de recuperación supervisada correspondiente.

## Riesgos

- Acreditación ficticia que permita escrituras sin exclusividad.
- Uso de conexiones distintas de las verificadas.
- Pérdida de garantías entre comprobación y operación.
- Alteración involuntaria de casos históricos o auxiliares compartidos.
- Confusión entre evidencia aislada y validación operativa.

Ante incertidumbre se mantendrá el bloqueo de ejecución y se conservarán los diagnósticos.
