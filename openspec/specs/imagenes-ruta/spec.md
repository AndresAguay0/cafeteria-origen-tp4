# imagenes-ruta Specification

## Purpose

Define la ruta REST de subida de imágenes del panel de administración: `POST /api/admin/imagenes`, con las validaciones y respuestas que hoy tiene `POST /api/admin/subir-archivo`, que deja de existir.

Condiciones comunes a todos los escenarios:
- "Un ADMIN con sesión" es una sesión abierta en el `Map` `sesiones` con rol `admin` y un `csrfToken` conocido; la petición lleva su cookie `sid`.
- "Token válido" es ese `csrfToken`, enviado en la cabecera `X-CSRF-Token`. Si no se dice otra cosa, la petición lleva token válido, `Host: localhost` y `Origin: http://localhost`.
- El cuerpo es JSON `{ nombre, contenidoBase64 }`. "PNG válido" es un buffer que empieza con la firma PNG (`89 50 4E 47 0D 0A 1A 0A`); "JPEG válido", con `FF D8 FF`; "WEBP válido", con `RIFF????WEBP`.
- "Sin archivos nuevos" significa que la lista de archivos de `config.uploadsDir` es igual antes y después de la petición.
- Son rutas REST: los errores se indican con el status HTTP y el campo `error` del body, no con `extensions.code`.

## Requirements

### Requirement: Subida de imágenes en POST /api/admin/imagenes
La subida de imágenes del panel SHALL atenderse en `POST /api/admin/imagenes`, con las validaciones, mensajes y respuestas actuales de la subida. Un rechazo MUST NOT escribir archivos. La ruta MUST seguir exigiendo token anti-CSRF, sesión y rol `admin`.

#### Scenario: CA-1 sube un PNG válido
- **GIVEN** un ADMIN con sesión
- **WHEN** envía `POST /api/admin/imagenes` con `nombre` `foto.png` y un PNG válido
- **THEN** recibe 201 con `mensaje` `Archivo subido.`, `url` de la forma `/uploads/<32 caracteres hex>.png` y `bytes` igual al tamaño del buffer
- **AND** el archivo existe en `config.uploadsDir` con los mismos bytes

#### Scenario: CA-2 acepta JPEG y WEBP
- **GIVEN** un ADMIN con sesión
- **WHEN** envía un JPEG válido con `nombre` `foto.jpg`, otro con `foto.jpeg` y un WEBP válido con `foto.webp`
- **THEN** cada caso recibe 201, con `url` terminada en `.jpg`, `.jpg` y `.webp`

#### Scenario: CA-3 rechaza un cuerpo sin archivo
- **GIVEN** un ADMIN con sesión
- **WHEN** envía un cuerpo sin `nombre`, otro sin `contenidoBase64`, otro con alguno de los dos vacío y otro con alguno que no es string
- **THEN** cada caso recibe 400 con `error` `Falta el archivo.`
- **AND** sin archivos nuevos

#### Scenario: CA-4 rechaza una extensión fuera de la lista
- **GIVEN** un ADMIN con sesión
- **WHEN** envía un PNG válido con `nombre` `foto.html`, `foto.svg`, `foto.gif` y `foto` (sin extensión)
- **THEN** cada caso recibe 400 con `error` `Formato de archivo no permitido.`
- **AND** sin archivos nuevos

#### Scenario: CA-5 rechaza un contenido que no es base64
- **GIVEN** un ADMIN con sesión
- **WHEN** envía `nombre` `foto.png` y un `contenidoBase64` con caracteres fuera del alfabeto base64 o con un largo que no es múltiplo de 4
- **THEN** recibe 400 con `error` `El contenido del archivo no es válido.`
- **AND** sin archivos nuevos

#### Scenario: CA-6 aplica el límite de 700 KiB
- **GIVEN** un ADMIN con sesión
- **WHEN** envía un PNG válido de 716.800 bytes y otro de 716.801 bytes
- **THEN** el primero recibe 201
- **AND** el segundo recibe 400 con `error` `El archivo supera el tamaño permitido o está vacío.`, sin archivos nuevos

#### Scenario: CA-7 rechaza un contenido que no es una imagen permitida
- **GIVEN** un ADMIN con sesión
- **WHEN** envía `nombre` `foto.png` con el contenido `<script>alert(1)</script>` en base64
- **THEN** recibe 400 con `error` `El contenido no corresponde a una imagen permitida.`
- **AND** sin archivos nuevos

#### Scenario: CA-8 rechaza una extensión que no coincide con el contenido
- **GIVEN** un ADMIN con sesión
- **WHEN** envía un JPEG válido con `nombre` `foto.png` y un PNG válido con `nombre` `foto.webp`
- **THEN** cada caso recibe 400 con `error` `La extensión no coincide con el contenido.`
- **AND** sin archivos nuevos

#### Scenario: CA-9 ignora el nombre del cliente al guardar
- **GIVEN** un ADMIN con sesión
- **WHEN** envía un PNG válido con `nombre` `../../pwned-imagenes.png`
- **THEN** recibe 201 con `url` de la forma `/uploads/<32 caracteres hex>.png`, sin `..` ni `pwned`
- **AND** no existe `pwned-imagenes.png` fuera de `config.uploadsDir`

#### Scenario: CA-10 exige sesión y rol admin
- **GIVEN** un PNG válido
- **WHEN** se envía `POST /api/admin/imagenes` sin sesión, y después con sesión de `cliente`, `mozo` y `barista` y token válido de esa sesión
- **THEN** sin sesión recibe 401 con `error` `Necesitás iniciar sesión.`
- **AND** cada otro rol recibe 403 con `error` `No tenés permisos para esta operación.`
- **AND** sin archivos nuevos

#### Scenario: CA-11 exige token anti-CSRF y mismo origen
- **GIVEN** un ADMIN con sesión y un PNG válido
- **WHEN** envía `POST /api/admin/imagenes` sin token, con un token incorrecto y con token válido pero `Origin: http://evil.example`
- **THEN** los dos primeros casos reciben 403 con `error` `Token anti-CSRF inválido o faltante.`
- **AND** el tercero recibe 403 con `error` `Origen no permitido (CSRF).`
- **AND** sin archivos nuevos

### Requirement: POST /api/admin/subir-archivo deja de existir
`POST /api/admin/subir-archivo` MUST NOT atender subidas. La ruta retirada SHALL responder con el 404 de las rutas inexistentes de `/api`, con o sin sesión, sin ejecutar los controles de un router administrativo general.

#### Scenario: CA-12 la ruta vieja responde 404
- **GIVEN** un ADMIN con sesión
- **WHEN** envía `POST /api/admin/subir-archivo` con `nombre` `foto.png`, un PNG válido y token válido
- **AND** se repite como visitante sin sesión ni token
- **THEN** recibe 404 con `error` `Ruta no encontrada.`
- **AND** sin archivos nuevos

### Requirement: Regresión TP4 de escritura confinada
La prueba SHALL usar POST /api/admin/imagenes con JSON nombre y contenidoBase64, sesión ADMIN verificada, mismo origen y X-CSRF-Token propio obtenido por GraphQL. MUST aislar config.uploadsDir, vigilar destinos externos y limpiar los archivos propios incluso ante fallo.

#### Scenario: CA-73 rechazo de HTML con ambos nombres
- **GIVEN** el contenido HTML ejecutable del caso heredado codificado en base64 y el estado inicial del sistema de archivos
- **WHEN** se presenta por separado como `prueba.html` y `../../pwned-prueba.html`
- **THEN** cada respuesta es 400 con error `Formato de archivo no permitido.` sin URL ni escrituras dentro o fuera del directorio

#### Scenario: CA-74 nombre peligroso con contenido permitido
- **GIVEN** un PNG válido dentro de 700 KiB
- **WHEN** se presenta como `../../pwned-imagenes.png`
- **THEN** recibe 201 con mensaje `Archivo subido.`, bytes iguales al tamaño y url de forma `/uploads/<32 caracteres hex>.png` sin puntos dobles ni pwned
- **AND** existe exactamente un archivo nuevo con ese nombre generado, ruta real dentro del directorio y bytes idénticos, sin escritura externa y con estado inicial restaurado tras la limpieza
