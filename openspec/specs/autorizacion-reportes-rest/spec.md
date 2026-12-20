# autorizacion-reportes-rest Specification

## Purpose
Define quién puede leer los reportes por las rutas REST de `/api/reportes`, mientras sigan montadas, para que no permitan saltear el control de rol de los reportes en GraphQL.

## Requirements

### Requirement: Reportes por REST restringidos a ADMIN
Las cinco rutas GET de `/api/reportes` SHALL responder solo a una sesión con rol ADMIN (dec. 13). Sin sesión, la API MUST responder 401; con una sesión de CLIENTE, MOZO o BARISTA, 403. Una sesión vencida o una cookie `sid` desconocida MUST tratarse como sin sesión. Un rechazo MUST NOT incluir datos de los reportes. Origen: falla 18.

#### Scenario: CA-1 rechaza los reportes sin sesión con 401
- **GIVEN** un visitante sin sesión, en tres casos: sin cookie, con una cookie `sid` que no corresponde a ninguna sesión y con la cookie de una sesión vencida
- **WHEN** envía `GET` a cada una de las cinco rutas de `/api/reportes`, con `?variedad=Brasil` en `ventas-por-variedad`
- **THEN** cada respuesta tiene estado 401 y el mensaje exacto `Necesitás iniciar sesión.`
- **AND** el cuerpo tiene solo el campo `error`

#### Scenario: CA-2 rechaza los reportes con otro rol con 403
- **GIVEN** un usuario con sesión, en un caso por cada rol: CLIENTE, MOZO y BARISTA
- **WHEN** envía `GET` a cada una de las cinco rutas de `/api/reportes`, con `?variedad=Brasil` en `ventas-por-variedad`
- **THEN** cada respuesta tiene estado 403 y el mensaje exacto `No tenés permisos para esta operación.`
- **AND** el cuerpo tiene solo el campo `error`

#### Scenario: CA-3 un ADMIN lee cada reporte con 200
- **GIVEN** un usuario con sesión y rol ADMIN
- **WHEN** envía `GET` a cada una de las cinco rutas de `/api/reportes`, con `?variedad=Brasil` en `ventas-por-variedad`
- **THEN** cada respuesta tiene estado 200, con el cuerpo de hoy:
  - `facturacion`: `facturado` y `pedidos`
  - `cantidad-vendida`: `cantidadVendida`, un objeto
  - `mas-vendido`: `producto`, un objeto o `null`
  - `ticket-promedio`: `promedio`
  - `ventas-por-variedad`: `ventas`, un arreglo
