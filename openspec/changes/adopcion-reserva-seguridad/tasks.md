# Tareas

## 1. Aprobación SDD

- [x] 1.1 Obtener aprobación e integración de la especificación y verificar con E y C el alcance del delta, los CA-15 a CA-26 y el límite entre infraestructura y consumidor. Registrar aprobación e integración antes del TDD.
- [x] 1.2 Registrar por selección los requisitos de recursos y dependencias aprobados. Si está pendiente el perfil operativo de falla 30, el origen del producto de CA-72 de la adaptación o la excepción de verde inicial de C, mantener bloqueada la etapa afectada y documentar la decisión antes de habilitarla.

## 2. TDD aislado de admisión y selección

- [x] 2.1 Escribir los tests CA-15 a CA-18 y las comprobaciones CA-25 sobre la entrada, el bootstrap y el despacho con puertos simulados. Incluir precargas, selección parcial, roles omitidos o duplicados, CA homónimos, hooks raíz, pérdida entre pasos y autorizaciones cruzadas. Registrar en RED el incumplimiento contractual de cada mecanismo nuevo, con traza de efectos y causa verificable.
- [x] 2.2 Implementar el contrato explícito de selección y su acreditación en la entrada, el supervisor, el canal y el bootstrap existentes. Verificar GREEN aislado de CA-15 a CA-18 y CA-25 con registro selectivo simulado, y constatar que las autorizaciones previas conservan su alcance. Documentar la forma de identificar bloque, criterios, roles y capacidades sin anticipar los títulos de Node de C.

## 3. TDD aislado de peticiones, fixtures y cierre

- [x] 3.1 Escribir los tests CA-19 a CA-24 y las comprobaciones CA-25 de orden y aislamiento. Modelar un almacén compartido y otro discordante, login con respuesta perdida, trabajo HTTP que sobrevive al cliente, pérdida de vigencia, escrituras inciertas, propiedad ajena y cierres incompletos. Con puertos simulados y centinelas de efectos externos, registrar RED por ausencia del mecanismo contractual.
- [x] 3.2 Adoptar el proveedor y la fixture compartidos, conservar firma y UUID y enlazar la escucha privada y el drenaje por caso al cierre de la fixture. Conectar retención y cierre al supervisor vigente. Verificar GREEN aislado de CA-19 a CA-25, precedencia del drenaje sobre las bajas, errores agregados y ausencia de efectos externos. Documentar el contrato de ciclo de vida y las señales que impiden limpiar.

## 4. Revisión e integración

- [x] 4.1 Con la especificación aprobada e integrada y el TDD de E completo, presentar a revisión conjunta la infraestructura requerida por C. Las adaptaciones pueden desarrollarse sobre `feat/infra-reserva-compartida-impl`. Revisar todos los mecanismos compartidos y las adaptaciones, incluidos la fijación única del proveedor, propósitos autorizados, contrato de la fixture, sesiones propias y manejo de altas inciertas.
- [x] 4.2 Integrar conjuntamente la infraestructura compartida y las adaptaciones de E tras comprobar la evidencia RED/GREEN y las regresiones aisladas del proveedor, bootstrap, participante de pedidos y supervisor. Comprobar estáticamente que la ruta reservada no depende de la delegación histórica ni modifica las selecciones generales. Registrar la revisión integrada antes de la acreditación operativa.

## 5. Acreditación operativa de infraestructura

- [x] 5.1 Conforme a CA-26, acordar el recorrido controlado de E, su selección exacta y la ventana específica de ejecución. Registrar revisión integrada, perfil existente, destino privado, esquema disponible, decisión 56, custodia y capacidades autorizadas para ese recorrido.
- [x] 5.2 Acreditar las interfaces de E con ese recorrido antes de que C avance con implementación dependiente. Verificar continuidad de reserva, destino, proveedor y almacén de sesiones, transporte, drenaje, limpieza y cierre positivo del supervisor. Registrar la evidencia operativa de E por separado de las pruebas aisladas y de la validación posterior de C. Documentar cualquier retención.

## 6. Entrega de interfaces a C y validación por selección

- [x] 6.1 Entregar a C el contrato de admisión, preparación, petición, persistencia, drenaje, baja y recuperación, con la evidencia de E y las condiciones de activación. Verificar con C la compatibilidad de la fixture y el reparto de responsabilidades, antes de que avance con preparación o ejecución dependiente.
- [x] 6.2 Con los consumidores integrados por C y la aprobación que corresponda a sus criterios, revisar sus precondiciones de GraphQL, REST, archivos y procesos y los inventarios efectivos de archivos, bloques, títulos, roles y subcasos. Confirmar que cada entrada expone solo sus casos y hooks acreditados y que la prueba de registro rechaza cualquier diferencia antes de la carga. La aprobación de un inventario no habilita otra selección.
- [x] 6.3 En las ventanas coordinadas aplicar CA-26 por separado a falla 30, CSRF TP4 y cookies. Registrar resultados individuales, revisión y salida, verificación de propiedad y ausencia de residuos, preservación de recursos previos y cierre positivo. Documentar el bloqueo específico si falta una precondición o el cierre queda retenido.

### Evidencia de cierre de infraestructura

- **1.2 y 6.2.** La composición integrada identifica por selección los recursos autorizados, el producto exclusivo de CA-72, los inventarios y los hooks. El preflight y la admisión quedan acotados a cada selección. [Perfil de seguridad y preflight](../../../docs/base-testing.md#batería-de-seguridad-en-el-perfil-docker-privado).
- **4.1, 4.2 y 6.1.** El PR #204 integró la infraestructura revisada y sus ciclos aislados. El PR #210 documentó su acreditación y entrega a C, tras confirmar el contrato compartido de fixture, sesiones y ventanas que figura en el diseño. [Entrega de interfaces](../../../docs/base-testing.md#integración-y-entrega-de-interfaces-de-seguridad).
- **6.3.** En `a9d6c5b` quedaron acreditadas las selecciones TP4 y cookies, y falla 30, con sus resultados, seis reservas liberadas, cierre confirmado y sin residuos de los pilotos. `43b1733` acredita la repetición de la batería común. Se conservan los intentos retenidos y sus recuperaciones. El cotejo de aserciones, propiedad y limpieza por caso de los consumidores corresponde a C. [Acreditación del 26/12](../../../docs/base-testing.md#acreditación-operativa-de-seguridad-del-26122026) · [Revisión común](../../../docs/base-testing.md#acreditación-integral-de-la-revisión-común).

## Delta de infraestructura para CA-31 de la migración CSRF

- [x] Registrar el inventario de CA-31 confirmado por Fabricio, incluida la jerarquía y la ausencia de subcasos y hooks de Node. Registrar el grafo previsto como provisional.
- [x] Aprobar e integrar el delta antes del TDD. E debe acreditar las dependencias transitivas, las huellas del grafo efectivo y los recursos del perfil autorizado antes de habilitar la admisión operativa. C conserva el consumidor y sus aserciones.
- [x] Cubrir CA-27 a CA-30 con puertos simulados conforme a CA-25. Verificar admisión exacta y rechazo previo a efectos, conservación del inventario CA-73/74, dos sesiones propias y rechazo de duplicados o propiedad dudosa, conciliación de respuesta perdida tras el drenaje, espera de trabajo tardío antes de observar el árbol o enviar el segundo POST, y cierre positivo o retención sin bajas dependientes ante incertidumbre.
- [x] Implementar únicamente la admisión y el ciclo reservado de CA-27 a CA-30. Reutilizar la fixture, el transporte, la observación de archivos y el cierre supervisado vigentes. Acreditar el recorrido por selección conforme a CA-26 una vez autorizada la ejecución.

La aprobación está integrada por el PR #264. La composición y las pruebas aisladas de E están registradas en [la entrega para C](../../../docs/sesiones/ailen-infra-reserva-seguridad-ca31.md). El recorrido reservado de CA-31 quedó acreditado en `2e48096`, con admisión confirmada, salida `0` y reserva liberada. [Constancia operativa de CA-31](../../../docs/base-testing.md#acreditación-operativa-de-ca-31-de-la-migración-csrf-del-28122026)
