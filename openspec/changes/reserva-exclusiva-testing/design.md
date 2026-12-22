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
