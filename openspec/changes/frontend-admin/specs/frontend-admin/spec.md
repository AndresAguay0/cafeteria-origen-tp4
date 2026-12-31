# Administración

## Purpose

Permitir que ADMIN gestione la cafetería sin exponer datos entre sesiones ni repetir operaciones de escritura. Un resultado incierto nunca se presenta como éxito confirmado ni dispara un reintento automático. Los códigos de error citados corresponden a extensions.code. Las ampliaciones condicionadas solo se habilitan tras aprobación del equipo.

## ADDED Requirements

### Requirement: Acceso y navegación

El frontend SHALL restringir la administración a ADMIN y cargar cada vista bajo demanda.

#### Scenario: CA-1 Sesión compartida

- **GIVEN** una entrada directa al panel
- **WHEN** se inicia la página
- **THEN** se suscribe a sesion y solicita verificación sin repetir yo ni implementar login o logout propios.

#### Scenario: CA-2 Acceso restringido

- **GIVEN** sesión anónima, en verificación, no verificada o con rol CLIENTE, MOZO o BARISTA
- **WHEN** se intenta abrir una pestaña incluso desde su manejador
- **THEN** se impiden lecturas, escrituras y exposición de datos administrativos.

#### Scenario: CA-3 Inicio autorizado

- **GIVEN** ADMIN verificado
- **WHEN** se habilita el panel
- **THEN** solo se consulta el resumen inicial una vez.

#### Scenario: CA-4 Carga por pestaña

- **GIVEN** un borrador de producto
- **WHEN** se abre otra sección o se pulsa actualizar
- **THEN** solo se consulta la vista solicitada y se conserva el borrador.

### Requirement: Resumen y reportes

El frontend SHALL presentar resultados atribuibles a sus filtros.

#### Scenario: CA-5 Resumen

- **GIVEN** ADMIN en inicio
- **WHEN** se ejecuta ConsultarResumenAdmin
- **THEN** se muestran facturación, cantidad de pedidos, producto más vendido, unidades por tipo y hasta cinco pedidos con mesa o retiro por barra.

#### Scenario: CA-6 Reporte general

- **GIVEN** un período válido
- **WHEN** se ejecuta ConsultarReportesAdmin
- **THEN** las cuatro métricas reciben los mismos filtros y muestran los importes y unidades devueltos, incluido el ticket promedio entero.

#### Scenario: CA-7 Ventas por origen

- **GIVEN** un origen opcional y período válido
- **WHEN** se ejecuta ConsultarVentasPorOrigen
- **THEN** se envían variables de origen y período y se muestran variedad, producto, unidades y facturación de cada fila.

#### Scenario: CA-8 Intervalo

- **GIVEN** fechas opcionales
- **WHEN** se aplican los filtros
- **THEN** se admiten extremos ausentes según el contrato acordado y se bloquean fechas inválidas o desde posterior a hasta antes de consultar.

#### Scenario: CA-9 Sin ventas

- **GIVEN** resultados válidos
- **WHEN** llegan ceros, masVendido null o listas vacías
- **THEN** se conservan los ceros y se indica ausencia de ventas donde corresponda.

#### Scenario: CA-10 Filtros concurrentes

- **GIVEN** un informe válido y filtros nuevos
- **WHEN** falla la nueva lectura o llega una respuesta anterior
- **THEN** se conserva el informe identificado con sus filtros originales y solo se informa el fallo vigente.

### Requirement: Consulta y edición de productos

El frontend SHALL permitir preparar una edición del catálogo activo.

#### Scenario: CA-11 Catálogo

- **GIVEN** ADMIN abre productos
- **WHEN** se ejecuta ConsultarProductosAdmin
- **THEN** se muestran nombre, tipo, variedad opcional y precio del servidor, con opciones de variedades y acción Editar por id.

#### Scenario: CA-12 Tipos

- **GIVEN** un producto de cualquiera de los tres tipos
- **WHEN** se presenta o se prepara su entrada
- **THEN** se aplica el mapeo de EXPRESO, FILTRADO y PASTELERIA y se admite variedad nula sin inventar valores.

#### Scenario: CA-13 Detalle

- **GIVEN** una selección para editar
- **WHEN** responde ConsultarProductoEdicion
- **THEN** solo el detalle completo del id vigente llena el formulario. Ante null o id distinto se avisa sin sobrescribirlo y se descartan respuestas antiguas.

#### Scenario: CA-14 Validación

- **GIVEN** un alta o edición
- **WHEN** faltan nombre, tipo válido o precios, o hay importes o gramos presentes negativos, fraccionarios o fuera de Int
- **THEN** se informa el campo y se impide enviar sin convertir vacíos en cero.

#### Scenario: CA-15 Borrador

- **GIVEN** una edición en curso
- **WHEN** falla una operación o se elige limpiar
- **THEN** el fallo conserva los valores y la limpieza explícita invalida el detalle pendiente y vuelve al alta.

### Requirement: Escritura de productos

El frontend SHALL confirmar cada cambio antes de darlo por realizado.

#### Scenario: CA-16 Alta

- **GIVEN** una entrada válida
- **WHEN** se ejecuta CrearProductoAdmin
- **THEN** se envía NuevoProductoInput con campos permitidos y solo se confirma con un id válido.

#### Scenario: CA-17 Edición

- **GIVEN** un producto seleccionado
- **WHEN** se ejecuta ActualizarProductoAdmin
- **THEN** se envían id y ActualizarProductoInput según el acuerdo sobre omisión y null, sin stock. Si activo es desconocido y no se solicitó cambiarlo, se omite la propiedad. Se conserva el cero válido solicitado, se reserva null para borrados opcionales explícitamente acordados, y se exige el mismo id.

#### Scenario: CA-18 Baja

- **GIVEN** un producto visible
- **WHEN** se propone eliminarlo
- **THEN** cancelar no envía nada y aceptar ejecuta EliminarProductoAdmin una vez, con éxito solo ante true.

#### Scenario: CA-19 Actualización posterior

- **GIVEN** una escritura confirmada
- **WHEN** falla la recarga del catálogo
- **THEN** se conserva el éxito, se limpia solo el formulario enviado si sigue vigente y se marca la lista desactualizada.

#### Scenario: CA-20 Resultado desconocido

- **GIVEN** una escritura sin confirmar
- **WHEN** llega BAD_USER_INPUT o NOT_FOUND, o se interrumpe la conexión
- **THEN** se conserva el borrador autorizado, se distingue rechazo de incertidumbre y no se deduce éxito por nombre ni ausencia en la lista.

### Requirement: Gestión de pedidos

El frontend SHALL respetar la matriz de estados del servidor.

#### Scenario: CA-21 Listado

- **GIVEN** ADMIN abre pedidos
- **WHEN** responde ConsultarPedidosAdmin
- **THEN** se muestran id, mesa o barra, cliente opcional, estado, total y fecha sin solicitar ítems.

#### Scenario: CA-22 Acciones disponibles

- **GIVEN** un pedido vigente
- **WHEN** se dibujan o invocan sus acciones
- **THEN** solo se permite preparar o cancelar PENDIENTE, marcar listo EN_PREPARACION y entregar LISTO. ENTREGADO y CANCELADO no permiten cambios.

#### Scenario: CA-23 Cancelación

- **GIVEN** un pedido PENDIENTE
- **WHEN** se elige cancelar
- **THEN** se pide confirmación, se vuelve a comprobar origen y permiso y solo al aceptar se solicita CANCELADO.

#### Scenario: CA-24 Transición

- **GIVEN** cualquiera de las cuatro transiciones válidas
- **WHEN** se ejecuta CambiarEstadoAdmin
- **THEN** se envían id y estado destino sin cambio optimista, se exige coincidencia exacta y se reconcilian pedidos invalidando resumen y reportes.

#### Scenario: CA-25 Conflicto

- **GIVEN** otro empleado pudo modificar el pedido
- **WHEN** llega BAD_USER_INPUT, NOT_FOUND o una confirmación incierta
- **THEN** se avisa según el resultado y se ofrece una lectura actual sin repetir la mutación ni habilitar acciones sobre un estado dudoso.

### Requirement: Usuarios y roles

El frontend SHALL limitar la gestión de usuarios al listado y cambio de rol.

#### Scenario: CA-26 Directorio

- **GIVEN** ADMIN abre usuarios
- **WHEN** se ejecuta ConsultarUsuariosAdmin
- **THEN** se solicitan exclusivamente id, usuario, nombre y rol.

#### Scenario: CA-27 Alcance

- **GIVEN** una fila de usuario
- **WHEN** se inspeccionan controles y solicitudes
- **THEN** no se ofrece edición general ni restablecimiento de claves de terceros y nunca se invoca actualizarUsuario.

#### Scenario: CA-28 Rol de otra cuenta

- **GIVEN** un usuario distinto y un nuevo Rol válido
- **WHEN** se ejecuta CambiarRolAdmin
- **THEN** solo se envían usuarioId y rol y se exige id y rol coincidentes antes de actualizar el listado.

#### Scenario: CA-29 Rol propio

- **GIVEN** el id de sesión coincide en texto con el de la fila
- **WHEN** se dibuja o invoca el cambio
- **THEN** se impide la acción incluso si un identificador local es numérico.

#### Scenario: CA-30 Cambio concurrente

- **GIVEN** un cambio de rol en curso
- **WHEN** llega un rechazo vigente o cambia la cuenta administradora
- **THEN** se conserva el último rol confirmado solo con autorización vigente y se descartan resultados de la cuenta anterior.

### Requirement: Cuenta y moderación propuestas

El frontend SHALL condicionar estas ampliaciones a la aprobación expresa del equipo.

#### Scenario: CA-31 Cuenta propia

- **GIVEN** la propuesta de cuenta aprobada
- **WHEN** accede CLIENTE, MOZO, BARISTA o ADMIN autenticado
- **THEN** puede cambiar su clave fuera del panel sin ampliar sus permisos. Una sesión anónima no puede hacerlo.

#### Scenario: CA-32 Nueva contraseña

- **GIVEN** la sección aprobada y una clave válida
- **WHEN** se ejecuta CambiarMiContrasena
- **THEN** solo se envía nueva sin recortar ni incluir id, y se confirma con el id de la identidad vigente.

#### Scenario: CA-33 Clave efímera

- **GIVEN** un intento de cambio propio aprobado
- **WHEN** finaliza con éxito, rechazo o incertidumbre
- **THEN** se vacía el campo, sin guardar ni mostrar la clave, reautenticar automáticamente ni reenviar.

#### Scenario: CA-34 Moderación

- **GIVEN** la propuesta de reseñas aprobada y ADMIN vigente
- **WHEN** se abre la sección
- **THEN** ConsultarResenasAdmin muestra autor, texto y puntaje con acción por id exclusiva del panel.

#### Scenario: CA-35 Eliminar reseña

- **GIVEN** moderación aprobada
- **WHEN** se acepta o cancela la baja
- **THEN** solo aceptar ejecuta EliminarResenaAdmin, se exige true y se actualiza la lista sin retirar anticipadamente la fila.

### Requirement: Herramientas

El frontend SHALL aislar la excepción REST y limitar las herramientas administrativas.

#### Scenario: CA-36 Archivo

- **GIVEN** ADMIN selecciona una imagen
- **WHEN** se valida antes de leerla
- **THEN** solo se admiten extensiones PNG, JPG, JPEG o WEBP y tamaño de 1 a 716800 bytes, sin sustituir la validación del servidor.

#### Scenario: CA-37 Subida protegida

- **GIVEN** ruta y revisión de cliente-graphql aprobadas
- **WHEN** se solicita subir
- **THEN** se usa el transporte REST centralizado con cookies, token CSRF vigente en x-csrf-token y una única ruta acordada. Sin token no hay POST.

#### Scenario: CA-38 Lectura tardía

- **GIVEN** una lectura de archivo o subida en curso
- **WHEN** cambia la selección, se pierde acceso o se corta el envío
- **THEN** se descarta el trabajo obsoleto, se elimina el token al perder acceso y solo se exhibe una URL vigente y autorizada. Un envío incierto se advierte sin repetirlo.

#### Scenario: CA-39 Conectividad

- **GIVEN** ADMIN con host no vacío
- **WHEN** se ejecuta ProbarConexionAdmin
- **THEN** se pasa host por variable y se distingue comando, salida o error controlado de un rechazo GraphQL, sin interpretar HTML.

#### Scenario: CA-40 Diagnóstico interno

- **GIVEN** el panel cargado
- **WHEN** se navega por herramientas
- **THEN** no existe control ni solicitud a /api/_diagnostico.

### Requirement: Concurrencia y privacidad

El frontend SHALL impedir duplicados y proteger datos privados durante toda operación.

#### Scenario: CA-41 Exclusión

- **GIVEN** una operación activa
- **WHEN** se repite por doble clic o manejador concurrente
- **THEN** se bloquea visual y lógicamente toda solicitud incompatible del área sin encolar escrituras ni bloquear áreas independientes.

#### Scenario: CA-42 Finalización antigua

- **GIVEN** cambió la generación, vista o versión del formulario
- **WHEN** termina una operación anterior
- **THEN** no recupera datos, mensajes ni borradores. Solo libera su propio bloqueo y reevalúa de inmediato permisos y disponibilidad atendiendo a lo sumo una lectura vigente pendiente.

#### Scenario: CA-43 Pérdida de acceso

- **GIVEN** datos privados visibles
- **WHEN** cambia la identidad, se pierde permiso o llega UNAUTHENTICATED o FORBIDDEN vigente
- **THEN** se retira de inmediato la información afectada y se invalidan respuestas pendientes. Se comunica el error con su generación a sesion y ante FORBIDDEN se protege la vista durante la reverificación sin forzar logout.

#### Scenario: CA-44 Texto seguro

- **GIVEN** datos o mensajes con etiquetas o errores inesperados
- **WHEN** se representan en pantalla
- **THEN** se usan textContent o nodos de texto sin ejecutar contenido, registrar secretos ni exponer trazas o SQL.

#### Scenario: CA-45 Recuperación y cobertura

- **GIVEN** una vista autorizada
- **WHEN** se alcanza el límite o falla la actualización por red, datos inválidos, TOO_MANY_REQUESTS o INTERNAL_SERVER_ERROR
- **THEN** se advierte posible recorte al llenar el cupo y ante fallo se conserva el último resultado válido identificado, sin afectar carrito, filtros públicos ni pedidos públicos. Nunca se reintentan mutaciones automáticamente.
