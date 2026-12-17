## Context

El proyecto utiliza Apollo Server 4, GraphQL 16,
Node 22 y TypeScript estricto.

El SDL existente es la fuente de verdad del contrato GraphQL.
Los resolvers actuales utilizan tipos de dominio y validaciones
de entrada mediante Zod.

La infraestructura Vitest ya se encuentra integrada en dev.

## Goals / Non-Goals

### Goals

- Generar tipos automáticamente desde el SDL existente.
- Proporcionar tipos de argumentos, resultados y resolvers.
- Utilizar el Contexto GraphQL existente.
- Detectar archivos generados desactualizados.
- Mantener la compatibilidad con Docker y TypeScript estricto.
- Permitir que los integrantes adopten los tipos generados
  de manera independiente.

### Non-Goals

- Modificar schema.graphql.
- Adaptar los resolvers de otros integrantes.
- Modificar los servicios o los tipos de persistencia.
- Reemplazar Zod por tipos TypeScript.
- Cambiar autenticación, autorización o lógica de negocio.
- Modificar el lifecycle de Apollo.
- Generar tipos para el frontend en esta etapa.

## Decisions

### 1. Dependencias

Versiones candidatas:

- @graphql-codegen/cli: 7.4.6
- @graphql-codegen/typescript: 6.1.2
- @graphql-codegen/typescript-resolvers: 6.1.1

Se instalarán como devDependencies con versiones exactas.

Sus requisitos directos son compatibles con Node 22.12
y GraphQL 16.

Antes de cerrar la implementación se comprobarán las
dependencias transitivas, los requisitos de Node y
la auditoría de seguridad.

No elevar el mínimo de Node sin aprobación del equipo.

### 2. Fuente del esquema

Utilizar exclusivamente src/graphql/schema.graphql.

La generación no requiere iniciar Apollo, consultar el
endpoint /graphql ni conectarse a PostgreSQL.

### 3. Configuración y salida

Crear codegen.ts en la raíz del proyecto.

Utilizar los plugins:

- typescript
- typescript-resolvers

Generar el archivo:

src/graphql/generated/types.ts

Configurar contextType con ../contexto#Contexto,
respecto del archivo generado.

Utilizar imports de tipos y enums como uniones de
literales de texto.

Preservar la nulabilidad y obligatoriedad del SDL.

No utilizar any explícito en el código escrito manualmente
ni configurar mappers amplios para ocultar incompatibilidades.

Si el generador produce helpers internos con any que no
pueden evitarse mediante configuración, registrar el
hallazgo y consultar al equipo antes de aceptar la salida.

### 4. Versionado

El archivo generado estará versionado para permitir
su utilización inmediata por los demás integrantes.

No modificar manualmente los tipos generados.

Comandos:

- npm run codegen: regenerar los tipos.
- npm run codegen:check: comprobar que los tipos
  versionados coincidan con el esquema.

El segundo comando no debe modificar archivos.

### 5. Adopción por los integrantes

La infraestructura se entregará sin cambiar los resolvers
actuales ni su comportamiento.

Cada integrante adaptará los resolvers correspondientes
a sus funcionalidades.

Los tipos de dominio pueden diferir del SDL en nombres,
enums, IDs, nulabilidad y estructuras de datos.

Si se necesitan mappers compartidos, se acordarán con
los responsables antes de incorporarlos.

Los tipos generados no reemplazan las validaciones Zod.

### 6. Compatibilidad con Docker

El Dockerfile debe incorporar codegen.ts a la imagen.

Las dependencias se instalarán mediante npm ci,
respetando package-lock.json.

La imagen debe permitir ejecutar:

- npm run codegen
- npm run codegen:check
- npm run typecheck

No se requiere generación automática durante el arranque
del servidor en esta etapa.

Verificar también el funcionamiento mediante Docker Compose.

### 7. Seguridad

Comparar npm audit antes y después de la instalación.

Línea de base observada:

- 5 vulnerabilidades: 1 moderada y 4 altas.
- Avisos previamente identificados en Apollo Server,
  GraphQL Tools y UUID.

No ejecutar npm audit fix --force.

Si aparecen avisos nuevos, cambios de severidad o
incompatibilidades de dependencias, detenerse y consultar
al equipo antes de integrar el cambio.

## Risks / Trade-offs

- Diferencias entre tipos de dominio y tipos GraphQL:
  coordinar la adaptación con los responsables.
- Dependencias transitivas incompatibles con Node:
  verificar el árbol instalado.
- Tipos generados desactualizados:
  incorporar un comando de comprobación.
- Configuración ausente dentro de Docker:
  copiarla explícitamente y verificar su presencia.
- Limitación de virtualización del equipo local:
  solicitar la validación Docker a otro integrante.

## Migration Plan

1. Aprobar la especificación.
2. Registrar la línea de base.
3. Preparar los tests en rojo.
4. Configurar Code Generator y generar los tipos.
5. Verificar los tests en verde.
6. Verificar TypeScript, seguridad y dependencias.
7. Validar la imagen Docker con otro integrante.
8. Integrar mediante PR aprobado.
9. Comunicar al equipo la disponibilidad de los tipos.