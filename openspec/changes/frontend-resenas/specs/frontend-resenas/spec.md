# Reseñas del sitio público

## Purpose

Consultar opiniones públicas y publicar con una sesión confirmada sin perder el trabajo ni exponer borradores entre cuentas.

## ADDED Requirements

### Requirement: Consulta pública

El frontend SHALL consultar y validar la colección completa antes de reemplazar la vista.

#### Scenario: CA-1 Carga inicial

- **GIVEN** el sitio público con cualquier estado de sesión
- **WHEN** se inicializan las reseñas
- **THEN** se indica la carga y se invoca una sola vez ConsultarResenas mediante globalThis.consultar sin esperar a yo, fetch directo ni GET REST.

#### Scenario: CA-2 Selección y límite

- **GIVEN** una carga inicial, posterior al éxito o manual
- **WHEN** se prepara la consulta
- **THEN** el documento constante ConsultarResenas($limit: Int!) usa limit igual a 50 como variable separada y selecciona exclusivamente autor, texto y puntaje de resenas.

#### Scenario: CA-3 Tarjetas históricas

- **GIVEN** reseñas válidas, incluso con textos históricos que exceden 500 caracteres
- **WHEN** se aplica la respuesta vigente
- **THEN** se mantienen orden, clases, autor y texto literales y de una a cinco estrellas según el puntaje, sin aplicar retroactivamente las reglas de entrada.

#### Scenario: CA-4 Ausencia confirmada

- **GIVEN** una consulta vigente
- **WHEN** resenas es un arreglo vacío
- **THEN** se muestra «Todavía no hay reseñas. ¡Sé el primero!» y el formulario conserva su estado.

#### Scenario: CA-5 Carga fallida y recuperación manual

- **GIVEN** una primera carga o actualización con vista previa
- **WHEN** la consulta falla o resenas falta, no es un arreglo, supera 50 elementos o contiene un elemento no objeto, autor o texto no textual o puntaje no entero numérico de 1 a 5
- **THEN** se avisa sin inventar valores, simular ausencia ni sustituir parcial o totalmente la última vista válida. «Actualizar reseñas» permite ejecutar una nueva consulta sin mutaciones en ambos casos.

### Requirement: Formulario y acceso

El frontend SHALL preservar la lectura pública y validar cada publicación antes del envío.

#### Scenario: CA-6 Autor de sesión

- **GIVEN** el formulario migrado
- **WHEN** se prepara una opinión
- **THEN** no existe autor editable ni se utiliza una identidad introducida en el navegador para atribuir la reseña. El backend determina el autor.

#### Scenario: CA-7 Sesión sin confirmar

- **GIVEN** una sesión anónima, en verificación o no verificada
- **WHEN** se intenta publicar
- **THEN** se impide la mutación y se ofrece iniciar o verificar sesión cuando corresponda. La lectura sigue disponible y se permite preparar un borrador anónimo sin exponer ni sobrescribir el de otra identidad.

#### Scenario: CA-8 Roles autenticados

- **GIVEN** una notificación de globalThis.sesion con identidad confirmada CLIENTE, MOZO, BARISTA o ADMIN
- **WHEN** están disponibles las dependencias y no hay otra publicación pendiente
- **THEN** se permite publicar solo por acción expresa, sin invocar yo ni enviar tras el login automáticamente.

#### Scenario: CA-9 Longitud y contenido

- **GIVEN** textos de 0, 1, 2, 280, 281, 500 y 501 puntos de código Unicode, textos compuestos únicamente por espacios, textos con U+0000 y textos válidos con espacios exteriores, comillas, marcado o saltos de línea
- **WHEN** se valida incluso eludiendo los controles HTML
- **THEN** se rechazan sin mutación textos vacíos, superiores a 500 puntos de código Unicode, compuestos únicamente por espacios o que contengan U+0000. Los espacios exteriores cuentan para el límite. Los textos válidos se envían exactamente como se obtuvieron, sin recorte, truncamiento, escape manual ni transformación.

#### Scenario: CA-10 Puntaje estricto

- **GIVEN** un selector válido o manipulado
- **WHEN** se verifica el puntaje
- **THEN** solo se convierten a enteros las cadenas exactas del 1 al 5. Se bloquean vacíos, valores fuera de rango, fracciones, exponentes, ceros iniciales, espacios y tipos incorrectos.

### Requirement: Publicación y actualización

El frontend SHALL separar la creación autenticada de la recarga del listado.

#### Scenario: CA-11 Variables mínimas

- **GIVEN** sesión vigente y formulario válido
- **WHEN** se confirma el envío
- **THEN** se llama a consultar con PublicarResena($texto: String!, $puntaje: Int!), documento constante y variables separadas texto y puntaje, sin autor ni identidad. Solo se selecciona id de crearResena.

#### Scenario: CA-12 Relevo seguro de REST

- **GIVEN** el formulario con JavaScript ausente, dependencias incompletas o integración lista
- **WHEN** se pulsa el botón o Enter
- **THEN** se impide el envío convencional de datos por URL y se bloquea la publicación hasta disponer de la integración segura. Solo se admite GraphQL sin manejadores REST ni fallback tras fallar, respetando CA-17 de frontend-sesion.

#### Scenario: CA-13 Exclusión de publicaciones

- **GIVEN** un envío en curso, incluso si cambia la generación de sesión
- **WHEN** se repite un clic, se pulsa Enter o se invoca directamente el manejador
- **THEN** desde antes de llamar al cliente se bloquean lógica y visualmente el envío y la edición de texto y puntaje correspondientes. Se indica la publicación y no se ejecuta ni encola otra mutación en la página hasta finalizar la anterior.

#### Scenario: CA-14 Creación confirmada

- **GIVEN** un envío vigente de la identidad autorizada
- **WHEN** crearResena devuelve un objeto con id textual no vacío ni solo espacios
- **THEN** se muestra «¡Gracias por tu reseña!», se limpia exclusivamente el borrador enviado con su advertencia, se restablece el puntaje a 5 y se solicita una única actualización pública.

#### Scenario: CA-15 Fallo posterior al éxito

- **GIVEN** una publicación confirmada
- **WHEN** la recarga del listado falla o es inválida
- **THEN** se mantiene el agradecimiento y el último listado válido, se informa el fallo por separado y se permite actualizar manualmente solo el listado, sin restaurar el borrador ni repetir la publicación.

### Requirement: Rechazos y privacidad

El frontend SHALL distinguir rechazos confirmados de resultados inciertos y respetar las transiciones de sesión.

#### Scenario: CA-16 Rechazo confirmado

- **GIVEN** una publicación vigente
- **WHEN** se confirma el rechazo con extensions.code BAD_USER_INPUT o TOO_MANY_REQUESTS
- **THEN** se muestra el mensaje público de consultar, se conservan texto y puntaje y se restauran controles permitidos sin reintentar.

#### Scenario: CA-17 Expiración

- **GIVEN** una publicación de la generación actual
- **WHEN** se recibe un rechazo vigente con extensions.code UNAUTHENTICATED
- **THEN** se comunica a sesion.informarError con la generación capturada, se protege el borrador y se permite reautenticarse sin volver a publicar automáticamente.

#### Scenario: CA-18 Permiso insuficiente

- **GIVEN** una publicación vigente
- **WHEN** se recibe extensions.code FORBIDDEN
- **THEN** se comunica el rechazo a sesion.informarError con la generación original y se protege la acción y el borrador según el estado notificado, sin cerrar automáticamente la sesión ni repetir la operación.

#### Scenario: CA-19 Creación incierta

- **GIVEN** una mutación enviada cuya creación no puede descartarse
- **WHEN** falla la red, se recibe extensions.code INTERNAL_SERVER_ERROR, un rechazo parcial sin confirmación o una creación ausente, nula o con id inválido
- **THEN** se conserva con el borrador «No pudimos confirmar la publicación. Si volvés a enviarla, podrías duplicar la reseña.». Se permite consultar manualmente sin mutar, reintentar automáticamente ni deducir éxito o quitar el aviso por coincidencias de autor, texto y puntaje.

#### Scenario: CA-20 Privacidad del borrador

- **GIVEN** un borrador con texto, puntaje y posible aviso de incertidumbre
- **WHEN** cambia el estado de sesión
- **THEN** se conserva solo en memoria, sin localStorage ni sessionStorage. El primer login conserva el anónimo. Ante fallo, expiración, verificación pendiente o salida incierta se protege el borrador asociado fuera de los controles visibles. Las ediciones posteriores se conservan por separado, sin sobrescribir el borrador protegido mientras no se confirme la identidad. Al confirmar la misma cuenta se recupera el borrador aplicando únicamente los campos editados, incluida una eliminación voluntaria del texto. Ante otra cuenta o cierre explícito confirmado, incluido yo nulo posterior a ese cierre incierto, se eliminan el borrador, sus ediciones pendientes y su aviso. Nunca se publica automáticamente.

### Requirement: Seguridad y concurrencia

El frontend SHALL preservar la interfaz y descartar efectos obsoletos.

#### Scenario: CA-21 Texto seguro

- **GIVEN** autores, textos, identidades y mensajes con caracteres de marcado
- **WHEN** se presentan en pantalla
- **THEN** se usa textContent o nodos de texto sin interpretar HTML, escapar dos veces ni revelar excepciones completas, SQL o trazas.

#### Scenario: CA-22 Consultas independientes

- **GIVEN** consultas públicas consecutivas
- **WHEN** llegan resultados, errores o finalizaciones fuera de orden o cambia la cuenta
- **THEN** solo el identificador de la última consulta controla listado, aviso de carga y estado de consulta. Un cambio de identidad por sí solo no invalida la lectura.

#### Scenario: CA-23 Mutaciones obsoletas

- **GIVEN** un envío identificado independientemente de la consulta pública y asociado a generación, usuario y permiso
- **WHEN** pierde vigencia por cierre, cambio de cuenta, pérdida de permiso o nuevo login del mismo usuario
- **THEN** en la transición se conserva la advertencia de incertidumbre si el borrador debe protegerse. Se comprueba la vigencia antes de cada efecto. Se descartan los resultados antiguos sin recuperar datos, mensajes ni borradores anteriores y sin alterar la identidad ni el listado. Nunca se comunica UNAUTHENTICATED obsoleto a informarError. La finalización libera únicamente el bloqueo de su propia operación y deja intacto cualquier otro. Al liberarse el bloqueo, la vista actual reevalúa inmediatamente la disponibilidad del formulario sin interacción adicional. Habilita el envío si la sesión actual está autenticada, conserva el permiso para publicar y no hay otra mutación de publicación activa. En los demás casos mantiene el envío bloqueado.

#### Scenario: CA-24 Continuidad pública

- **GIVEN** catálogo, filtros, carrito persistido y pedidos públicos en uso
- **WHEN** se consulta, actualiza o publica, cambia la sesión o falla una operación
- **THEN** se mantienen catálogo, filtros, carrito, cantidades, persistencia, formularios y seguimiento de pedidos sin recargar ni reinicializar otras secciones.
