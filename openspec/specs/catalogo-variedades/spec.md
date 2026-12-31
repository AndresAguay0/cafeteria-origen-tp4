# catalogo-variedades Specification

## Purpose

Permite consultar públicamente las variedades de café disponibles, con sus descripciones y en el orden del catálogo, para que tanto visitantes como el panel puedan usar la misma lista de opciones.

## Requirements

### Requirement: Consulta pública de variedades

Para datos válidos, `Query.variedades: [Variedad!]!` SHALL devolver cada nombre distinto y no nulo en el orden del servicio, sin filtros adicionales ni límite. Cada descripción SHALL coincidir con la nota de ese nombre en `NOTAS_ORIGEN` (decisión 20).

#### Scenario: CA-1 devuelve variedades distintas con descripción

- **GIVEN** un catálogo compuesto por dos productos activos de Brasil, uno activo sin variedad y uno inactivo de Colombia
- **WHEN** una petición GraphQL consulta `variedades { nombre descripcion }`
- **THEN** recibe sin errores exactamente Brasil y Colombia, una vez cada una, en el orden del servicio y con las descripciones respectivas de `NOTAS_ORIGEN`

#### Scenario: CA-2 no hay variedades

- **GIVEN** ningún producto tiene una variedad no nula
- **WHEN** una petición GraphQL consulta `variedades { nombre descripcion }`
- **THEN** recibe `data.variedades` igual a `[]` sin errores

### Requirement: Acceso público

`Query.variedades` SHALL ofrecer la misma lista a visitantes y usuarios de cualquier rol.

#### Scenario: CA-3 acceso público con cualquier sesión o rol

- **GIVEN** el mismo catálogo válido no vacío y cinco peticiones, una sin sesión y una por cada rol CLIENTE, MOZO, BARISTA y ADMIN
- **WHEN** consulta `variedades { nombre descripcion }`
- **THEN** las cinco respuestas contienen los mismos nombres y descripciones en el mismo orden, sin errores

### Requirement: Consulta conjunta del panel

El servidor SHALL resolver los dos campos raíz de `ConsultarProductosAdmin` en una única operación. El límite de productos solo se aplica a `productos`.

#### Scenario: CA-4 ConsultarProductosAdmin recupera productos y variedades juntos

- **GIVEN** una sesión ADMIN y el catálogo descrito en CA-1
- **WHEN** se ejecuta `ConsultarProductosAdmin($limit: Int!)` con `limit: 50`, solicitando `productos(limit: $limit) { id nombre tipo variedad { nombre } precio }` y `variedades { nombre }`
- **THEN** la misma respuesta contiene los tres productos activos con los campos solicitados en `data.productos` y los nombres Brasil y Colombia en el orden del servicio en `data.variedades`, sin errores

### Requirement: Inconsistencia de datos persistidos

Si el servicio devuelve un nombre ajeno al dominio de `NOTAS_ORIGEN`, `Query.variedades` SHALL fallar con el error interno saneado aunque solo se solicite el nombre. Se prohíbe omitir la variedad o sustituir la nota por una cadena vacía.

#### Scenario: CA-5 variedad persistida desconocida

- **GIVEN** el servicio devuelve una variedad persistida desconocida junto con una válida
- **WHEN** se ejecuta `Query.variedades` tanto con `{ nombre descripcion }` como con `{ nombre }` en operaciones separadas
- **THEN** cada operación devuelve `data: null`, `extensions.code = INTERNAL_SERVER_ERROR` y el mensaje exacto «Error interno.» de `formatError`, sin resultados parciales, nombre desconocido, SQL, trazas ni otros datos internos
