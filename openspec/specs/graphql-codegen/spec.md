# graphql-codegen Specification

## Purpose

Proporcionar infraestructura de generación de tipos
TypeScript desde el esquema GraphQL de Cafetería Origen.

## Requirements

### Requirement: Generación desde el SDL

El proyecto SHALL generar los tipos TypeScript utilizando
exclusivamente el SDL versionado.

#### Scenario: CA-1 Generación automática

- **GIVEN** el SDL existente y las dependencias instaladas
- **WHEN** se ejecuta npm run codegen
- **THEN** se genera src/graphql/generated/types.ts
- **AND** el archivo contiene tipos del esquema,
  argumentos y resolvers
- **AND** no se requiere iniciar el servidor ni PostgreSQL

### Requirement: Tipado estricto

Los tipos generados SHALL ser compatibles con
TypeScript estricto y el Contexto existente.

#### Scenario: CA-2 Contratos válidos

- **GIVEN** los tipos generados
- **WHEN** se compila un fixture que utiliza argumentos,
  resultados y Contexto de manera válida
- **THEN** TypeScript finaliza sin errores

#### Scenario: CA-3 Contratos incompatibles

- **GIVEN** los tipos generados
- **WHEN** se compilan fixtures con argumentos,
  resultados o enums incompatibles con el SDL
- **THEN** TypeScript rechaza los usos incorrectos
- **AND** los errores corresponden a las expresiones
  inválidas previstas, no a imports ausentes

### Requirement: Sincronización de tipos

El proyecto SHALL permitir detectar archivos generados
desactualizados sin modificarlos.

#### Scenario: CA-4 Generación reproducible

- **GIVEN** el mismo SDL y configuración
- **WHEN** se ejecuta Code Generator dos veces
- **THEN** ambos resultados son equivalentes
- **AND** los tipos permanecen sincronizados

#### Scenario: CA-5 Detección de tipos desactualizados

- **GIVEN** una copia aislada con tipos desactualizados
- **WHEN** se ejecuta npm run codegen:check
- **THEN** el comando finaliza con código distinto de cero
- **AND** no modifica el archivo generado
- **AND** el comando finaliza correctamente cuando
  los tipos están sincronizados

### Requirement: Compatibilidad con Docker

La imagen Docker SHALL disponer de las dependencias,
configuración y archivos necesarios para ejecutar Codegen.

#### Scenario: CA-6 Ejecución dentro de Docker

- **GIVEN** la imagen reconstruida con Docker Compose
- **WHEN** se comprueba la versión efectiva de Node
- **THEN** satisface el requisito ^22.22.2
- **AND** se ejecutan codegen, codegen:check y typecheck
  dentro del contenedor
- **AND** los tres comandos finalizan correctamente
- **AND** se conserva el funcionamiento de las suites
  existentes

### Requirement: Preservación del comportamiento

La infraestructura MUST NOT modificar el comportamiento
de los resolvers ni las funcionalidades existentes.

#### Scenario: CA-7 No regresión

- **GIVEN** la infraestructura Codegen incorporada
- **WHEN** se ejecutan las suites funcionales,
  Vitest, seguridad y el checklist
- **THEN** las validaciones previamente exitosas
  continúan en verde
- **AND** no se eliminan ni debilitan tests existentes
- **AND** los requisitos engines.node declarados por
  las dependencias instaladas son compatibles con Node 22.22.2
- **AND** no se introducen avisos de seguridad adicionales
  respecto de la línea de base aprobada
