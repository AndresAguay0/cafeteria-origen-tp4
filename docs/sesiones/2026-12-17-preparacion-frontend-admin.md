# Preparación de frontend-admin · 17 de diciembre de 2026

## Acuerdo de integración confirmado por B

La decisión 54 y el cambio `openspec/changes/administracion-usuarios/` definen la política para GraphQL y REST. El acuerdo confirma el contrato. La integración con los resolvers reales sigue pendiente.

- Cualquier rol autenticado puede cambiar su propia clave. `cambiarMiContrasena(nueva: String!)` devuelve el usuario. Un cambio aceptado invalida todas sus sesiones, incluida la actual. La respuesta llega igualmente. La siguiente petición ya no tiene sesión. Rige también para `POST /api/admin/cambiar-contrasena`.
- La nueva clave debe ocupar entre 8 y 72 bytes UTF-8 inclusive, incluir una letra Unicode y un dígito ASCII, y diferir del usuario sin distinguir mayúsculas y de la clave vigente. El servidor compara esta última con el hash. No solicitar la clave actual, recortar ni transformar la nueva.
- Un rechazo de política devuelve `BAD_USER_INPUT` con el mensaje público de la decisión 30 o HTTP 400 en REST. Conserva las sesiones. El cambio de datos mediante `actualizarUsuario` o `PUT /api/admin/usuarios/:id` invalida solo las sesiones del afectado si cambia usuario, nombre o clave, incluso para el propio ADMIN. La edición general y las claves de terceros quedan fuera de frontend-admin.

## Ajustes para proponer antes de implementar

- **frontend-admin, CA-31 a CA-33 y diseño 19.** Incorporar la política y el efecto del éxito. Conservar la sección de cuenta fuera del panel sujeta a aprobación. Enviar solo `nueva` como variable y comprobar el ID devuelto y la generación vigente. Limpiar la clave en toda salida. El formulario REST actual de admin.js solo informa el éxito y vacía el campo en esa rama.
- **frontend-sesion, CA-21, CA-24 y CA-26.** Precisar cómo notificar a la sesión compartida la invalidación confirmada. Retirar de inmediato datos, controles y tokens privados, invalidar trabajos pendientes y mostrar el login. No enviar un logout adicional, repetir la mutación ni reautenticar automáticamente. Preservar el carrito y los datos públicos. Acordar explícitamente si el borrador se reserva como ante expiración o se elimina como en la salida explícita. Ante resultado incierto, proteger la vista y ofrecer verificar con `yo` sin afirmar éxito.

## Pruebas futuras

- En Vitest y jsdom, cubrir los cuatro roles, acceso anónimo denegado, envío único, variables sin ID, ausencia de persistencia y limpieza en éxito, rechazo e incertidumbre. Verificar el login tras éxito, la conservación de la sesión ante rechazo de política y que una respuesta tardía no cierre otra sesión.
- Cubrir 7, 8, 72 y 73 bytes con entradas multibyte, ausencia de letra o dígito y coincidencia con el usuario en otras mayúsculas. Simular el rechazo por reutilización de clave sin conocer el hash. Coordinar con B y E la comprobación real de las sesiones del afectado y de terceros por ambos transportes (administracion-usuarios CA-4 a CA-8, CA-12, CA-13 y CA-20 a CA-23).
