# Diseño de reseñas

## Context

La decisión 9 limita colecciones a 50 por defecto y 100 como máximo. La decisión 21 atribuye la reseña a la sesión. La decisión 24 y la consigna fijan entre 1 y 500 caracteres. El HTML del TP4 acepta de 3 a 280. El servicio REST acepta de 3 a 1000 tras aplicar trim, guarda el texto recortado y exige un autor de 2 a 40 caracteres. La tabla admite campos nulos que el schema declara obligatorios. Estas diferencias requieren coordinación con backend.

## Goals / Non-Goals

Mantener lectura pública y publicación explícita para cualquier rol autenticado. Conservar el trabajo de otras secciones y las correcciones de XSS. Quedan fuera fechas, paginación adicional, edición, moderación y cambios de schema, servicios, resolvers, base de datos o decisiones compartidas. Reservar eliminarResena para frontend-admin sujeto a acuerdo.

## Decisions

1. **Ubicación.** Mantener la sección en index.html y sus funciones privadas en app.js sin agregar interfaces globales. Conservar tarjetas, clases, orden recibido, mensajes de carga y selector inicial en 5.
2. **Transporte.** Usar exclusivamente globalThis.consultar. Retirar los manejadores GET y POST de /api/comentarios sin fallback. No hacer fetch directo. El cliente ya trata HTTP 200 con errores y datos parciales.
3. **Documentos constantes.** Usar las dos operaciones siguientes con variables separadas, sin interpolación.

   ```graphql
   query ConsultarResenas($limit: Int!) {
     resenas(limit: $limit) { autor texto puntaje }
   }

   mutation PublicarResena($texto: String!, $puntaje: Int!) {
     crearResena(texto: $texto, puntaje: $puntaje) { id }
   }
   ```

4. **Lectura mínima.** Pedir solo los campos que se muestran. Crear tarjetas en el orden entregado con tantas estrellas como indique el puntaje. No ordenar ni completar campos en el navegador.
5. **Consulta independiente.** Enviar siempre limit igual a 50. Cargar al iniciar sin esperar a yo. Un botón «Actualizar reseñas» ajeno al envío permite consultar incluso tras el primer fallo, una actualización fallida o una publicación incierta. Solo inicia la query y conserva los avisos de publicación.
6. **Confirmación mínima.** Exigir una resolución vigente con crearResena objeto y un id textual no vacío ni solo espacios. No convertir otros tipos ni imponer un formato numérico. La selección exclusiva de id basta porque el listado se vuelve a consultar.
7. **Sustitución completa.** Validar un arreglo de hasta 50 objetos no nulos con autor y texto de tipo string y puntaje entero numérico de 1 a 5. No aplicar límites de entrada a textos o autores históricos. Preparar todas las tarjetas antes de sustituir la vista. Solo un arreglo vacío válido indica ausencia. Conservar la última vista válida, incluido su estado vacío, ante fallos.
8. **Autoría.** Eliminar el campo de autor y excluir cualquier identidad de las variables. El servidor deriva el autor de la sesión. Una identidad mostrada en el formulario es informativa.
9. **Sesión compartida.** Usar exclusivamente el contrato publicado de frontend-sesion en origin/spec/frontend-sesion, PR #35, commit d39bff1. Suscribirse con globalThis.sesion.suscribir y conservar la última notificación. No implementar yo, login ni logout. Comunicar UNAUTHENTICATED y FORBIDDEN vigentes mediante informarError con la generación capturada. Un rechazo de permisos no cierra la sesión automáticamente.
10. **Acceso y transición.** Según autorizacion-rol, leer sin sesión y admitir publicación explícita de CLIENTE, MOZO, BARISTA y ADMIN autenticados. Mientras falten las dependencias de publicación segura o la sesión esté pendiente, ausente o no verificada, bloquear el envío. Ofrecer acceso al formulario compartido. Respetar CA-17 de frontend-sesion sin modificarlo. Usar controles sin nombres serializables y envío inicialmente deshabilitado hasta registrar la prevención del envío convencional, para que una falla de JavaScript no exponga el borrador en la URL.
11. **Texto.** Aplicar las decisiones 24 y 42: entre 1 y 500 puntos de código Unicode, al menos un carácter que no sea espacio y ausencia de U+0000. Contar el contenido completo, incluidos los espacios exteriores. La validación previa al envío no depende de los límites HTML que cuentan unidades UTF-16. Enviar el contenido válido exactamente como se obtuvo, sin recortar, truncar, escapar manualmente ni normalizar.
12. **Puntaje.** Validar el valor original del selector contra las cadenas exactas 1, 2, 3, 4 y 5 antes de convertirlo a Int. Rechazar otras representaciones sin coerción permisiva.
13. **Texto seguro.** Usar textContent o nodos de texto para autor, texto, identidad y avisos. Consumir message y extensions.code públicos de cliente-graphql sin duplicar formatError ni presentar errores completos. Conservar la protección XSS del TP4.
14. **Borrador.** Mantener texto, puntaje y posible advertencia solo en memoria, nunca en localStorage o sessionStorage. Conservar el borrador anónimo durante el primer login. Asociarlo al ID confirmado. Ante expiración, fallo de autenticación, verificación pendiente o salida incierta, proteger el borrador asociado fuera de los controles visibles y evitar sobrescribirlo. Recuperarlo solo al confirmar la misma cuenta. Eliminarlo con su aviso antes de presentar otra cuenta o al confirmar una salida explícita, incluso mediante yo nulo después de un cierre incierto. Distinguir esto de la expiración por el motivo notificado. Nunca publicar al autenticar.
Las ediciones realizadas durante una sesión no confirmada se registran por campo en memoria, separadas del borrador protegido. Solo al confirmar el mismo ID se aplican las últimas ediciones de cada campo, distinguiendo un valor vacío voluntario de un campo no editado. Al cambiar de identidad o confirmar el cierre se descartan ambas versiones y el aviso. Conservar las regresiones de frontend-sesion CA-24.
15. **Exclusión por página.** Antes de invocar consultar, capturar el envío y adquirir un bloqueo lógico de transporte con dueño único. Mostrar «Publicando…», deshabilitar el envío y proteger texto y puntaje del formulario correspondiente. Impedir clics, Enter y manejadores repetidos sin encolar. Mantener la exclusión entre generaciones hasta que finalice la mutación. El cambio de sesión gestiona su propia vista. Al finalizar, incluso si el envío quedó obsoleto, liberar el bloqueo solo si su dueño coincide con el identificador de esa operación. Si pertenece a otra, dejarlo intacto. La liberación dispara inmediatamente una reevaluación del formulario por la vista vigente, sin esperar otra interacción. Habilitar el envío solo con sesión actual autenticada, permiso vigente para publicar y ninguna otra mutación de publicación activa. La reevaluación usa exclusivamente el estado actual, sin recuperar mensajes, borradores ni datos de la identidad anterior. Esto no garantiza idempotencia entre pestañas ni en el servidor.
16. **Éxito y recarga.** Con confirmación vigente, agradecer, limpiar solo el borrador enviado con su aviso y restablecer el puntaje en 5. Lanzar una sola consulta posterior. Mantener mensajes separados para publicación y listado. Si falla la consulta, conservar éxito y última vista, sin restaurar el envío ni repetirlo.
17. **Rechazo e incertidumbre.** Ante rechazo confirmado BAD_USER_INPUT o TOO_MANY_REQUESTS conservar valores y mostrar el mensaje público. Para rechazos de sesión aplicar las decisiones 9 y 14. Si no puede descartarse la creación por fallo de red, INTERNAL_SERVER_ERROR, respuesta parcial sin confirmación o resultado inválido, asociar al borrador «No pudimos confirmar la publicación. Si volvés a enviarla, podrías duplicar la reseña.». Una consulta manual o una coincidencia de autor, texto y puntaje no confirma la creación ni elimina la advertencia. Nunca reintentar automáticamente.
18. **Vigencia.** Numerar consultas públicas independientemente de las mutaciones. Solo la última consulta aplica éxito, error o finalización, sin invalidarse por cambiar de cuenta. Para publicaciones comprobar identificador de operación, generación, identidad y permiso antes de aplicar cualquier resultado o informarError, aun con el mismo ID tras reautenticar. Si la operación pierde vigencia pendiente, asociar la incertidumbre al borrador anterior en la propia transición cuando deba conservarse. Si corresponde eliminarlo, no recrearlo. Descartar efectos tardíos, incluido UNAUTHENTICATED, avisos, limpieza, recargas y cambios de controles. Mantener la liberación interna descrita en la decisión 15.

## Risks / Trade-offs

- Falta confirmar responsables de resenas, crearResena y eliminarResena. Coordinar primero las reseñas más recientes, compatibilidad del autor heredado, preservación del texto sin trim, tratamiento de solo espacios, conteo Unicode y registros históricos nulos. No corregirlos desde la vista.
- El PR #35 está pendiente de integración. Acordar los motivos concretos de transición con frontend-sesion y revisar su contrato al aprobarse. La integración requiere consultar de cliente-graphql, sesion.js, endpoint GraphQL y resolvers. Sin sesión disponible puede funcionar la lectura si está disponible consultar.
- Coordinar con E Vitest, entorno DOM, aislamiento de globales y ejecución sin Docker. Simular solo los contratos públicos. Verificar convivencia con frontend-catalogo y frontend-carrito-pedidos sin repetir pruebas de transporte, autenticación ni autorización del servidor.
