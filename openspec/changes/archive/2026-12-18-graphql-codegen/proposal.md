## Why

El proyecto dispone de un esquema GraphQL y un servidor Apollo,
pero todavía no cuenta con GraphQL Code Generator.

Varias funcionalidades dependen de tipos generados desde el SDL.
Es necesario proporcionar esta infraestructura para evitar la
duplicación manual de contratos y permitir el tipado estricto
de los resolvers.

## What Changes

- Incorporar GraphQL Code Generator como dependencia de desarrollo.
- Elevar el mínimo efectivo de Node a ^22.22.2,
  manteniendo Node 22 como versión principal del proyecto.
- Evaluar un override específico de minimatch para corregir
  los avisos de seguridad introducidos por Codegen.
- Verificar la compatibilidad de las dependencias transitivas
  y preservar la línea de base de seguridad.
- Configurar la generación de tipos desde src/graphql/schema.graphql.
- Generar tipos del esquema, argumentos y resolvers.
- Integrar el tipo Contexto existente.
- Incorporar los comandos codegen y codegen:check.
- Versionar los tipos generados.
- Verificar la compatibilidad con TypeScript estricto y Docker.
- Documentar las convenciones de uso y regeneración.

## Capabilities

### New Capabilities

- graphql-codegen: generación y verificación de tipos
  TypeScript a partir del esquema GraphQL.

### Modified Capabilities

Ninguna.

## Impact

Archivos afectados:

- decisiones.md
- package.json
- package-lock.json
- codegen.ts
- src/graphql/generated/types.ts
- Dockerfile
- Configuración TypeScript, si resulta necesario.
- Tests de infraestructura.
- Documentación de uso.

No se modifica el SDL, el servidor Apollo, la lógica de
negocio, las validaciones Zod ni los controles de seguridad.

La adaptación de los resolvers existentes corresponde a los
integrantes responsables de cada funcionalidad y queda fuera
del alcance de este cambio.