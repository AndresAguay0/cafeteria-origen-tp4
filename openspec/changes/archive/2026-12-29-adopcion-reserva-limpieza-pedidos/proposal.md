## Why

La corrección de limpieza individual de CA-19 y CA-20 requiere acreditar efectivamente las garantías de exclusividad exigidas por CA-10.

La infraestructura de reserva exclusiva proporciona mecanismos de acreditación y control de operaciones, pero su adopción por estos consumidores requiere un cambio coordinado e independiente conforme a las tareas 1.2 y 3.3 de reserva-exclusiva-testing.

## What Changes

- Vincular CA-19 y CA-20 con el proveedor reservado y el participante autorizado.
- Comprobar la vigencia de la reserva antes de las operaciones afectadas.
- Preservar la identidad efectiva, los privilegios y las garantías de propiedad durante la limpieza.
- Completar las regresiones aisladas existentes y añadir las necesarias para acreditar la adopción.
- Mantener bloqueadas las ejecuciones reales hasta completar las condiciones de integración y acreditación.

## Impact

- Affected specs: limpieza-pedidos-test.
- Affected code: tests/pedidos.test.ts, tests/vitest/correccion-limpieza-pedidos-test.vitest.test.ts y módulos específicos de adopción del proveedor reservado.
- Dependencies: correccion-limpieza-pedidos-test y reserva-exclusiva-testing.
- Coordinación requerida: E, A y C.
- Fuera de alcance: cambios en la aplicación, auxiliares compartidos, selecciones del runner y otras suites de seguridad.
- No se habilitan ejecuciones reales, reset, seed ni recuperación de reservas mediante este cambio.
