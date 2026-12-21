## ADDED Requirements

### Requirement: Identidad opcional en la fixture exclusiva de usuario

`conUsuarioExclusivo` SHALL admitir `conUsuarioExclusivo(rol, caso, { uuid })` y distinguir ausencia de opciones de opciones inválidas. MUST validar la marca y la longitud del username antes de adquirir una conexión. El callback conserva el contrato `{ id, username, password }`.

#### Scenario: CA-14 Llamada sin UUID retrocompatible

- **GIVEN** la llamada de dos argumentos o el tercer argumento `undefined`
- **WHEN** el auxiliar crea dos fixtures superpuestas con generación aleatoria controlada
- **THEN** usa usernames distintos de 31 caracteres, con `fx_` y 28 dígitos hexadecimales en minúsculas
- **AND** cada callback recibe la identidad y la contraseña de su propia invocación y cada cierre retira únicamente su fila.

#### Scenario: CA-15 UUID externo válido y username exacto

- **GIVEN** un objeto con un UUID v4 de 36 caracteres ASCII en minúsculas, bloques `8-4-4-4-12`, versión `4` y variante `8`, `9`, `a` o `b`
- **WHEN** el auxiliar recibe `{ uuid }`
- **THEN** usa como parámetro y devuelve al callback el username exacto `fx_` seguido del UUID completo, de 39 caracteres
- **AND** crea el usuario con el rol solicitado, genera su contraseña independientemente de la marca, guarda el hash bcrypt y entrega el id retornado por el alta.

#### Scenario: CA-16 Entrada inválida o longitud incompatible

- **GIVEN** opciones presentes sin UUID válido, incluido objeto vacío, valor nulo, no cadena, longitud incorrecta, espacios, mayúsculas, llaves, formato compacto, versión o variante incorrecta
- **WHEN** se invoca el auxiliar con cada entrada
- **THEN** falla con un error local de validación, en castellano, antes de adquirir un cliente, consultar, escribir o invocar el callback
- **AND** el error no refleja la entrada y el auxiliar no cambia la marca ni elige otro nombre.

### Requirement: Colisión y propiedad del usuario de prueba

El auxiliar SHALL comprobar la ausencia del username exacto antes de insertar y MUST tratar como fallo una colisión confirmada por la restricción única durante el alta. La limpieza MUST acreditar propiedad por coincidencia única de username y hash propios y cotejar cualquier id devuelto por el alta. La baja MUST usar id, username y hash parametrizados.

#### Scenario: CA-17 Colisión en la lectura previa o durante el alta

- **GIVEN** por separado una fila preexistente con el username derivado del UUID y una fila rival que ocupa ese username entre la lectura previa y el `INSERT`, con rechazo de unicidad `23505`
- **WHEN** se intenta crear el fixture con el mismo UUID
- **THEN** el primer recorrido no intenta el alta y el segundo informa el rechazo del alta
- **AND** ninguno modifica ni elimina la fila ajena, invoca el callback, reintenta el alta con otro nombre ni inicia una baja de recuperación.

#### Scenario: CA-18 UUID conocido con propiedad insuficiente

- **GIVEN** una limpieza con un candidato que coincide solo por username, con hash distinto, con id distinto del retornado o con identificación contradictoria
- **WHEN** el auxiliar comprueba la propiedad del supuesto usuario
- **THEN** no despacha un `DELETE`, mantiene las filas observadas e informa la falta de confirmación de propiedad.

#### Scenario: CA-19 Recuperación de alta sin respuesta

- **GIVEN** un `INSERT` intentado que pierde la respuesta sin confirmar una colisión
- **WHEN** el auxiliar busca el usuario con el username y el hash de esa invocación
- **THEN** si hay una coincidencia inequívoca con id válido, limpia por id, username y hash y confirma ausencia por id y username
- **AND** si no hay coincidencia acreditada o hay múltiples candidatos, conserva las filas e informa que no pudo limpiar con certeza
- **AND** en ambos caminos conserva el error del alta, con su saneamiento habitual cuando proviene del driver, y no invoca el callback.

### Requirement: Verificación de conexiones y cierre del fixture

El auxiliar SHALL verificar entorno y destino del pool y de cada conexión antes de escribir y MUST verificar identidad y privilegios efectivos en cada cliente que ejecuta el alta o la baja. MUST liberar los clientes adquiridos y comprobar el efecto de la limpieza, preservando los fallos del caso y de cada etapa.

#### Scenario: CA-20 Guardas antes del alta y de la baja

- **GIVEN** un UUID válido y un entorno o destino incompatible, identidad o permisos incompatibles, o una revocación ocurrida después del alta
- **WHEN** se intenta la operación afectada
- **THEN** esa operación no escribe y se reporta el fallo; en particular la limpieza revalida el destino y los privilegios antes de borrar
- **AND** se libera cada cliente adquirido, incluso si falla la guarda.

#### Scenario: CA-21 Limpieza verificada tras éxito o fallo del callback

- **GIVEN** una alta confirmada con UUID externo, con otras filas preexistentes y con el callback ya concluido con éxito o con un error ordinario
- **WHEN** el auxiliar elimina el usuario cuya propiedad está confirmada
- **THEN** exige una única fila afectada y comprueba que ya no exista por id ni por username, preservando las filas ajenas
- **AND** comunica un fallo de limpieza si la baja no afecta exactamente una fila o si la relectura encuentra un residuo
- **AND** si solo falló el callback, propaga ese mismo error después de limpiar.

#### Scenario: CA-22 Conservación y saneamiento de errores del recorrido y el cierre

- **GIVEN** un fallo previo del alta o del callback y otro fallo de recuperación, baja o verificación de residuos
- **WHEN** el auxiliar termina el cierre
- **THEN** el `AggregateError` conserva primero el fallo inicial y luego el de limpieza, sin perder la identidad del error ordinario del callback
- **AND** los errores de PostgreSQL se informan por etapa sin revelar contraseña, hash, detalles de filas ni SQL.
