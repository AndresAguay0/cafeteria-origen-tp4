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

Versiones directas aprobadas:

- @graphql-codegen/cli: 7.4.6
- @graphql-codegen/typescript: 6.1.2
- @graphql-codegen/typescript-resolvers: 6.1.1

Se instalarán como devDependencies con versiones exactas.

Durante la instalación inicial se detectó que, aunque
sus requisitos directos eran compatibles con Node 22.12,
algunas dependencias transitivas requieren versiones
superiores.

Entre ellas:

- Paquetes de @whatwg-node: Node >=22.15.0.
- Paquetes de @inquirer: Node >=22.13.0 dentro de Node 22.
- listr2: Node >=22.13.0.

Además, npm 12.2.0 requiere Node >=22.22.2 dentro
de la rama Node 22.

Con autorización del equipo se establece el nuevo
mínimo del proyecto:

engines.node: ^22.22.2

Se mantiene Node 22 como versión principal.

Entornos comprobados previamente:

- Host: Node 22.23.3.
- Imagen Docker node:22-alpine: Node 22.24.0.

La versión efectiva deberá comprobarse nuevamente
dentro del contenedor reconstruido.

Se verificarán los requisitos engines.node de todas
las dependencias registradas en package-lock.json
contra Node 22.22.2.

No se aceptarán incompatibilidades transitivas
sin una nueva revisión del equipo.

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

Se mantiene la imagen node:22-alpine.

Antes de aceptar la implementación se comprobará
que la versión efectiva de Node dentro del contenedor
satisfaga engines.node: ^22.22.2.

Si no cumple el mínimo aprobado, se detendrá la
integración y se consultará al equipo.

La imagen debe permitir ejecutar:

- npm run codegen
- npm run codegen:check
- npm run typecheck

No se requiere generación automática durante el arranque
del servidor en esta etapa.

Verificar también el funcionamiento mediante Docker Compose.

### 7. Seguridad

Comparar npm audit y npm audit --omit=dev antes
y después de instalar las dependencias.

Línea de base observada:

- 5 vulnerabilidades: 1 moderada y 4 altas.
- Avisos previamente identificados en Apollo Server,
  GraphQL Tools y UUID.
- Riesgos preexistentes documentados en la decisión 37.

La instalación inicial de Codegen produjo:

- 8 vulnerabilidades: 4 moderadas y 4 altas.
- 5 vulnerabilidades en npm audit --omit=dev.

Se identificó la siguiente cadena de dependencias:

- @graphql-codegen/cli 7.4.6.
- graphql-config 5.1.8.
- minimatch 10.2.6.

Avisos nuevos:

- GHSA-g3hv-75wg-m249.
- GHSA-c859-jr93-m5j4.

El equipo autorizó evaluar un override específico:

"overrides": {
  "graphql-config@5.1.8": {
    "minimatch": "11.0.15"
  }
}

El override queda limitado a graphql-config 5.1.8.

Dado que graphql-config declara minimatch ^10.0.0,
la sustitución por la versión 11 requiere verificar
explícitamente su compatibilidad funcional.

La aceptación del override está condicionada a:

- Resolución correcta del árbol de dependencias.
- Compatibilidad con Node 22.22.2.
- Ejecución satisfactoria de Codegen.
- Generación reproducible de tipos.
- Eliminación de los nuevos avisos de seguridad.
- Ausencia de nuevos avisos adicionales.
- Preservación del comportamiento existente.

No modificar dependencias productivas fuera
del alcance aprobado.

No ejecutar npm audit fix ni npm audit fix --force.

Los scripts de instalación bloqueados por npm no
se autorizarán automáticamente.

Si el override resulta incompatible, aparecen
nuevos avisos o se requieren cambios adicionales,
detenerse y consultar al equipo antes de integrar.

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
- Override de una dependencia transitiva a una versión
  mayor fuera del rango declarado por graphql-config:
  verificar su funcionamiento antes de aceptar el cambio.
- Elevación del mínimo efectivo de Node:
  documentar el requisito y comprobar los entornos.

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