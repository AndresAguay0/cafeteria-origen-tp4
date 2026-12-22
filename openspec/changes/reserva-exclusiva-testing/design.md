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
