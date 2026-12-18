# catalogo-productos Specification

## Purpose

Permitir que cualquier visitante consulte el menú activo, encuentre productos por sus características y conozca su precio final.

## Requirements

### Requirement: Listado público de productos

El sistema SHALL listar solo activos sin exigir sesión y permitir cualquier combinación de filtros opcionales.

#### Scenario: CA-1 catálogo sin filtros

- **GIVEN** los 20 productos iniciales y un inactivo
- **WHEN** un visitante consulta productos sin argumentos
- **THEN** recibe los 20 activos ordenados por tipo, variedad con nulos primero e ID.

#### Scenario: CA-2 tipo de producto

- **GIVEN** el catálogo inicial
- **WHEN** se consulta por separado cada tipo EXPRESO, FILTRADO y PASTELERIA
- **THEN** se reciben respectivamente 9, 9 y 2 productos del tipo solicitado.

#### Scenario: CA-3 origen exacto

- **GIVEN** el catálogo inicial
- **WHEN** se filtra por origen Colombia
- **THEN** se reciben solo los 6 cafés de Colombia.

#### Scenario: CA-4 texto en nombre o descripción

- **GIVEN** el catálogo inicial
- **WHEN** se busca por separado «pOCiLLo» y «CHIPS»
- **THEN** se reciben los seis pocillos por nombre y solo el muffin por descripción, respectivamente.

#### Scenario: CA-5 precio máximo inclusivo

- **GIVEN** un Espresso Pocillo Brasil de 5020 pesos
- **WHEN** se consulta con precioMax 5020 y luego 5019
- **THEN** el espresso aparece solo en la primera lista y ningún resultado supera su máximo.

#### Scenario: CA-6 pastelería sin gramos

- **GIVEN** el catálogo inicial
- **WHEN** se consulta con precioMax 2500
- **THEN** solo aparece el muffin con precio 2500.

#### Scenario: CA-7 intersección de filtros

- **GIVEN** el catálogo inicial
- **WHEN** se combinan EXPRESO, Brasil, texto «café» y precioMax 5020
- **THEN** solo aparece Espresso Pocillo Brasil.

#### Scenario: CA-8 sin coincidencias

- **GIVEN** el catálogo inicial con precios positivos
- **WHEN** se indica precioMax 0
- **THEN** se recibe [] sin errores.

#### Scenario: CA-23 filtro y campos nulos

- **GIVEN** el catálogo inicial y un mismo límite
- **WHEN** se compara `filtro: null` con omitir el filtro y se repite la comparación entre campos nulos y omitidos, tanto con todos los campos nulos como con `tipo: EXPRESO` y los demás nulos
- **THEN** cada par devuelve los mismos productos en el mismo orden sin errores y se siguen aplicando los campos no nulos.

### Requirement: Límite del listado

El sistema SHALL aplicar el límite después de filtrar y ordenar, usar 50 por defecto y aceptar únicamente enteros de 1 a 100 como valores no nulos.

#### Scenario: CA-9 límite omitido

- **GIVEN** 101 activos
- **WHEN** se omite limit
- **THEN** se reciben los primeros 50.

#### Scenario: CA-10 límite nulo

- **GIVEN** 101 activos
- **WHEN** se envía limit explícitamente null
- **THEN** se reciben los primeros 50.

#### Scenario: CA-11 mínimo tras filtrar

- **GIVEN** el catálogo inicial
- **WHEN** se filtra por PASTELERIA con limit 1
- **THEN** se recibe solo el primer producto de pastelería según el orden del listado.

#### Scenario: CA-12 máximo permitido

- **GIVEN** 101 activos
- **WHEN** se envía limit 100
- **THEN** se reciben los primeros 100.

#### Scenario: CA-13 rechazo de limit 0

- **GIVEN** un visitante sin sesión
- **WHEN** se envía limit 0
- **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».

#### Scenario: CA-14 rechazo de limit -1

- **GIVEN** un visitante sin sesión
- **WHEN** se envía limit -1
- **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».

#### Scenario: CA-15 rechazo de limit 101

- **GIVEN** un visitante sin sesión
- **WHEN** se envía limit 101
- **THEN** la operación falla con `extensions.code = BAD_USER_INPUT` y «Los datos enviados no son válidos.».

### Requirement: Detalle público y precio final

El sistema SHALL devolver solo productos activos por ID y usar calcularPrecio en lista y detalle.

#### Scenario: CA-16 detalle de café

- **GIVEN** el ID de Espresso Pocillo Brasil activo
- **WHEN** un visitante consulta el detalle y la lista
- **THEN** ambos devuelven el mismo ID, nombre y descripción, EXPRESO, Pocillo, 18 gramos, base 2500, 140 por gramo, precio 5020 y variedad Brasil con la descripción de NOTAS_ORIGEN.

#### Scenario: CA-17 detalle de pastelería

- **GIVEN** el ID del muffin activo
- **WHEN** se pide producto por ese ID sin sesión
- **THEN** precio es 2500 y variedad, tamanio y gramosCafe son null.

#### Scenario: CA-18 ID inexistente

- **GIVEN** un ID ausente
- **WHEN** se consulta producto por ese ID
- **THEN** data.producto es null sin errores.

#### Scenario: CA-19 producto inactivo

- **GIVEN** un producto retirado
- **WHEN** se pide su ID sin sesión
- **THEN** data.producto es null sin errores.

#### Scenario: CA-22 ID inválido sin acceso a la base

- **GIVEN** un registro de las llamadas a la base y un ID admitido por GraphQL que, tras convertirlo mediante `Number(id)`, no sea un entero comprendido entre 1 y 2147483647 inclusive, por ejemplo `"abc"`, `"0"`, `"-1"`, `"1.5"`, `"2147483648"`, `"9007199254740991"` o `"9007199254740992"`
- **WHEN** se consulta `producto(id)` con ese valor
- **THEN** `data.producto` es `null` sin errores y no se ejecuta ninguna consulta SQL.

### Requirement: Parametrización del catálogo

El sistema SHALL enviar los valores a PostgreSQL separados del texto SQL en ambas consultas.

#### Scenario: CA-20 parámetros del listado

- **GIVEN** un registro de las llamadas a la base
- **WHEN** se combinan EXPRESO, origen Colombia, texto con apóstrofo, precioMax 6000 y limit 7
- **THEN** tipo, origen, patrón de búsqueda, máximo y límite viajan como parámetros y el texto SQL solo contiene marcadores para esos valores.

#### Scenario: CA-21 parámetro del detalle

- **GIVEN** un registro de las llamadas a la base
- **WHEN** se consulta un ID numérico válido
- **THEN** el ID se vincula como parámetro y la consulta exige que el producto esté activo.
