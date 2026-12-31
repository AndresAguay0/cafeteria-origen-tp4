# Cola de barra

## Purpose

Permitir al personal consultar y avanzar pedidos activos con actualización periódica, protección de la identidad y recuperación segura ante errores.

## ADDED Requirements

### Requirement: Inicialización y permisos

La barra SHALL delegar la autenticación y restringir la cola al personal autorizado.

#### Scenario: CA-1 Pantalla independiente

- **GIVEN** una visita a barra.html
- **WHEN** se inicializa la pantalla
- **THEN** se reutilizan styles.css y dos columnas adaptables que se apilan en pantallas pequeñas. Se cargan graphql.js, sesion.js y barra.js sin app.js ni admin.js. La autenticación integrada usa el componente compartido sin enviar credenciales por URL aunque falle JavaScript.

#### Scenario: CA-2 Sesión sin confirmar

- **GIVEN** una sesión anónima, en verificación o no verificada
- **WHEN** se recibe la notificación de sesión
- **THEN** no se muestran datos privados ni se inicia consulta, mutación o temporizador. Se ofrece iniciar o verificar sesión según corresponda sin duplicar yo.

#### Scenario: CA-3 Cliente sin acceso

- **GIVEN** una identidad CLIENTE o un rol desconocido
- **WHEN** se abre la barra o se intenta actualizar
- **THEN** se restringe el acceso sin mostrar pedidos, iniciar el reloj ni ejecutar operaciones de cola.

#### Scenario: CA-4 Lectura de MOZO

- **GIVEN** una sesión confirmada de MOZO
- **WHEN** se accede a la cola
- **THEN** se permiten consulta inicial, lectura manual y automática. No hay acciones de escritura ni mutación incluso si se invoca el manejador.

#### Scenario: CA-5 Acceso de BARISTA y ADMIN

- **GIVEN** una identidad confirmada BARISTA o ADMIN
- **WHEN** se recibe una cola válida y vigente sin bloqueos
- **THEN** se habilitan únicamente los avances permitidos por pedido. No se ofrecen cancelación ni entrega.

### Requirement: Consulta y presentación

La barra SHALL recuperar y validar ambas columnas en una sola operación.

#### Scenario: CA-6 Dos alias

- **GIVEN** una identidad autorizada
- **WHEN** se solicita la cola
- **THEN** una sola llamada a globalThis.consultar usa ConsultarBarra con pendientes y enPreparacion sobre pedidos, estados PENDIENTE y EN_PREPARACION y limit entero 50 por estado en variables separadas, ambos alias con `orden: ASC`, sin filtro de mesa, batching, REST ni consultas individuales.

#### Scenario: CA-7 Selección mínima

- **GIVEN** el documento constante ConsultarBarra
- **WHEN** se revisan las dos selecciones
- **THEN** cada una pide exclusivamente id, estado, mesa { numero } e items { cantidad producto { nombre } }. Se excluyen cliente, importes, fechas, campos administrativos y Mesa.pedidos.

#### Scenario: CA-8 Orden y estados

- **GIVEN** pedidos con IDs textuales de distinto largo en ambas colecciones
- **WHEN** se acepta una actualización
- **THEN** cada tarjeta muestra ID y estado legible en la columna coincidente, con los IDs numéricamente menores primero entre los recibidos y controles acordes al rol.

#### Scenario: CA-9 Mesa o retiro

- **GIVEN** un pedido con mesa válida y otro con mesa explícitamente nula
- **WHEN** se muestran las tarjetas
- **THEN** se indica el número de mesa entero entre 1 y 20 o «Retiro por barra» respectivamente. Una mesa ausente no representa retiro.

#### Scenario: CA-10 Líneas históricas

- **GIVEN** un pedido con productos repetidos, inactivos o cantidades históricas superiores a 20
- **WHEN** se representan sus líneas
- **THEN** se muestran nombre y cantidad entera positiva en el orden recibido sin fusionar, truncar, aplicar el máximo de entrada actual ni consultar el catálogo.

#### Scenario: CA-11 Vacío y cobertura

- **GIVEN** listas válidas con 0, 49 o 50 pedidos
- **WHEN** se actualizan los contadores
- **THEN** se identifica cada cantidad como pedidos visibles y cada vacío por separado. Al alcanzar 50 se advierte en esa columna que podrían existir pedidos adicionales, sin afirmar que se recuperó el total ni inferir la cantidad omitida.

#### Scenario: CA-12 Validación conjunta

- **GIVEN** una respuesta con lista ausente, nula o mayor de 50, ID inválido o repetido dentro o entre listas, estado ajeno al alias, mesa inválida o líneas incompletas
- **WHEN** se comprueban ambas colecciones antes de sustituirlas
- **THEN** se rechaza toda la actualización sin inventar datos, se avisa y se conserva solo la vista previa autorizada con escrituras bloqueadas. Se exige ID decimal textual positivo hasta 2147483647, producto con nombre textual utilizable y cantidad entera positiva. Se admite items como arreglo vacío según el acuerdo con Alesio. Si contiene elementos, cada línea debe cumplir las validaciones indicadas.

### Requirement: Actualización periódica y manual

La barra SHALL coordinar un único reloj con el transporte de barra.

#### Scenario: CA-13 Inicio y frecuencia

- **GIVEN** una pantalla activa que recibe acceso confirmado con transporte libre
- **WHEN** se inicia la cola y avanza el reloj
- **THEN** se consulta inmediatamente una vez y se mantiene un único temporizador de 10.000 ms. No hay otra consulta a los 9.999 ms y se actualiza en cada turno libre sin pausa específica por pestaña oculta.

#### Scenario: CA-14 Turnos ocupados

- **GIVEN** una consulta que tarda más de uno o varios intervalos
- **WHEN** vencen turnos mientras sigue pendiente
- **THEN** se omiten sin superposición ni acumulación. Al terminar no se recuperan turnos perdidos y se espera el próximo turno libre salvo inicialización vigente pendiente.

#### Scenario: CA-15 Actualización manual

- **GIVEN** lectura autorizada y transporte disponible
- **WHEN** se pulsa Actualizar, por ejemplo a los 8 segundos del inicio
- **THEN** se inicia una sola consulta sin mutar y se reinicia el intervalo desde su inicio. Si está libre, el próximo turno ocurre en el segundo 18, no en el 10.

#### Scenario: CA-16 Exclusión y prioridad

- **GIVEN** una lectura, mutación o reconciliación activa
- **WHEN** coinciden clics, acciones de teclado y turnos automáticos
- **THEN** el bloqueo lógico y visual adquirido antes de consultar impide superponer operaciones o encolarlas. Si corresponde reconciliar, la lectura prioritaria empieza al finalizar el transporte de la mutación sin habilitar escrituras en el intervalo.

#### Scenario: CA-17 Hora de lectura

- **GIVEN** una vista autorizada con hora de última actualización
- **WHEN** comienza una consulta, falla o se aplica un cambio local confirmado
- **THEN** se indica la actividad sin eliminar la vista válida. Solo aceptar ambas colecciones de una lectura vigente cambia la hora de última actualización completa.

### Requirement: Transiciones

La barra SHALL ejecutar exclusivamente los avances permitidos y confirmar antes de modificar la vista.

#### Scenario: CA-18 Comenzar preparación

- **GIVEN** un pedido PENDIENTE vigente y permiso de escritura
- **WHEN** se selecciona «Comenzar preparación»
- **THEN** se invoca una vez CambiarEstadoBarra con variables id de tipo ID! textual y estado de tipo EstadoPedido! igual a EN_PREPARACION. Solo se seleccionan id y estado de cambiarEstadoPedido sin interpolar ni mover la tarjeta anticipadamente.

#### Scenario: CA-19 Marcar como listo

- **GIVEN** un pedido EN_PREPARACION vigente y permiso de escritura
- **WHEN** se selecciona «Marcar como listo»
- **THEN** se solicita LISTO con el ID correspondiente. La tarjeta sigue en su columna hasta confirmar y se retira de la cola activa al confirmarse.

#### Scenario: CA-20 Confirmación exacta

- **GIVEN** una operación vigente de la generación, identidad y permiso actuales
- **WHEN** el objeto cambiarEstadoPedido contiene exactamente el ID textual y el estado solicitados sin conversiones
- **THEN** se confirma el avance, se mueve la tarjeta a preparación o se retira al quedar LISTO, se actualizan contadores visibles y se inicia una única reconciliación conjunta sin ofrecer el paso anterior.

#### Scenario: CA-21 Mutación única

- **GIVEN** un cambio pendiente o una tarjeta que perdió vigencia
- **WHEN** se intenta otro envío por doble clic, teclado, manejador directo, destino manipulado o acción sobre otro pedido
- **THEN** se valida la tarjeta y el permiso actuales y solo se admite el destino derivado de la columna válida. Se identifica el pedido en proceso y no se inicia ni encola otra operación mientras esté ocupado el transporte.

#### Scenario: CA-22 Fallo posterior a la confirmación

- **GIVEN** una transición confirmada con acceso vigente
- **WHEN** la reconciliación falla por red o devuelve datos inválidos
- **THEN** se mantienen el cambio confirmado y los demás datos autorizados, se advierte que la cola está desactualizada y se impide escribir hasta aceptar una lectura válida. No se revierte, repite ni anuncia una actualización completa.

### Requirement: Recuperación y concurrencia

La barra SHALL distinguir rechazos, limitaciones e incertidumbre sin reintentar mutaciones automáticamente.

#### Scenario: CA-23 Rechazo concurrente o ausencia

- **GIVEN** una mutación vigente sobre un pedido que otro empleado pudo modificar
- **WHEN** se recibe extensions.code BAD_USER_INPUT o NOT_FOUND
- **THEN** se muestra el mensaje público sin atribuir la causa a otra persona. No se aplica la transición rechazada y se reconcilia una sola vez sin repetir la mutación.

#### Scenario: CA-24 Lectura fallida o límite de solicitudes

- **GIVEN** una primera carga, una actualización o una mutación
- **WHEN** falla una lectura por red, respuesta parcial o extensions.code INTERNAL_SERVER_ERROR, o una operación recibe extensions.code TOO_MANY_REQUESTS
- **THEN** se informa el error sin simular vacío y se conserva solo la vista autorizada con escrituras bloqueadas hasta una lectura válida. Ante el límite en consulta o mutación se pausa el reloj sin reconciliación automática inmediata ni plazo inventado. Se permite reanudar mediante lectura explícita y se mantiene la pausa si el límite persiste.

#### Scenario: CA-25 Cambio incierto

- **GIVEN** una escritura enviada cuyo resultado no puede confirmarse
- **WHEN** falla la red, se recibe extensions.code INTERNAL_SERVER_ERROR, datos parciales o un resultado ausente, incompleto o con ID o estado diferente
- **THEN** se mantiene un aviso y se bloquea el pedido. Se consulta la cola cuando corresponda, sin lectura individual ni reenvío. Solo si reaparece en una lista válida se derivan acciones de su estado observado sin atribuir autoría. Si falta, persisten aviso y restricción sin inferir LISTO ni éxito.

#### Scenario: CA-26 Liberación del transporte

- **GIVEN** una operación finaliza, incluso tras cambiar de generación
- **WHEN** se comprueba la propiedad del bloqueo
- **THEN** solo su dueño puede liberarlo. El coordinador actual reevalúa de inmediato actividad, permisos, disponibilidad y prioridad de lectura sin interacción adicional. No libera otro bloqueo ni restaura controles antiguos.

### Requirement: Privacidad y seguridad

La barra SHALL retirar información privada cuando se pierde acceso y descartar efectos obsoletos.

#### Scenario: CA-27 Expiración y cierre

- **GIVEN** una cola visible o una operación privada activa
- **WHEN** se pierde lectura, se cierra sesión, queda sin verificar o llega extensions.code UNAUTHENTICATED vigente
- **THEN** se detiene el reloj y se retiran inmediatamente tarjetas, datos en memoria, mensajes privados, hora, contadores y controles anteriores. Se invalidan solicitudes y se comunica el rechazo vigente a sesion.informarError con su generación.

#### Scenario: CA-28 Permisos restringidos

- **GIVEN** una consulta o mutación vigente
- **WHEN** llega extensions.code FORBIDDEN o se notifica una reducción de permisos
- **THEN** en lectura se retira la cola y se detiene el reloj. En escritura se bloquean cambios. Se comunica el rechazo vigente a sesión sin cerrar automáticamente la cuenta. Se protege la información durante la verificación y solo se recuperan funciones con permisos confirmados y datos vigentes.

#### Scenario: CA-29 Generaciones y salida

- **GIVEN** una lectura o mutación en curso
- **WHEN** se abandona la pantalla, cambia la identidad o generación o se reautentica la misma cuenta
- **THEN** se retira la vista privada anterior, se cancela su reloj y se descartan éxitos, errores y finalizaciones antiguos sin comunicar UNAUTHENTICATED ni FORBIDDEN obsoletos. Persiste la exclusión hasta que termine el transporte. Al liberarse se ejecuta exactamente una lectura inicial pendiente de la última identidad autorizada activa sin esperar interacción, sin recuperar datos ni temporizadores anteriores. Sin acceso o tras abandonar no se reinicia nada.

#### Scenario: CA-30 Texto seguro

- **GIVEN** datos de pedido, productos, identidad o mensajes públicos con marcado
- **WHEN** se presentan en la barra
- **THEN** se usan textContent o nodos DOM seguros sin interpretar HTML ni exponer SQL, trazas o excepciones. No se guardan pedidos privados de forma persistente ni se altera el estado público de otras pantallas.
