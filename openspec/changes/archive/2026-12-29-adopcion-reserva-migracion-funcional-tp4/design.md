## Context

La especificación migracion-tests-funcionales-tp4 establece siete casos
complementarios que cubren ocho equivalencias históricas pendientes.

Los PR #195 y #196 integraron la infraestructura de reserva exclusiva
y la adopción operativa de CA-19 y CA-20 de pedidos.

El piloto de catálogo y el participante de pedidos constituyen
antecedentes, pero sus selecciones no autorizan esta suite.

La preparación estática de los siete casos se conserva en el commit
aba2439 de feat/migracion-tests-funcionales-tp4-impl.

## Goals / Non-Goals

- Acreditar la ejecución efectiva de los siete casos originales.
- Reutilizar los mecanismos existentes de reserva, operación y cierre.
- Preservar las aserciones funcionales y las garantías de limpieza.
- Mantener el aislamiento de Vitest.
- Evitar nuevas modalidades operativas sin acreditación.

Quedan fuera los cambios productivos, la migración de seguridad,
Playwright, el retiro de REST y la habilitación de baterías generales.

## Decisions

### 1. Selección y acreditación

El participante deberá estar autorizado exclusivamente para CA-1 a CA-7
de migracion-tests-funcionales-tp4, en NODE_ENV=test.

La acreditación deberá preceder a la carga de la suite, la aplicación,
la construcción de pools, la preparación y la escucha HTTP.

Se reutilizarán la barrera persistente, el canal activo, el supervisor
y las capacidades de reserva existentes.

No se aceptarán identificadores copiados, variables de entorno o
conexiones exitosas como sustitutos de la acreditación efectiva.

### 2. Preparación del destino

El destino deberá ser privado, descartable y autorizado según
la decisión 56, base-testing y reserva-exclusiva-testing.

Se verificará el catálogo de referencia de 20 productos activos,
sus valores esperados y las mesas necesarias.

La preparación podrá incorporar únicamente los datos autorizados
necesarios en el destino privado, con propiedad comprobable.

No se utilizarán reset, seed, inicializaciones globales, TRUNCATE,
borrados masivos ni reinicios de secuencias.

No se derivarán las expectativas funcionales de los datos observados
ni se alterarán registros incompatibles para obtener un resultado verde.

Se distinguirá el estado anterior a la preparación del estado de
referencia utilizado durante cada caso.

### 3. Usuarios exclusivos y sesiones

Se preservarán las garantías de tests/usuario-exclusivo.ts:
identidad aleatoria, propiedad por ID, nombre y hash, entorno autorizado,
destino efectivo, privilegios y comprobación de residuos.

La incompatibilidad de la fachada reservada deberá resolverse mediante
un adaptador o contrato revisado, sin fabricar metadatos ni eliminar
comprobaciones del cliente efectivo.

Cada caso utilizará usuarios y agentes independientes.

Las sesiones propias deberán identificarse y retirarse antes de la
baja del usuario, incluso ante errores del caso o pérdida de la
respuesta del login.

La propiedad no se inferirá únicamente de una cookie recibida.

Si no puede determinarse el resultado de una escritura o la propiedad
de una sesión, se conservará la barrera y se informará la incertidumbre.

### 4. Transporte HTTP

El participante utilizará un servidor propio con escucha privada,
dentro del recorrido acreditado.

Los casos realizarán peticiones POST /graphql con JSON real,
variables tipadas y cookies propias.

Se preservarán csrfPrevention y los contratos vigentes de sesión.

No se utilizarán endpoints REST para preparar o ejecutar los siete casos.

Las conexiones de la aplicación deberán permanecer sujetas al
proveedor reservado y a las capacidades de petición correspondientes.

### 5. Propiedad y limpieza de pedidos

Se reutilizarán las garantías de limpieza individual integradas
mediante el PR #196, sin trasladar su autorización específica.

Antes de cada creación se conservará una instantánea lógica de las
filas afectadas.

El ID devuelto deberá registrarse antes de las restantes aserciones
y acreditarse como perteneciente a la petición del caso.

La limpieza utilizará SQL parametrizado y el mismo cliente acreditado
durante la comprobación, el borrado individual y la verificación
transaccional.

Se retirarán únicamente los ítems y la cabecera propios.

Se comprobará la preservación de los registros anteriores, incluso
ante coincidencias de cliente o mesa y fallos de aserción.

CA-7 comprobará también la recuperación exacta de los valores
iniciales de facturación después de retirar el pedido propio.

Ante ID ausente, propiedad dudosa o escritura incierta, no se
realizarán borrados por cliente, mesa, prefijo ni marca.

Se conservarán conjuntamente los errores del caso y de limpieza.

### 6. Integración al runner

El equipo aprobó `tests/reservados/migracion-tests-funcionales-tp4.test.ts`
como selección independiente de Node Test Runner para CA-1 a CA-7,
en serie y con `NODE_ENV=test` desde el arranque del hijo. Se usará
el perfil local privado existente y su supervisión de reserva. La
selección queda inicialmente fuera de las baterías generales y de Vitest.

La entrada `npm run test:migracion-funcional-reservada` exige una
constancia local exclusiva con `ambito` igual a
`migracion-tests-funcionales-tp4`. La custodia, el registro, el bloqueo
y el cierre se supervisan con los mecanismos locales existentes.
El participante remite por el canal activo un resultado por título.
El supervisor exige los siete resultados en orden y confirma el cierre
de los recursos antes de retirar la marca. La constancia de pedidos
CA-19 y CA-20 conserva su ámbito propio.

No se incorporará el archivo al patrón tests/*.test.ts mientras
no exista una entrada compatible y segura.

No se cambiará process.env desde los casos ni se habilitarán
modalidades heredadas sin acreditación.

Cada selección autorizada deberá ejecutar exactamente una vez
cada CA previsto, sin omisiones ni resultados exitosos ficticios.

La aprobación de esta adopción no autoriza por sí sola las
baterías generales ni otras suites.

### 7. Regresiones aisladas y evidencia

Las regresiones deberán ejercitar los mecanismos reales de
acreditación con puertos simulados, sin aplicación, red,
PostgreSQL ni Docker reales.

Se comprobarán rechazos previos a efectos, selección incorrecta,
pérdida de garantías, propiedad, limpieza y cierre.

No se admitirán dobles que confirmen siempre la acreditación.

Se conservarán las regresiones existentes de reserva exclusiva
y de limpieza de pedidos.

Los cambios nuevos de infraestructura seguirán RED y GREEN auténticos.

Los casos funcionales sobre comportamiento existente conservarán
el primer resultado auténtico, incluidos los verdes iniciales, según
el acuerdo expreso del equipo. Se reutilizan los siete cuerpos de
`aba2439` con todas sus aserciones. Los commits de RED y GREEN se
reservan para las regresiones nuevas de CA-AM-1 a CA-AM-10.

### 8. Validación operativa

La ejecución real requiere integración revisada, perfil autorizado,
custodia vigente, destino privado y selección exacta.

Se acreditarán preparación, petición, persistencia, limpieza
y cierre de todos los recursos.

Se registrarán revisión, selección, entorno saneado, resultados
individuales, código de salida y evidencia de cierre.

El supervisor solo liberará la reserva tras confirmación positiva
de cierre y ausencia de incertidumbre pendiente.

Las reservas retenidas seguirán el procedimiento existente
de recuperación supervisada.

## Risks / Trade-offs

- Ampliación accidental de autorizaciones de otros consumidores.
- Incompatibilidad entre fixtures y conexiones reservadas.
- Pérdida de sesiones propias ante respuestas HTTP incompletas.
- Preparación que altere datos anteriores o expectativas literales.
- Descubrimiento automático antes de acreditar la suite.
- Confusión entre verificación aislada y ejecución real.

Ante contradicciones o falta de garantías se mantendrá el bloqueo
y se elevará la decisión correspondiente al equipo.
