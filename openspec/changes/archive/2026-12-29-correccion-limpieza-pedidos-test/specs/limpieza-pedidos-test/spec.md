# Delta de limpieza de pedidos

## ADDED Requirements

### Requirement: Limpieza ante los resultados de las regresiones REST de creación

Cada ejecución de CA-19 y cada subcaso de CA-20 de `crear-pedido` SHALL distinguir rechazo sin escritura, alta propia acreditada y resultado incierto. La limpieza MUST conservar las aserciones, los datos enviados y todos los fallos. Solo un ID válido devuelto por ese POST y acreditado como nuevo y propio habilita el borrado parametrizado. Quedan prohibidos los selectores por coincidencias, la limpieza global, el reset y el seed.

#### Scenario: CA-4 Alta de cien unidades con coincidencias previas

- **GIVEN** CA-19 con el cliente aleatorio original, mesa `3`, cien unidades de Muffin de chocolate y un pedido anterior con igual cliente y mesa e ítems propios
- **WHEN** el POST devuelve el ID de la única alta acreditada
- **THEN** se registra antes de cualquier aserción funcional y se comprueban HTTP 201, un ítem, cantidad 100 y total igual a 100 por el precio del producto
- **AND** se elimina únicamente ese pedido por ID parametrizado con sus ítems y permanecen intactas todas las filas anteriores

#### Scenario: CA-5 Fallo funcional posterior al alta de CA-19

- **GIVEN** un ID devuelto y propio registrado antes de las comprobaciones
- **WHEN** falla una aserción de estado, ítems, cantidad o importe
- **THEN** se limpia por ese ID aunque falle la primera aserción y se conserva el fallo original

#### Scenario: CA-6 Rechazos correctos de CA-20 sin borrados

- **GIVEN** los dos subcasos originales con una unidad de Muffin de chocolate y pedidos previos que coinciden con la marca en cliente o mesa
- **WHEN** se omite mesa y luego se omite cliente en peticiones independientes
- **THEN** cada respuesta tiene HTTP 400 y cuerpo exacto `{"error":"La mesa no es válida."}` y `{"error":"El nombre del cliente no es válido."}` respectivamente
- **AND** cada subcaso comprueba ambos conteos antes y después del POST sin nuevas filas, conserva pedidos e ítems previos y no intenta ningún borrado

#### Scenario: CA-7 Alta inesperada acreditada en CA-20

- **GIVEN** cualquiera de las dos omisiones de CA-20
- **WHEN** se crea un pedido y la respuesta devuelve su ID válido con propiedad inequívoca
- **THEN** se registra el ID inmediatamente y se evalúa la ausencia de escrituras antes de limpiar, incluso si el estado o el cuerpo son incorrectos
- **AND** solo se limpia por ese ID parametrizado, se preservan las filas anteriores y el subcaso falla aun si la limpieza tiene éxito

#### Scenario: CA-8 Falta de evidencia de propiedad

- **GIVEN** un alta esperada, una creación inesperada o un resultado anómalo en cualquiera de los casos
- **WHEN** falta el ID, es inválido, ya existía, no corresponde al alta, hay varias altas posibles o no se puede verificar la propiedad
- **THEN** el caso falla sin intentar borrar, informa la causa y cualquier posible residuo, y conserva los errores funcionales
- **AND** ni una marca coincidente ni una diferencia de filas permiten reconstruir el ID para borrar

#### Scenario: CA-9 Error durante la limpieza

- **GIVEN** una creación propia acreditada con o sin fallo funcional previo
- **WHEN** falla el borrado, no afecta exactamente un pedido o falla la comprobación del estado final
- **THEN** el caso falla e informa el error de limpieza y el posible residuo junto con todo fallo original sin ampliar el borrado

#### Scenario: CA-10 Pérdida de garantías de aislamiento

- **GIVEN** una ejecución sin garantía de exclusividad, identidad efectiva o privilegios autorizados
- **WHEN** se intenta iniciar el caso o limpiar un alta
- **THEN** se interrumpe antes de la escritura afectada y se reporta el riesgo sin exponer secretos ni descartar errores anteriores
