# ☕ Cafetería Origen — proyecto didáctico de Ciberseguridad

### Integrantes GRUPO 6
> - Andrés Aguayo
> - Alesio Cragno
> - Fabricio Maida
> - Ailén Villalba
> - Valentina Vitale

---

> Sitio web y API de una cafetería de especialidad, desarrollado para el trabajo práctico final de **Programación IV — TUP, UTN FRBB**.
>
> La historia es la de **Valentina**, que abrió una cafetería de especialidad y necesita organizar los pedidos de su negocio.

El proyecto parte de Cafetería Origen del TP4 y aborda la migración de REST a GraphQL, conservando las correcciones de seguridad anteriores e incorporando controles específicos para los riesgos de GraphQL.

El equipo utiliza **OpenSpec** como herramienta de SDD (Specification-Driven Development), junto con TDD (Test-Driven Development) y agentes de inteligencia artificial.

Las especificaciones se revisan y aprueban mediante Pull Requests antes de implementar los cambios. Las validaciones pendientes se indican en la documentación de testing.

---

## 1. Levantar el proyecto

Requisitos: **Docker Desktop** (o Docker Engine + Compose v2).

```bash
cd cafeteria-origen
docker compose up -d --build
```

| Qué | Dónde |
|---|---|
| Sitio web | http://localhost:8080 |
| Panel de administración | http://localhost:8080/admin.html |
| API | http://localhost:8080/api |
| Healthcheck | http://localhost:8080/api/salud |
| API GraphQL | http://localhost:8080/graphql |

> **Si el puerto 8080 está ocupado** (es muy común en máquinas con varios
> proyectos): `export APP_PORT=8090` (Linux/macOS) o `$env:APP_PORT=8090`
> (PowerShell) antes de `docker compose up -d`.

Otros comandos:

```bash
docker compose ps              # estado de los contenedores
docker compose logs -f app     # logs de la aplicación
docker compose restart app     # reiniciar tras editar código
docker compose down            # bajar los contenedores
docker compose down -v         # bajar TODO y borrar la base (volumen)
```

### Editar código

El código está **montado desde el host** (`./src`, `./tests`, `./scripts`), así que
se edita con el IDE y el contenedor toma los cambios al reiniciar:

```bash
docker compose restart app
```

### Correr los tests

El proyecto dispone de diferentes niveles de pruebas y verificaciones.

| Comando | Alcance |
|---|---|
| `npm test` | Batería funcional del perfil local autorizado (Node y Vitest) |
| `npm run test:node` | Selección funcional de Node Test según su perfil |
| `npm run test:vitest` | Pruebas aisladas de Vitest |
| `npm run test:seguridad` | Batería de regresión de seguridad |
| `npm run test:todo` | Todas las suites Node Test seleccionadas y Vitest |
| `npm run test:db` | Verificaciones de integración con PostgreSQL de testing |
| `npm run test:e2e` | Recorridos E2E con Playwright |
| `npm run typecheck` | Verificación estática de TypeScript |

El agregador de pruebas ejecuta Vitest con `NODE_ENV=test` y excluye las variables de entorno heredadas con prefijo `DB_`.

#### Aislamiento de las pruebas

Las suites que realizan escrituras sobre PostgreSQL requieren un entorno de testing autorizado y las garantías de aislamiento correspondientes.

#### Acreditaciones funcionales y de seguridad registradas

| Perfil y revisión | Alcance y resultado |
|---|---|
| Docker Desktop en Ubuntu WSL2, `d7829a6` (23/12/2026) | CA-5 de `integracion-runners-reserva`. Piloto reservado de pedidos CA-19 y CA-20, complemento histórico de Node (304/304) y Vitest aislado sin red (2016/2016 en 114 archivos). Los tres tramos terminaron con salida 0 y sus cierres quedaron registrados. |
| Ubuntu WSL2 con systemd y PostgreSQL privado, `b774ed2` (24/12/2026) | CA-6 a CA-8 de `integracion-runners-reserva`. `npm test` sin Docker terminó con salida 0 (304/304 Node y 2025/2025 Vitest en 115 archivos) y cierre confirmado. CA-7 se comprobó con pruebas aisladas y CA-8 con una recuperación autorizada tras una retención real. |

En la revisión común `43b173378c80c696d127c4400b22a26439136839`, E informó `npm test` con 304/304 pruebas de Node y 2172/2172 de Vitest, salida `0` y reserva liberada. `npm run test:seguridad` terminó con salida `0`, las seis selecciones aprobadas y liberadas y el cierre confirmado del complemento histórico de 20 archivos. Ambos registros de reservas quedaron vacíos. La recuperación supervisada CA-13 se registra por separado. [Acreditación de la revisión común](docs/base-testing.md#acreditación-integral-de-la-revisión-común).

En `d500ac5`, la [validación final de retirada REST](docs/sesiones/retirada-rest-validacion-final-d500ac5.md) registró Node 302/302 y Vitest 2257/2257 en ambos perfiles funcionales, piloto aprobado y liberado, seguridad con cinco selecciones liberadas y complemento histórico de 17 archivos, CA-31 aprobado y checklist 39/39. Las cifras previas se conservan como historial.

Consultar:

- [PostgreSQL aislado para testing y evidencia de las validaciones](docs/base-testing.md).
- [Pruebas E2E con Playwright](docs/playwright-e2e.md).

No ejecutar pruebas con escrituras sobre bases de desarrollo o producción.

### Correr la checklist de seguridad

```bash
docker compose exec app npm run check:security
```

Devuelve **1** mientras queden controles críticos sin cubrir. Es el **análisis
estático** que complementa a la batería: mira el código, no ejecuta ataques.
El objetivo es que termine en `✔` sin que se rompan los tests.
### GraphQL Code Generator

Los tipos de GraphQL se generan automáticamente a partir de
`src/graphql/schema.graphql`.

Requisitos: Node.js ^22.22.2 y las dependencias instaladas
mediante npm ci.

Para generar o actualizar los tipos:

```bash
npm run codegen
```

Para verificar que los tipos estén sincronizados con el SDL:

```bash
npm run codegen:check
```

Estos comandos también pueden ejecutarse dentro de Docker:

```bash
docker compose exec app npm run codegen
docker compose exec app npm run codegen:check
```

Los tipos generados se encuentran en
`src/graphql/generated/types.ts` e incluyen argumentos,
resultados y tipos de resolvers vinculados al Contexto GraphQL.

El archivo generado se versiona y no debe editarse manualmente.
Los cambios aprobados del SDL deben acompañarse de la
regeneración de los tipos.

Los tipos generados no reemplazan las validaciones Zod.
Los tres usos de any producidos automáticamente en los
helpers de suscripciones constituyen una excepción exclusiva
del código autogenerado, aprobada por el equipo.
Se mantiene la prohibición de utilizar any en código manual.
---

## 2. Usuarios de prueba

| Usuario | Contraseña | Rol | Qué sirve para |
|---|---|---|---|
| `admin` | `admin` | admin | Credencial **por defecto** (falla de configuración) |
| `valentina` | `origen2024` | admin | La dueña del negocio |
| `barista` | `cafe123` | barista | Usuario legítimo no administrador |
| `mozo` | `mozo123` | mozo | Personal de sala |
| `cliente` | `cliente` | cliente | Para probar la **escalada de privilegios** |

Las contraseñas están en **texto plano** en la base (falla intencional).

---

## 3. Estructura

```
cafeteria-origen/
├── docker-compose.yml          # app + base de datos, red propia (10.89.0.0/24)
├── Dockerfile
├── tsconfig.json               # configuración de TypeScript
├── docker/initdb/              # esquema SQL + usuario de mínimos privilegios
├── src/
│   ├── server.ts               # arranque
│   ├── app.ts                  # Express, middlewares, rutas
│   ├── config.ts               # configuración  ← secretos hardcodeados (falla)
│   ├── db.ts                   # pool de PostgreSQL
│   ├── catalogo.ts             # catálogo y cálculo de precios
│   ├── inicializar.ts          # carga inicial de datos
│   ├── tipos.ts                # tipos compartidos (filas de la base, sesión)
│   ├── middleware/             # sesión, auth, errores
│   ├── services/               # lógica de negocio  ← inyecciones SQL
│   ├── routes/                 # endpoints REST
│   └── public/                 # el sitio web (HTML + CSS + JS)
├── tests/                      # tests funcionales (npm test)
│   ├── productos.test.ts
│   ├── pedidos.test.ts
│   ├── auth.test.ts
│   ├── reportes.test.ts
│   ├── seguridad.test.ts            # batería de seguridad (npm run test:seguridad)
│   ├── seguridad-login.test.ts      # (aislada: usa el rate limiter)
│   └── seguridad-fuerza-bruta.test.ts
└── scripts/check-security.ts   # checklist de seguridad (npm run check:security)
```

---

## 4. API
### API REST vigente

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/salud` | Healthcheck |
| POST | `/api/admin/imagenes` | Subida protegida, con sesión ADMIN, origen y token CSRF propios |

Las demás rutas de negocio, autenticación y diagnóstico bajo `/api` fueron retiradas y responden el 404 JSON común. Las operaciones de negocio se realizan por GraphQL.

### API REST histórica (TP4, retirada)

La tabla se conserva como referencia de la migración, no como documentación de endpoints disponibles.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/productos?tipo=&variedad=&q=` | Catálogo con filtros |
| GET | `/api/productos/variedades` | Orígenes disponibles |
| GET | `/api/productos/:id` | Un producto |
| POST | `/api/pedidos` | Crear pedido (devuelve el total) |
| GET | `/api/pedidos?mesa=` | Pedidos de todas las mesas |
| GET | `/api/pedidos/:id` | Pedido con sus items |
| PATCH | `/api/pedidos/:id/estado` | Cambiar estado |
| GET | `/api/reportes/facturacion` | Total facturado |
| GET | `/api/reportes/cantidad-vendida` | Unidades por tipo |
| GET | `/api/reportes/mas-vendido` | Producto más vendido |
| GET | `/api/reportes/ticket-promedio` | Ticket promedio |
| GET | `/api/reportes/ventas-por-variedad?variedad=` | Ventas por origen |
| GET | `/api/comentarios` · POST `/api/comentarios` | Reseñas |
| POST | `/api/auth/login` · `/api/auth/logout` · GET `/api/auth/yo` | Sesión |
| — | `/api/admin/*` | Panel (usuarios, productos, conexión, subida de archivos) |
| GET | `/api/_diagnostico` | Diagnóstico del servidor |

### API GraphQL

El endpoint GraphQL está disponible en `/graphql`.

El esquema está definido en [schema.graphql](src/graphql/schema.graphql).
Las peticiones POST utilizan `Content-Type: application/json`.

El esquema y los inputs de producto omiten `stock` porque el TP4 carece de esa columna. En `productos`, `pedidos`, `resenas` y `Mesa.pedidos`, `limit` tiene un valor predeterminado de 50 y un máximo de 100.

#### Consultas públicas

```graphql
query Catalogo {
  productos(filtro: { tipo: EXPRESO }, limit: 20) {
    id nombre precio
  }
}

query DetalleProducto($id: ID!) {
  producto(id: $id) {
    id nombre descripcion precio
  }
}


query Variedades {
  variedades {
    nombre
    descripcion
  }
}

query DetallePedido($id: ID!) {
  pedido(id: $id) {
    id estado total
  }
}

query Resenas {
  resenas(limit: 20) {
    id autor texto puntaje
  }
}
```


#### Sesión y autenticación

```graphql
mutation IniciarSesion($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) {
    id usuario rol
  }
}

query UsuarioActual {
  yo {
    id usuario nombre rol
  }
}

query ObtenerCsrf {
  csrfToken
}

mutation CerrarSesion {
  logout
}

mutation CambiarContrasena($nueva: String!) {
  cambiarMiContrasena(nueva: $nueva) {
    id usuario
  }
}
```

La sesión se mantiene mediante cookies. Según la decisión 29, cualquier rol con sesión válida puede usar `cambiarMiContrasena` para cambiar su propia contraseña. En REST, la operación estaba en el router de administración. Al confirmar el cambio se cierran todas las sesiones del usuario, incluida la actual.

#### Gestión de pedidos

```graphql
mutation CrearPedido($input: NuevoPedidoInput!) {
  crearPedido(input: $input) {
    id estado total
  }
}

query ListarPedidos {
  pedidos(limit: 50, orden: DESC) {
    id estado total
    mesa { numero }
  }
}

mutation CambiarEstado($id: ID!, $estado: EstadoPedido!) {
  cambiarEstadoPedido(id: $id, estado: $estado) {
    id estado
  }
}
```

La creación de pedidos es pública. El listado requiere rol `BARISTA`, `MOZO` o `ADMIN`. El cambio de estado requiere rol `BARISTA` o `ADMIN`.

| Estado en GraphQL | Valor en PostgreSQL |
|---|---|
| `PENDIENTE` | `abierto` |
| `EN_PREPARACION` | `preparando` |
| `LISTO` | `listo` |
| `ENTREGADO` | `entregado` |
| `CANCELADO` | `cancelado` |

#### Gestión de reseñas

```graphql
mutation CrearResena($texto: String!, $puntaje: Int!) {
  crearResena(texto: $texto, puntaje: $puntaje) {
    id autor texto puntaje
  }
}

mutation EliminarResena($id: ID!) {
  eliminarResena(id: $id)
}
```

Crear una reseña requiere una sesión válida. Eliminarla requiere
rol `ADMIN`.

#### Administración de productos

```graphql
mutation CrearProducto($input: NuevoProductoInput!) {
  crearProducto(input: $input) {
    id nombre precio
  }
}

mutation ActualizarProducto($id: ID!, $input: ActualizarProductoInput!) {
  actualizarProducto(id: $id, input: $input) {
    id nombre precio
  }
}

mutation EliminarProducto($id: ID!) {
  eliminarProducto(id: $id)
}
```

Estas operaciones requieren rol `ADMIN`. La eliminación de productos corresponde a una baja lógica.

#### Administración de usuarios

```graphql
query Usuarios {
  usuarios {
    id usuario nombre rol
  }
}

mutation CambiarRol($id: ID!, $rol: Rol!) {
  cambiarRol(usuarioId: $id, rol: $rol) {
    id usuario rol
  }
}

mutation ActualizarUsuario($id: ID!, $input: ActualizarUsuarioInput!) {
  actualizarUsuario(id: $id, input: $input) {
    id usuario nombre rol
  }
}
```

Estas operaciones requieren rol `ADMIN`. Un usuario no puede cambiar su propio rol.

#### Reportes

```graphql
query Facturacion {
  facturacion {
    facturado pedidos
  }
}

query CantidadVendida {
  cantidadVendidaPorTipo {
    tipo unidades
  }
}

query MasVendido {
  masVendido {
    id nombre tipo unidades
  }
}

query TicketPromedio {
  ticketPromedio
}

query ReporteOrigen {
  reportePorOrigen {
    variedad producto unidades facturado
  }
}
```

Todos los reportes requieren rol `ADMIN` y admiten filtros opcionales de fechas.

#### Probar conexión con el proveedor

La mutación `probarConexion` requiere rol `ADMIN` y valida el host mediante una lista blanca.
La decisión 8 reemplaza el retorno `Boolean!` previsto en la consigna por `ResultadoPing`, con `comando`, `salida` y `error`. Así el panel puede seguir mostrando la salida del comando.

Ejemplo ejecutado con la aplicación en Docker:

```graphql
mutation ProbarConexionAdmin($host: String!) {
  probarConexion(host: $host) {
    comando
    salida
    error
  }
}
```

**Variables:**

```json
{
  "host": "127.0.0.1"
}
```

**Resultado observado:**

- Comando ejecutado: `ping -c 3 127.0.0.1`.
- Paquetes transmitidos: 3.
- Paquetes recibidos: 3.
- Pérdida de paquetes: 0%.
- Tiempo medio de respuesta: 0,144 ms.
- Campo `error`: `null`.

La operación también fue verificada mediante una petición directa a `/graphql` desde la consola del navegador.

Esta comprobación acredita la conectividad local, no la conectividad con un proveedor externo.

#### Operaciones exclusivas de testing

El entorno de testing incorpora una extensión del esquema GraphQL con las siguientes operaciones:

```graphql
mutation Resetear {
  resetear
}

mutation Sembrar {
  sembrar
}
```

Estas operaciones están disponibles exclusivamente en el entorno autorizado de testing (`NODE_ENV=test`).

No deben ejecutarse sobre bases de desarrollo o producción.

#### Consideraciones sobre los ejemplos

Cada operación nombrada debe ejecutarse individualmente, proporcionando sus variables cuando corresponda y utilizando los permisos requeridos.

Los ejemplos describen el uso del esquema. No representan por sí mismos evidencia de ejecución satisfactoria de todas las operaciones.

### Reglas de negocio

`total de un pedido = Σ (calcularPrecio(producto) × cantidad)`
`calcularPrecio = gramos × precioPorGramo + precioBase`

Precio por gramo: Brasil 140 · Colombia 180 · Etiopía 240.
Precio base: espresso 2500 · filtrado 3200 · muffin 2500 · torta 4200.

El catálogo son **20 productos**: 9 espressos + 9 filtrados + 2 de pastelería.

---

## 5. Las fallas que hay que encontrar

Están alineadas con las planillas de seguridad del apunte y con OWASP Top 10.
La tabla es un resumen histórico de las fallas del TP4, con algunas ubicaciones anteriores al retiro. Sus destinos vigentes y la evidencia de las regresiones se documentan en el [cierre de retirada REST](docs/sesiones/retirada-rest-validacion-final-d500ac5.md). El **inventario detallado con archivo y línea** está en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md).

| # | Falla | Dónde | Control del checklist |
|---|---|---|---|
| 1 | **Inyección SQL** en el login | `services/usuarios.service.ts` | SQLI-01/02 |
| 2 | **Inyección SQL** en los filtros del catálogo | `services/catalogo.service.ts` | SQLI-01/02 |
| 3 | **Inyección SQL** en el filtro por mesa | `services/pedidos.service.ts` | SQLI-01/02 |
| 4 | **Inyección SQL** en el reporte por origen | `services/reportes.service.ts` | SQLI-01/02 |
| 5 | **XSS reflejado** en el buscador y en los mensajes de error | `public/js/app.js`, `routes/` | XSS-01/02 |
| 6 | **XSS almacenado** en las reseñas | `public/js/app.js` | XSS-01/02 |
| 7 | **XSS de DOM** en el panel | `public/js/admin.js` | XSS-01 |
| 8 | **CSRF** en todos los formularios que cambian estado | `routes/` | CSRF-01/02 |
| 9 | **Validación débil**: cantidades negativas, sin límites | `services/pedidos.service.ts` | VAL-01/02/03 |
| 10 | **Subida de archivos sin restricciones** (ni extensión, ni MIME, ni tamaño) | `routes/admin.routes.ts` | VAL-04/05 |
| 11 | **Contraseñas en texto plano** | `services/usuarios.service.ts`, `inicializar.ts` | AUTH-01/02/03 |
| 12 | **Sin protección contra fuerza bruta** | `routes/auth.routes.ts` | AUTH-04 |
| 13 | **Cookie de sesión sin HttpOnly/Secure/SameSite** | `middleware/sesion.ts` | AUTH-05/06 |
| 14 | **ID de sesión predecible** (contador) | `middleware/sesion.ts` | AUTH-07/08 |
| 15 | **Sesiones que nunca expiran** | `middleware/sesion.ts` | AUTH-09/10 |
| 16 | **Logout que no invalida la sesión en el servidor** | `routes/auth.routes.ts` | AUTH-11 |
| 17 | **Enumeración de usuarios** en el login | `routes/auth.routes.ts` | AUTH-12 |
| 18 | **Autorización ausente**: cualquier usuario entra al panel | `routes/admin.routes.ts` | AUTH-14 |
| 19 | **Escalada de privilegios**: cualquiera se cambia el rol a admin | `routes/admin.routes.ts` | AUTH-15 |
| 20 | **Inyección de comandos** en "probar conexión" | `routes/admin.routes.ts` | CMD-01/02/03 |
| 21 | **Exposición de secretos** por `/api/_diagnostico` | `routes/debug.routes.ts` | CFG-03/04 |
| 22 | **Stack traces al cliente** | `middleware/errores.ts` | VAL-06 |
| 23 | **Sin cabeceras de seguridad** (helmet, CSP) | `app.ts` | XSS-03 / CFG-01 |
| 24 | **Base de datos sin contraseña y con el superusuario** | `docker-compose.yml` | SQLI-03/05 |

Los detalle de cada falla, cómo observarlas **sin automatizar** y cómo
corregirlas están en:

- **[`VULNERABILIDADES.md`](VULNERABILIDADES.md)** — **catálogo completo** con la
  ubicación exacta (archivo y línea) de las 28 fallas, por qué ocurre cada una,
  cómo se observa a mano y qué control del checklist cubre.
- **[`GUIA-PRACTICA.md`](GUIA-PRACTICA.md)** — para los alumnos.


Cada falla de la tabla tiene además **un test que la detecta** en
`npm run test:seguridad`. El mapeo falla → test está en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md) (columna *Test que la detecta*).

---

## 6. Reglas de la práctica

El apunte es explícito: **se observa y se defiende, no se automatiza**.

- Todo se hace **contra la instalación local** (`localhost`). Nunca contra sistemas ajenos.
- **No se escriben scripts que automatiquen ataques** (ni de fuerza bruta, ni de CSRF).
  La observación es manual, desde la interfaz.
- Cada práctica va acompañada de una **reflexión**: ¿qué habría que cambiar en un
  proyecto real para que esto no pasara?

---

## 7. Entregables del alumno

Copiar el link del repositorio en [`Documento de Google Sheet`](https://docs.google.com/spreadsheets/d/1pDqMmQXn5BgECrv8xF_jXD2uE_Iyz9xq38HmnOxnvBU/edit?gid=0#gid=0)

## Infraestructura de testing

Las suites `tests/vitest/**/*.vitest.test.{ts,js}` usan Vitest 5.0.5 y Vite 6.4.6. Corren en Node por defecto. Para usar jsdom 26.1.0, agregá `// @vitest-environment jsdom` al archivo. El setup compartido restaura mocks, temporizadores, variables globales y `localStorage` entre pruebas.

Para probar Apollo directamente, usá `conServidorApollo` con un SDL y resolvers de prueba. Pasá el `Contexto` en cada operación, por ejemplo con `crearContextoMock`. El helper espera el cierre de Apollo al terminar el bloque. Estas pruebas aisladas corren sin Docker ni PostgreSQL. Las baterías integrales requieren su perfil autorizado. [Helper de Apollo](tests/vitest/helpers/apollo.ts).

- [Configuración de PostgreSQL aislado y reset/seed](docs/base-testing.md).
- [Instalación y ejecución de pruebas E2E con Playwright](docs/playwright-e2e.md).

Las pruebas E2E requieren una base descartable y una reserva explícitamente autorizada. No deben ejecutarse sobre bases de desarrollo o producción.

## Documentación complementaria

- [Comparación REST vs. GraphQL](REST-VS-GRAPHQL.md).
- [Seguridad de GraphQL](SEGURIDAD-GRAPHQL.md).

- [Especificaciones OpenSpec](openspec/).
- [Bitácora de uso de inteligencia artificial](USO-DE-IA.md).
- [Registros de sesiones con agentes](docs/sesiones/).
- [Validación final de retirada REST: revisión, perfiles y evidencias](docs/sesiones/retirada-rest-validacion-final-d500ac5.md).
