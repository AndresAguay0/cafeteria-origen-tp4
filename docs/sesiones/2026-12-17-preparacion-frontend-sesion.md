# Preparación de frontend-sesion

Rama `feat/frontend-sesion-impl` desde `402a177`. El PR #35 incorporó la especificación y el #67 incorporó el cliente. El primer RED fue autorizado por Valentina con las tareas 1.1 y 1.2 abiertas.

## Acuerdos confirmados por el responsable del backend

- GraphQL utiliza la sesión existente. Sus mutaciones no requieren token CSRF.
- Los resolvers de sesión y administración están integrados en `dev`.
- Para subir imágenes por REST se obtiene el token con `GET /api/auth/csrf-token` y se envía en la cabecera `x-csrf-token`.
- La ruta vigente de subida es `/api/admin/subir-archivo`. La nueva ruta `/api/admin/imagenes` sigue pendiente.

## Permisos aprobados por el equipo · CA-13 a CA-16

- CLIENTE puede publicar reseñas, sin acceso a barra ni administración.
- MOZO puede consultar pedidos en barra, sin cambiar estados.
- BARISTA puede consultar pedidos y cambiar estados en barra, sin acceso a administración.
- ADMIN tiene acceso al panel administrativo y a todas las funciones de barra.
- Todos conservan las funciones públicas y, con sesión autenticada, pueden cambiar su propia contraseña.

## Coordinación pendiente

- **1.1** Quedan por acordar el relevo de reseñas, la sección de cuenta, la centralización REST, la invalidación de tokens y la transición a la nueva ruta de imágenes. Login ya usa GraphQL. Logout conserva temporalmente REST hasta el GREEN del cuarto ciclo.
- **1.2** Vitest y jsdom están disponibles. Falta confirmar con E la coordinación del aislamiento y registrar la ejecución integral sin Docker. No se identificó una base PostgreSQL aislada para las suites Node que escriben datos. No se ejecutó `npm test`. Para la verificación posterior en Docker siguen pendientes DB_PASSWORD y SESSION_SECRET.

## Primer RED de recuperación e identidad

La línea de base de Vitest pasó 80/80. Tras agregar CA-1 a CA-5, `npm.cmd run test:vitest` informó 80 aprobados y 32 fallidos en el archivo nuevo. Los casos se detuvieron al exigir que el script todavía ausente publique `globalThis.sesion`. El chequeo `npm.cmd run typecheck` pasó.

Los tests usan un contexto por caso, DOM aislado y consultas simuladas. Como convención de prueba se usan los campos estado, identidad, generacion y mensaje para los avisos del diseño. El detalle de permisos por rol corresponde a CA-13 a CA-16.

## Tercer RED · correcciones y resultados

Se eliminó la dependencia de `aviso.permisos` y el cálculo de autorizaciones en el doble de pruebas. Se comprobaron las cargas de ADMIN mediante los datos renderizados. Para MOZO y BARISTA se corrigieron dos falsos negativos que exigían controles de barra en el panel. Las pruebas observan la identidad al ingresar y perder la sesión, el panel oculto y la ausencia de cargas administrativas.

`npm.cmd run test:vitest` registró 149 aprobados de 164 (141 anteriores y 8 de los 23 nuevos). Los 15 fallos corresponden al comportamiento pendiente. En CA-17, cuatro casos detectaron la publicación habilitada tras el login y diez detectaron envíos REST por clic o envío implícito. En CA-18 falta `sesion.informarError` para procesar FORBIDDEN. `npm.cmd run typecheck` terminó sin errores.

## Tercer RED · cobertura pendiente de integración

- **CA-13 a CA-16 y frontend-barra.** El equipo aprobó los permisos. Sesión comprueba la identidad comunicada, su retirada y el acceso al panel. En la barra independiente queda comprobar que CLIENTE no acceda ni solicite la cola, MOZO solo consulte y BARISTA y ADMIN puedan consultar y cambiar estados.
- **CA-17 y frontend-resenas.** Este ciclo cubre la lectura pública, la edición del borrador, la identidad autenticada y el bloqueo del envío REST por clic y envío implícito. Al integrar reseñas quedará verificar que todos los roles autenticados puedan publicar por GraphQL con autoría de sesión, sin aceptar un autor del formulario ni enviar el borrador automáticamente.
