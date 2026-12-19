# Diseño de la cobertura de introspección

## Context

`src/config.ts` toma el entorno al evaluar el módulo. Compose define desarrollo y el archivo de seguridad ya importa la aplicación. Cambiar el entorno después de esa carga dejaría la configuración anterior. Apollo aplica la decisión 38 al construirse y `formatError` transforma el error de validación según las decisiones 30 y 31.

## Goals / Non-Goals

Cubrir los cuatro escenarios con la aplicación real y mantener la exención de la decisión 49. Conservar los controles de operaciones mixtas de `limites-consulta` y el script independiente. Quedan fuera los cambios de producción, SDL, permisos, dependencias y configuración de Docker.

## Decisions

- En `tests/seguridad-graphql.test.ts`, usar un proceso Node independiente por criterio mediante `child_process.fork` y un auxiliar de tests con `execArgv` limitado a `--import tsx`. Pasar una copia del entorno con el `NODE_ENV` del caso al crear el hijo, antes de importar configuración o aplicación. No cambiar el entorno del padre, mutar `config` ni manipular la caché.
- Usar la exportación predeterminada de `src/app.ts` sin sustituir esquema ni resolvers. Supertest enviará una petición local sin cookies con puerto efímero. Evitar `src/server.ts`, inicialización explícita de base, consultas de negocio, servicios externos y archivos de log compartidos.
- Recibir por IPC una sola respuesta con estado, tipo y cuerpo JSON. Aceptar HTTP 400 como respuesta a evaluar. Comprobar en el padre el tipo de medio sin parámetros y la estructura completa de cada error, sin fijar su cantidad porque Apollo puede informar varios campos. En desarrollo comprobar raíz y tipos. CA-28 sirve de control positivo.
- Limitar la petición a 5 segundos y el hijo a 20 segundos incluido el arranque. En el hijo finalizar la petición, esperar el envío y desconectar IPC en la limpieza. En el padre esperar el cierre y salida cero, retirar escuchas y cancelar temporizadores en todos los caminos. Ante bloqueo terminar el hijo, forzar su cierre tras 2 segundos si sigue vivo y esperar el evento de cierre.
- Informar por separado errores de arranque, transporte, tiempo agotado, salida anómala o mensaje ausente o inválido. Ninguno acredita un rechazo. Una respuesta HTTP inesperada se registra con su estado y se investiga antes de atribuirla al contrato.

## Risks / Trade-offs

Cuatro arranques agregan tiempo a la batería secuencial, pero evitan compartir estado entre criterios. El límite global permite detectar procesos que no cierran.

La cobertura de regresión verifica una protección preexistente. Solicitar en el PR de especificación la aprobación grupal para registrar el verde inicial y proponer un commit de tests sin un commit vacío de producción. Nunca fabricar un rojo alterando la protección, las expectativas o la infraestructura. Si falla el contrato aprobado, detenerse antes de modificar producción, analizar la causa y aplicar rojo-verde cuando se autorice la corrección.
