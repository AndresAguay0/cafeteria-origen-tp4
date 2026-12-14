# Diseño de sesión en el navegador

## Context

El panel usa POST /api/auth/login, GET /api/auth/yo y POST /api/auth/logout. El sitio público no tiene acceso propio. En GraphQL, la ausencia normal de sesión es un valor nulo explícito (decisión 6). El navegador conserva la cookie sid del TP4 y el servidor determina vigencia, regeneración y permisos.

## Goals / Non-Goals

Compartir la identidad en cada página y conservar el trabajo público durante cambios de sesión. No implementar registro, sincronización automática entre pestañas, temporizadores de expiración, transporte HTTP, autorización de resolvers ni migraciones de otras pantallas.

## Decisions

### Recuperación e identidad (CA-1 a CA-5)

1. Usar un script clásico compartido `src/public/js/sesion.js`, cargado después de `graphql.js` y antes del consumidor. La identidad vive en memoria por página. Al navegar se vuelve a consultar la sesión.
2. Mantener auxiliares privados y exponer únicamente `globalThis.sesion`. Cada pantalla se suscribe una vez. La primera suscripción inicia la consulta inicial, compartida por los demás consumidores. El componente gestiona identidad y concurrencia. Cada pantalla retira o representa sus propios datos.

   | Método | Contrato |
   |---|---|
   | `suscribir(receptor)` | Entrega de inmediato el estado actual y luego cada transición de forma síncrona. Devuelve una función para cancelar la suscripción. |
   | `verificar()` | Consulta yo al volver a comprobar la sesión. Comparte la consulta en curso y no inicia consultas durante una mutación. |
   | `iniciar(usuario, contrasena)` | Solicita login con los valores del formulario. |
   | `cerrar()` | Solicita logout. Comparte el bloqueo de iniciar. |
   | `informarError(generacion, error)` | Procesa rechazos privados vigentes según el punto 13. Ignora los obsoletos. |

   Las tres operaciones asíncronas notifican el resultado por suscripción y devuelven una promesa de finalización. Los consumidores no renderizan desde esa promesa. Cada aviso entrega una copia de solo lectura con estado, identidad validada o null, generación, operación pendiente o null, motivo de transición y mensaje público opcional. Nunca incluye la contraseña, las variables del formulario ni el error original.
3. Usar exclusivamente `globalThis.consultar(operacion, variables)`. El cliente gestiona mismo origen, JSON, errores incluso con HTTP 200 y respuestas parciales. No leer ni escribir cookies, copiar sid, persistir roles ni generar tokens de sesión.
4. Centralizar tres documentos constantes de sesión. La consulta `ConsultarSesion` pide `yo`. La mutación `IniciarSesion($usuario: String!, $contrasena: String!)` pasa ambas variables a los argumentos homónimos de `login`. La mutación `CerrarSesion` pide `logout`. Las operaciones sin argumentos no necesitan variables ficticias.
5. Seleccionar en login y yo solo `id usuario nombre rol`. Validar sin coerción. Exigir id y usuario textuales no vacíos ni compuestos solo de espacios, nombre explícitamente presente de tipo string o null y rol exactamente CLIENTE, MOZO, BARISTA o ADMIN. Mostrar usuario si nombre es nulo o está en blanco (decisión 3). No aceptar campos ausentes, tipos incorrectos ni roles desconocidos.
6. Distinguir verificando, anónima, autenticada y no verificada. Solo una identidad válida habilita acciones privadas. Retirar de la vista y las cachés privadas los datos anteriores al perder la verificación. Solo `yo: null` explícito confirma ausencia en la consulta. Un fallo o respuesta inválida permite volver a verificar sin anunciar un cierre.
7. Hacer una sola consulta inicial por página aunque haya varios consumidores. No condicionar el catálogo, los pedidos públicos ni la lectura de reseñas al resultado.

### Inicio de sesión (CA-6 a CA-12)

8. Integrar en index.html una sección accesible desde navegación y reseñas sin cambiar de página. Conservar el formulario del panel y quitar de admin.html las credenciales de demostración. En ambos formularios impedir el envío nativo por URL incluso sin JavaScript mediante controles inicialmente deshabilitados hasta registrar el manejador y sin nombres serializables para las credenciales. Conservar el usuario solo en el formulario para corregirlo. Vaciar la contraseña tras cada intento enviado, con cualquier resultado. No aplicar trim ni transformaciones a la contraseña. No guardar las credenciales en registros, almacenamiento persistente ni estado compartido. El usuario devuelto en la identidad procede del servidor.
9. Adaptar username y password a las variables usuario y contrasena. Impedir campos vacíos sin replicar el contador de B (decisión 35). Usar el usuario confirmado por login sin una segunda consulta automática.
10. Consumir el Error público de consultar mediante message y, si existe, extensions.code. En el panel, ante credenciales inválidas, anteponer «No pudimos iniciar sesión: » al mensaje público «Necesitás iniciar sesión.» (decisiones 16, 30, 31 y 33). No reconstruir la tabla de mensajes ni reflejar entradas. El contrato depende de formatError. No calcular plazos de desbloqueo.

### Presentación y permisos (CA-13 a CA-18)

11. Propuesta sujeta a aprobación del equipo para CA-13 a CA-16. Reservar el panel completo y su carga de datos a ADMIN. Comunicar capacidad de lectura de pedidos a MOZO, BARISTA y ADMIN y cambio de estado solo a BARISTA y ADMIN. CLIENTE conserva las acciones públicas y las de cuenta. Un rol desconocido no habilita acceso. El servidor controla cada operación (decisiones 2, 13 y 28).
12. Cualquier rol autenticado podrá publicar mediante frontend-resenas. La autoría se obtiene de la sesión (decisión 21). Si el formulario heredado sigue presente, deshabilitar su publicación y bloquear también el manejador POST /api/comentarios, incluido Enter, para todos los roles. Mantener lectura y edición del borrador. Coordinar el relevo con frontend-resenas, que retirará el autor editable, validará y habilitará exclusivamente la mutación autenticada. La cola y sus botones pertenecen a frontend-barra. La gestión del panel corresponde a frontend-admin.
13. Distinguir FORBIDDEN, que conserva la identidad y restringe la acción, de UNAUTHENTICATED en una operación protegida vigente, que invalida la identidad. Un rechazo de credenciales durante login se trata en el formulario. No convertir todos los errores en un cierre de sesión. Ante FORBIDDEN vigente retirar datos y controles de la acción afectada, invalidar su generación y solicitar una verificación de permisos sin repetir la acción. Conservar la sesión mientras se comprueba, con la vista privada protegida. TOO_MANY_REQUESTS solo presenta el mensaje público sin reintentar.

### Cierre y resultados inciertos (CA-19 a CA-22)

14. Solo logout igual a true confirma la mutación, incluso si la sesión ya no existía. Si una mutación pudo ejecutarse pero su resultado no se confirma por red, INTERNAL_SERVER_ERROR o datos inválidos, proteger la vista privada, avisar y ofrecer ConsultarSesion. No repetir mutaciones. Una consulta posterior determina el estado actual sin atribuirlo a la operación fallida.

### Privacidad y concurrencia (CA-23 a CA-26)

15. Usar textContent o nodos de texto. Retirar datos privados de la vista y cachés al cerrar, expirar o cambiar de cuenta. Mantener carrito, filtros y pedidos públicos sin recarga ni limpieza global. La pantalla de reseñas conserva el borrador solo en memoria, asociado al último ID confirmado si lo hay. Ante expiración o fallo, ocultar el borrador asociado hasta verificar la misma cuenta. Conservar el anónimo en el primer login. Borrar antes de mostrar una cuenta distinta o al confirmar una salida explícita, incluso si una consulta posterior al cierre incierto confirma ausencia. Nunca publicar automáticamente.
16. Adquirir un único bloqueo lógico por página antes de invocar login o logout y deshabilitar ambos controles hasta finalizar. Ignorar clics, Enter y llamadas directas incompatibles sin encolarlas. Liberar el bloqueo en toda salida. Ignorar una respuesta no evita que el navegador aplique su cookie.

   Incrementar la generación antes de cada mutación, al invalidar la identidad, al cambiar de cuenta o rol y al perder permisos, incluso si luego vuelve el mismo ID. Cada consumidor captura la generación notificada al iniciar una operación privada y la compara con la última recibida antes de cada actualización, también en errores y finalización. Exigir además identidad autenticada y permiso vigente. Descartar resultados antiguos sin tocar datos, mensajes, carga ni controles. Pasar la generación original a informarError. Invalidar las consultas yo anteriores al iniciar una mutación y comprobar su vigencia antes de notificar.

## Risks / Trade-offs

- Validar con el equipo la distribución de accesos del punto 11. Una futura sección de cuenta ofrecerá a todos los roles autenticados el cambio de contraseña propia (decisión 29), fuera de este cambio.
- Coordinar con B y C la protección CSRF. Las operaciones GraphQL usan el transporte JSON del cliente y la protección de Apollo. GET /api/auth/csrf-token se conserva por decisión 17 para la subida. Resolver por separado la ruta POST /api/admin/imagenes de la consigna frente a /api/admin/subir-archivo del TP4 y su centralización. No introducir fetch ni solicitar un token REST en cada operación de sesión. Invalidar cualquier token CSRF temporal al cerrar, perder o regenerar la sesión o cambiar de identidad. Obtener otro solo cuando la operación REST autorizada lo requiera.
- Para pruebas aisladas simular consultar y controlar el orden de sus resultados. Coordinar con E Vitest, DOM, aislamiento de globales y ejecución sin Docker. La integración real requiere la implementación de consultar en cliente-graphql, el endpoint y los resolvers login, logout y yo de B y pantallas consumidoras. E cubre el recorrido con cookie real. No duplicar pruebas del transporte, intentos, cookies, CSRF ni permisos del servidor.
