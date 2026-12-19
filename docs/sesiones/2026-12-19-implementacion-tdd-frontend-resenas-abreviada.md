# Sesión abreviada — Implementación TDD de frontend-resenas

- Fecha: 2026-12-19.
- Integrante: D.
- Herramientas: ChatGPT, OpenSpec, Git y Vitest.
- Rama: `feat/frontend-resenas-impl`.
- Modalidad: asistencia conversacional y ejecución humana.
- Tipo de evidencia: resumen editorial de la sesión, no transcripción literal.

## Objetivo

Migrar las reseñas públicas y su publicación autenticada desde REST hacia GraphQL, aplicando los criterios CA-1 a CA-24 de la especificación aprobada.

## Desarrollo

| Etapa | Resultado |
|---|---|
| Consulta pública | Operación GraphQL mínima, validación completa y recuperación manual. |
| Formulario | Autoría de sesión, protección contra serialización y validación Unicode. |
| Publicación | Mutación autenticada y exclusión de envíos simultáneos. |
| Errores | Diferenciación entre rechazo confirmado y creación incierta. |
| Privacidad | Protección de borradores y advertencias según identidad. |
| Concurrencia | Descarte de respuestas obsoletas de consultas y publicaciones. |
| Dependencias | Bloqueo seguro de publicación sin interrumpir la lectura pública. |

## Hallazgo y corrección SDD

La primera corrección del CA-20 impidió recuperar ediciones realizadas durante una sesión no confirmada. Las pruebas nuevas pasaron, pero fallaron 13 regresiones de frontend-sesion.

Se descartó esa implementación. Se presentó una aclaración SDD en `spec/frontend-resenas-borrador`, aprobada mediante PR #109.

La solución definitiva mantuvo las ediciones pendientes separadas del borrador protegido y las aplicó únicamente al confirmar la misma cuenta. Se conservaron las regresiones de sesión.

## Evidencia Git

| Commit | Descripción |
|---|---|
| `486018d` | RED de validación. |
| `68dd0f9` | RED de publicación. |
| `0dd68d6` | Adaptación al relevo aprobado de sesión. |
| `9517948` | GREEN de publicación. |
| `b1bad1b` | Pruebas de errores y borradores. |
| `f188e51` | RED de concurrencia pública. |
| `1e62e92` | GREEN de consultas obsoletas. |
| `6db24b0` | Regresiones de publicaciones obsoletas. |
| `706bc23` | Regresiones de seguridad y continuidad. |
| `97c5b5f` | Aclaración SDD del borrador. |
| `da287bf` | Alineación de CA-20 con la especificación aprobada. |
| `6814d7c` | GREEN de privacidad del borrador. |
| `5560faa` | RED de dependencias faltantes. |
| `21477d2` | GREEN de dependencias faltantes. |

## Verificaciones

- Vitest: 391/391 aprobadas antes del último ciclo.
- TypeScript: verificaciones locales durante la implementación.
- OpenSpec: validaciones estrictas de las especificaciones.
- No se ejecutó el agente Codex durante esta implementación.

## Pendientes de integración

No se declara completada la integración con PostgreSQL ni la batería integral de seguridad.

La decisión 56 exige una base exclusiva de pruebas y un usuario sin privilegios sobre desarrollo y producción. El aislamiento debe verificarse antes de ejecutar las pruebas correspondientes.

También queda pendiente verificar la convivencia con el seguimiento GraphQL de pedidos cuando se integre su implementación.