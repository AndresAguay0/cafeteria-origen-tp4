## Why

El TP4 de d13b5c0 tenía 28 pruebas funcionales. En 63fd2da conviven los originales REST, contratos posteriores y pruebas GraphQL distribuidas entre funcionales y seguridad. Contar archivos o respuestas 200 ocultaría diferencias de rol, precios e importes. El integrante E propone acreditar cada aserción con la matriz de design.md.

## What Changes

- Referenciar 17 equivalencias GraphQL existentes y tres contratos HTTP conservados. Completar ocho filas con siete regresiones propuestas, agrupando nombres y precios en una consulta.
- Mantener las pruebas REST durante la transición. Separar la preparación GraphQL de las llamadas REST y coordinar con C los auxiliares compartidos.
- Exigir evidencia por caso, aislamiento y limpieza verificable. El PR actual solo contiene especificación. TDD espera revisión, aprobación e integración y una decisión sobre los verdes iniciales.

## Capabilities

### New Capabilities

- `migracion-tests-funcionales-tp4` acredita la cobertura funcional histórica mediante la API real.

### Modified Capabilities

Ninguna. Se mantienen los contratos vigentes de sesión, catálogo, pedidos, autorización, reportes y testing.

## Impact

Incidencia preexistente abierta en la limpieza REST de CA-19 y CA-20 de pedidos. Su resolución en un cambio independiente es condición previa para ejecutar las suites afectadas, incluido el agregado funcional. El análisis de alcance y las referencias están en design.md. Se preservan ambos casos y el contrato aprobado.

Futuras pruebas de integración Node y su selección explícita, sujetas a aprobación. Sin cambios en SDL, aplicación, frontend, rutas, dependencias, guardas, auxiliares globales ni suites existentes. No autoriza retirar REST ni ejecutar contra datos compartidos.
