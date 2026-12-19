# Diseño de la cola de barra

## Context

La consigna exige una operación para los dos estados activos y una actualización cada diez segundos. El schema acepta un único estado por campo pedidos. Gestion-pedidos filtra antes de ordenar por ID descendente y limitar. Las decisiones 9, 14, 18 y 36 regulan colecciones, estados, mesas y alias. La autorización efectiva y las transiciones atómicas corresponden al servidor.

## Goals / Non-Goals

Mostrar únicamente los datos necesarios para preparar pedidos, mantener una cola utilizable y protegerla entre sesiones. No agregar filtros al schema, consultas individuales, transporte propio, suscripciones GraphQL ni acciones administrativas. Las políticas de interfaz y los puntos de coordinación siguientes son propuestas para revisión del equipo.

## Decisions

### Pantalla y contratos

1. **Pantalla independiente.** Usar src/public/barra.html y src/public/js/barra.js con auxiliares privados. Cargar scripts clásicos graphql.js, sesion.js y barra.js en ese orden, sin app.js ni admin.js.
2. **Presentación.** Reutilizar styles.css, tarjetas, insignias, botones, mensajes de estado y estilos del panel. Mostrar dos columnas en pantallas amplias y apilarlas en pantallas pequeñas. Indicar estado mediante texto además del color. Preservar el foco en actualizaciones cuando siga existiendo el control.
3. **Transporte.** Usar exclusivamente globalThis.consultar con documentos constantes nombrados y variables separadas. Reutilizar sus mensajes públicos y extensions.code, incluido el rechazo de datos parciales. No duplicar normalización, usar fetch directo ni recurrir a GET o PATCH REST.
4. **Consulta conjunta.** Una invocación de ConsultarBarra con dos alias raíz, ambos con orden ASC y sin filtro de mesa. Enviar estadoPendiente igual a PENDIENTE y estadoPreparacion igual a EN_PREPARACION, con limit igual a 50. Es una sola operación sin batching. Según las decisiones 36, 49 y 50, utiliza dos alias, profundidad 4 y costo esperado 802. Confirmar estos valores con C durante la integración real.

   ```graphql
   query ConsultarBarra(
    $estadoPendiente: EstadoPedido!
    $estadoPreparacion: EstadoPedido!
    $limit: Int!
  ) {
    pendientes: pedidos(
      estado: $estadoPendiente
      limit: $limit
      orden: ASC
    ) {
      id
      estado
      mesa { numero }
      items {
        cantidad
        producto { nombre }
      }
    }
    enPreparacion: pedidos(
      estado: $estadoPreparacion
      limit: $limit
      orden: ASC
    ) {
      id
      estado
      mesa { numero }
      items {
        cantidad
        producto { nombre }
      }
    }
  }
   ```

5. **Selección mínima.** El estado permite comprobar el filtro de cada columna. El ID identifica el pedido, mesa nula indica retiro y cada línea muestra cantidad y nombre. Excluir cliente, importes, fechas, campos administrativos y Mesa.pedidos. No consultar el catálogo ni cargar relaciones por separado.
6. **Cobertura.** Enviar limit igual a 50 y orden ASC por estado. Rotular los contadores como pedidos visibles. Si una lista alcanza 50, avisar que podrían existir pedidos adicionales en ese estado. No afirmar que se recuperó la cola completa ni inferir cantidades omitidas.
7. **Orden.** Solicitar los pedidos de menor ID mediante orden ASC antes de aplicar el límite, según la decisión 50. Mostrar los IDs numéricamente menores primero en cada columna, manteniéndolos como texto para GraphQL. Ordenar una copia de la colección recibida.
8. **Validación conjunta.** Antes de sustituir ambas columnas validar dos arreglos de hasta 50 objetos, ID textual decimal positivo dentro de 1 a 2147483647 y unicidad por valor dentro y entre columnas. Exigir estado coincidente, mesa explícitamente nula u objeto con numero entero de 1 a 20, items como arreglo y cada línea con cantidad entera positiva y producto.nombre textual utilizable. Preservar orden, repeticiones, productos inactivos y cantidades históricas superiores a 20. No fusionar, truncar ni inventar datos. Provisionalmente tratar un pedido sin líneas como incompleto y bloquear la actualización y sus acciones hasta acordarlo con Alesio. Un duplicado entre alias invalida la lectura. Una sola operación no garantiza una fotografía transaccional ni permite detectar todas las omisiones.

### Identidad y acciones

9. **Sesión compartida.** Planificar con el contrato publicado de frontend-sesion (PR #35, d39bff1). Suscribirse una vez con globalThis.sesion.suscribir. Delegar iniciar, cerrar, verificar e informarError al componente. Integrar el formulario sin consulta yo propia ni gestión de cookies. Evitar envíos convencionales por URL incluso sin JavaScript, sin nombres serializables para las credenciales y con controles inactivos hasta registrar el manejador seguro.
10. **Permisos.** Exigir identidad confirmada. MOZO consulta y actualiza, BARISTA y ADMIN también escriben. CLIENTE, roles desconocidos y sesiones no confirmadas no acceden. Comprobar permisos tanto al mostrar controles como al actuar. El backend sigue validando cada operación.
11. **Destinos.** Ofrecer «Comenzar preparación» para PENDIENTE y «Marcar como listo» para EN_PREPARACION. Derivar el destino de la última tarjeta validada y vigente, sin confiar en el DOM. Reservar cancelación y entrega para la interfaz que acuerde el equipo.
12. **Confirmación.** Enviar el ID textual y el destino enum. Seleccionar exclusivamente id y estado. Exigir que cambiarEstadoPedido sea un objeto vigente con ambos valores exactamente iguales a los enviados, sin coerción. No mover tarjetas antes de confirmar.

   ```graphql
   mutation CambiarEstadoBarra($id: ID!, $estado: EstadoPedido!) {
     cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
   }
   ```

### Coordinación de lecturas y escrituras

13. **Reloj.** Realizar una lectura inmediata al confirmar acceso. Mantener un solo temporizador periódico de 10.000 ms por página activa y autorizada. Omitir turnos ocupados sin recuperarlos. No introducir pausa específica por pestaña oculta. Los temporizadores del navegador pueden demorarse, especialmente en segundo plano. La frecuencia no garantiza una respuesta cada diez segundos.
14. **Disparadores.** Actualizar manualmente solo si hay lectura autorizada y transporte libre. Reiniciar el intervalo desde el inicio de esa consulta, no desde su respuesta. Una reconciliación reinicia también el ciclo desde su inicio. Mostrar carga sin borrar datos autorizados y cambiar la hora de última lectura solo al aceptar las dos colecciones. Al abandonar o desmontar, cancelar temporizador y suscripción e invalidar resultados.
15. **Exclusión por página.** Adquirir un bloqueo lógico con propietario único y reflejarlo visualmente antes de invocar consultar. Solo una lectura de cola o mutación de barra en curso, incluso al cambiar de generación. No encolar clics, teclado, cambios ni turnos. Al terminar el transporte de la mutación vigente priorizar la única lectura de reconciliación cuando corresponda, sin permitir escrituras intermedias. Una inicialización pendiente de otra generación sustituye a cualquier reconciliación obsoleta.
16. **Cambio confirmado.** Mover la tarjeta a preparación o retirarla si llegó a LISTO, sin perder otras tarjetas ni alterar la hora de lectura completa. Reflejar el recuento visible y conservar avisos de cobertura hasta reconciliar. La proyección local no es una respuesta de los alias. Lanzar una sola consulta conjunta. Si falla por un error recuperable, conservar confirmación y proyección autorizadas, avisar de desactualización y bloquear escrituras hasta una lectura válida. Nunca revertir ni reenviar.

### Errores, vigencia y privacidad

17. **Rechazos e incertidumbre.** BAD_USER_INPUT o NOT_FOUND en escritura implican rechazo y una reconciliación, sin inferir qué empleado intervino. Si red, INTERNAL_SERVER_ERROR, datos parciales o confirmación inválida dejan incierta la escritura, avisar y bloquear el pedido. Solicitar una lectura conjunta al liberarse el transporte vigente salvo restricciones de acceso o tasa. Si reaparece en una columna válida, derivar sus acciones del estado observado sin atribuir autoría. Si falta, conservar aviso y restricción para ese ID sin inferir LISTO ni éxito. No consultar pedido individual ni repetir mutaciones. Ante TOO_MANY_REQUESTS en lectura o escritura, pausar el reloj y no reconciliar automáticamente. Proponer a C reanudar solo mediante lectura explícita autorizada, sin temporizador de desbloqueo inventado. Si vuelve a rechazarse por tasa, mantener la pausa.
18. **Vigencia del acceso.** Ante fallo de lectura recuperable conservar última vista y hora solo si sigue autorizada, marcar desactualizada e impedir escrituras hasta una lectura válida. Sin vista previa mostrar fallo, nunca cola vacía ficticia. UNAUTHENTICATED vigente retira datos y detiene el reloj de inmediato. FORBIDDEN de lectura retira la cola y detiene el reloj. FORBIDDEN de escritura bloquea escritura sin cerrar la sesión. Comunicar los rechazos vigentes a sesion.informarError con su generación. Respetar la verificación compartida y no restaurar funciones hasta confirmar permisos y obtener datos vigentes. La privacidad prevalece incluso sobre cambios confirmados y avisos inciertos.
19. **Operaciones obsoletas.** Capturar identificador propietario, generación, identidad y permiso. Comprobarlos junto con la actividad de pantalla antes de cada efecto. Invalidar la vista anterior al cambiar de identidad o generación, expirar, cerrar, quedar sin verificar o perder lectura. Retirar tarjetas, datos en memoria, avisos privados, hora, contadores y controles anteriores, cancelar el temporizador. Nunca comunicar errores obsoletos ni restaurar datos o relojes antiguos. Solo el propietario puede liberar su bloqueo al finalizar. El coordinador vigente reevalúa inmediatamente sesión, permisos y disponibilidad. Si el transporte estaba ocupado, mantener únicamente la necesidad de lectura inicial de la última generación autorizada. Al quedar libre, iniciarla una sola vez sin interacción y crear solo su reloj. Descartar esa necesidad si se pierde acceso. Sin cancelación física en consultar, una promesa que nunca termina puede bloquear el transporte indefinidamente. Coordinarlo sin cambiar su firma ni simular una liberación prematura.
20. **Presentación segura.** Usar nodos DOM y textContent para nombres, identidad, IDs, mesas y mensajes públicos. Usar clases controladas para estados conocidos. No interpretar HTML ni mostrar excepciones completas, SQL o trazas. No persistir la cola en localStorage, sessionStorage ni otro almacenamiento del navegador.

## Risks / Trade-offs

- **Alesio.** Confirmar resolvers, orden y cobertura de ambas listas, datos históricos y pedidos sin ítems. Comprobar consistencia entre alias y carga por lotes de relaciones. El presupuesto SQL de otra consulta de dataloader-pedidos no se extrapola a dos campos raíz. Coordinar el riesgo de omitir pedidos antiguos con C.
- **Andy.** Confirmar endpoint, sesión con cookies, autorización y comunicación de cambios de permisos. Revisar la interfaz al integrarse el PR #35. El PR #36 de reseñas no bloquea barra.
- **C.** Verificar costo, profundidad, dos alias, límite provisional, frecuencia y recuperación tras TOO_MANY_REQUESTS. No relajar protecciones. La entrega y cancelación y la distribución visual de accesos quedan sujetas a revisión del equipo.
- **E.** Antes de implementar, obtener las aprobaciones y disponer de Vitest, DOM aislado, temporizadores simulados y promesas controlables. Coordinar ejecución sin Docker y Playwright con datos reiniciados. La integración real requiere endpoint, resolvers, cliente GraphQL, sesión y comprobaciones de costo y consistencia.
