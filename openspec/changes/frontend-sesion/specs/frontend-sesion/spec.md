# Sesión en el navegador

## Purpose

Permitir que las personas se identifiquen y cierren sesión sin perder su trabajo público ni exponer información privada.

## ADDED Requirements

### Requirement: Recuperación de identidad

El frontend SHALL consultar la sesión al inicializar la página y distinguir identidad confirmada, ausencia y fallo.

#### Scenario: CA-1 Consulta inicial

- **GIVEN** una página con varios consumidores de identidad
- **WHEN** se inicializa
- **THEN** todos los suscriptores de sesion.js reciben el estado inicial y sus cambios con la generación vigente. Se invoca una vez ConsultarSesion mediante consultar para pedir yo { id usuario nombre rol } sin fetch directo ni REST de autenticación. Al cancelar la suscripción cesan las notificaciones.

#### Scenario: CA-2 Visita anónima

- **GIVEN** una respuesta válida
- **WHEN** yo es explícitamente null
- **THEN** se ofrece iniciar sesión sin mostrar un error ni impedir las acciones públicas.

#### Scenario: CA-3 Sesión recuperada

- **GIVEN** una cookie gestionada por el navegador
- **WHEN** yo devuelve id y usuario textuales no vacíos ni solo espacios, nombre explícito de tipo string o null y rol CLIENTE, MOZO, BARISTA o ADMIN
- **THEN** se presenta la identidad y se habilitan los controles del rol sin pedir credenciales.

#### Scenario: CA-4 Nombre opcional

- **GIVEN** una identidad válida
- **WHEN** nombre es nulo, vacío o solo contiene espacios
- **THEN** se muestra usuario como alternativa sin imprimir valores ausentes.

#### Scenario: CA-5 Identidad no verificada

- **GIVEN** una consulta inicial o una nueva verificación con datos privados previamente visibles
- **WHEN** se espera la respuesta o llega un rechazo, un objeto incompleto o un rol desconocido
- **THEN** se protegen controles y datos privados. Ante error o identidad inválida según CA-3, incluido yo ausente, se retiran los datos privados y se permite volver a comprobar sin anunciar cierre ni interpretar yo como null. Se conservan las funciones públicas.

### Requirement: Inicio de sesión

El frontend SHALL autenticar mediante variables sin exponer credenciales.

#### Scenario: CA-6 Acceso en ambas pantallas

- **GIVEN** un visitante anónimo en el sitio público o el panel
- **WHEN** elige iniciar sesión
- **THEN** desde navegación y reseñas se accede a la misma sección integrada del sitio sin navegar ni perder estado. El panel conserva su propio formulario.

#### Scenario: CA-7 Formulario incompleto

- **GIVEN** usuario o contraseña vacíos
- **WHEN** se intenta enviar
- **THEN** se informa localmente sin invocar login ni transformar las credenciales.

#### Scenario: CA-8 Variables separadas

- **GIVEN** credenciales completas con caracteres especiales
- **WHEN** se envía el formulario
- **THEN** se invoca una vez IniciarSesion($usuario: String!, $contrasena: String!) con documento constante, valores separados sin alterar y selección login { id usuario nombre rol } con ambos argumentos.

#### Scenario: CA-9 Identidad confirmada

- **GIVEN** un intento vigente
- **WHEN** login devuelve una identidad que cumple todas las condiciones de CA-3
- **THEN** se actualizan identidad y controles sin recargar ni volver a consultar yo.

#### Scenario: CA-10 Credenciales rechazadas

- **GIVEN** un intento de login
- **WHEN** consultar rechaza con extensions.code UNAUTHENTICATED
- **THEN** se conserva el usuario y se permite corregirlo sin distinguir cuentas. El panel muestra «No pudimos iniciar sesión: Necesitás iniciar sesión.».

#### Scenario: CA-11 Validación y límite

- **GIVEN** un intento rechazado
- **WHEN** extensions.code es BAD_USER_INPUT o TOO_MANY_REQUESTS
- **THEN** se muestra el mensaje público y se conservan datos no sensibles sin reintentar ni calcular límites locales.

#### Scenario: CA-12 Secreto transitorio

- **GIVEN** los formularios público y administrativo con campo de tipo password
- **WHEN** se abren sin JavaScript o se envían con el manejador activo y el intento termina con éxito, rechazo o fallo
- **THEN** admin.html no muestra credenciales de demostración y ningún formulario permite enviar credenciales por URL aunque falle JavaScript. La contraseña se transmite exactamente como fue introducida, sin trim ni transformaciones, solo como variable. Se limpia tras cada intento enviado. No se guardan credenciales en almacenamiento persistente, estado compartido ni registros.

### Requirement: Presentación por rol

El frontend SHALL comunicar capacidades sin sustituir la autorización del servidor. La distribución de accesos de CA-13 a CA-16 queda sujeta a aprobación del equipo.

#### Scenario: CA-13 CLIENTE

- **GIVEN** una identidad CLIENTE
- **WHEN** se presentan sus controles
- **THEN** se reconoce la sesión para reseñas sin habilitar ni solicitar la cola o datos administrativos.

#### Scenario: CA-14 MOZO

- **GIVEN** una identidad MOZO
- **WHEN** se comunican permisos al consumidor
- **THEN** se permite consultar pedidos sin habilitar cambios de estado ni acceso administrativo.

#### Scenario: CA-15 BARISTA

- **GIVEN** una identidad BARISTA
- **WHEN** se comunican permisos al consumidor
- **THEN** se habilita la consulta y el cambio de estado de pedidos sin solicitar reportes, usuarios ni administración de productos.

#### Scenario: CA-16 ADMIN

- **GIVEN** el panel en espera de identidad
- **WHEN** se confirma el rol ADMIN
- **THEN** solo entonces se habilita el panel y su carga administrativa. Tras el relevo por frontend-admin, se consulta únicamente el resumen inicial mediante ConsultarResumenAdmin. Las demás vistas se consultan bajo demanda al activar la pestaña o solicitar su actualización. Se comunican también las capacidades de consulta y cambio de estado.
Las operaciones administrativas pertenecen a frontend-admin y no constituyen nuevas operaciones de autenticación.

#### Scenario: CA-17 Identidad para reseñas

- **GIVEN** un visitante que conserva un borrador
- **WHEN** se inicia o termina una sesión de cualquier rol
- **THEN** se conserva la lectura y se comunica la aptitud de cualquier rol autenticado para publicar. Hasta el relevo por frontend-resenas se bloquea el POST REST heredado aun con sesión, por clic o Enter. Nunca se envía el borrador automáticamente tras el login ni se acepta autoría indicada por el formulario.

#### Scenario: CA-18 Permiso insuficiente

- **GIVEN** una operación protegida de la identidad vigente
- **WHEN** se comunica un rechazo con extensions.code FORBIDDEN
- **THEN** se muestra el mensaje público, se protege la acción y sus datos, se invalida la generación anterior y se verifican permisos sin cerrar automáticamente la sesión ni repetir la acción.

### Requirement: Cierre y vigencia

El frontend SHALL distinguir cierre confirmado, expiración e incertidumbre.

#### Scenario: CA-19 Solicitud de cierre

- **GIVEN** una sesión autenticada
- **WHEN** se solicita salir
- **THEN** se invoca una vez CerrarSesion mediante consultar para pedir logout sin argumentos, REST ni manipulación de cookies.

#### Scenario: CA-20 Cierre confirmado

- **GIVEN** una solicitud de cierre vigente
- **WHEN** logout es exactamente true
- **THEN** se ofrece iniciar sesión, se retiran identidad, datos y controles privados y se borra el borrador de reseña sin perder el carrito ni los pedidos públicos.

#### Scenario: CA-21 Expiración

- **GIVEN** una identidad confirmada
- **WHEN** una operación protegida vigente comunica extensions.code UNAUTHENTICATED o una comprobación vigente devuelve yo nulo
- **THEN** se invalida la identidad, se retiran datos privados y se ofrece iniciar sesión sin repetir la operación. Se conserva el borrador en memoria para la misma cuenta.

#### Scenario: CA-22 Resultado incierto

- **GIVEN** un inicio o cierre pendiente
- **WHEN** falla la red, llega extensions.code INTERNAL_SERVER_ERROR o el resultado es inválido, incluido logout falso o login incompleto
- **THEN** la sesión queda no verificada. Se retiran datos privados visibles y se bloquean controles privados. Se avisa y se ofrece ConsultarSesion sin afirmar éxito o cierre ni repetir la mutación. Si yo confirma ausencia tras una salida explícita incierta se aplica la limpieza de CA-20.

### Requirement: Privacidad y concurrencia

El frontend SHALL preservar el trabajo público y aplicar solo resultados vigentes.

#### Scenario: CA-23 Texto seguro

- **GIVEN** identidades o mensajes públicos con caracteres de marcado
- **WHEN** se muestran en una pantalla
- **THEN** se usa textContent o nodos de texto sin interpretar HTML ni presentar trazas, SQL o excepciones completas.

#### Scenario: CA-24 Continuidad del trabajo

- **GIVEN** carrito persistido, filtros, pedido consultado y formularios públicos en edición
- **WHEN** se inicia, cambia, cierra o vence la sesión o falla la autenticación
- **THEN** se conservan carrito, persistencia, filtros, pedido y formulario de pedido sin recargar ni vaciar el almacenamiento. El borrador de reseña permanece en memoria ante expiración o fallo, recuperable por la misma cuenta. Se borra al confirmar la salida explícita o antes de presentar otra cuenta. El primer login conserva el borrador anónimo sin enviarlo.

#### Scenario: CA-25 Mutación única

- **GIVEN** un login o logout en curso en una instancia de la página
- **WHEN** se intenta cualquiera de las dos mutaciones por doble clic, Enter o llamada directa desde otro consumidor
- **THEN** un único bloqueo lógico impide iniciar o encolar otra mutación y ambos controles quedan visualmente deshabilitados. Se indica la operación y se restauran controles al finalizar, incluso ante errores. Login y logout nunca se solapan.

#### Scenario: CA-26 Respuestas obsoletas

- **GIVEN** una consulta de sesión o una operación privada cuyo consumidor capturó la generación al iniciarla
- **WHEN** llega un éxito o error tardío tras una consulta superada, cambio de cuenta, cierre, pérdida de permisos o nueva autenticación con la misma cuenta
- **THEN** se descarta la consulta superada. Antes de aplicar datos, errores o finalizaciones privadas, el consumidor compara la generación capturada con la última notificada y verifica identidad y permiso vigentes. Un resultado obsoleto, incluido UNAUTHENTICATED, no altera identidad, datos, mensajes, carga ni controles.
Las pruebas de integración distinguen ConsultarSesion, IniciarSesion y CerrarSesion de las operaciones administrativas mediante su nombre GraphQL, conservando las verificaciones de cantidad, orden y exclusión. Las pruebas de privacidad cargan explícitamente las vistas correspondientes antes de comprobar la retirada de datos y el descarte de respuestas obsoletas.
