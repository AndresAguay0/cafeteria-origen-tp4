# Proposal

## Why

Las funcionalidades 2 y 3 requieren consultar el menú público por GraphQL. El esquema ya declara ambas consultas y el servicio REST resuelve parte de los filtros y el cálculo de precios.

## What Changes

- Listar productos activos sin sesión y combinar tipo, origen, texto y precio máximo mediante consultas parametrizadas. Tratar el filtro nulo y los campos nulos como omitidos.
- Aplicar un límite de 1 a 100, con 50 por defecto y `BAD_USER_INPUT` fuera del rango.
- Consultar por ID y devolver `null` ante productos ausentes o inactivos. Para IDs inválidos, devolver `null` sin errores ni acceso a la base.
- Usar `calcularPrecio` en lista y detalle.

## Capabilities

### New Capabilities

- `catalogo-productos` cubre el listado y el detalle públicos de productos.

### Modified Capabilities

Ninguna.

## Impact

La implementación futura afectará a los resolvers de Query y Producto, al servicio de catálogo y a sus pruebas. La compatibilidad con REST es transitoria hasta completar la migración general a GraphQL. Se preservan el esquema GraphQL, el frontend y las dependencias actuales.
