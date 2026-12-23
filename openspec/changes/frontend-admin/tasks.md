# Plan de trabajo

## 1. Preparación

- [ ] 1.1 Obtener aprobación por PR y registrar acuerdos con A, B y C del diseño. Registrar con Alesio la coordinación pendiente sobre FIFO, ASC/DESC, límite de 50 y rendimiento. No iniciar pruebas ni implementación de CA-31 a CA-35 sin aprobación de la propuesta correspondiente, ni del transporte REST de CA-37 sin acordar ambas rutas y aprobar la revisión de cliente-graphql. Resolver antes del ciclo afectado las propuestas de cuenta y reseñas, la revisión separada de cliente-graphql y los contratos pendientes. Si cambia el alcance, revisar primero la especificación por PR.
- [ ] 1.2 Confirmar con E Vitest, entorno DOM, módulos, dobles de consultar y sesion, archivos simulados y entorno aislado de integración.
  - Actualización del 22/12/2026: la infraestructura general se aprobó mediante PR #42. E confirma módulos aislados, jsdom selectivo, dobles tipados y restauración del estado. La suite de imágenes usa dobles de `consultar`/`sesion` y simulaciones de `File`/`FileReader`; E todavía debe revisar esos dobles concretos. 1.2 permanece abierta. La validación operativa de reserva exclusiva CA-19/20 tampoco está acreditada e integrada.
  - Revisión documental del 22/12/2026: E confirma la infraestructura general descrita en la actualización anterior. La suite `tests/vitest/frontend-admin-imagenes.dom.vitest.test.ts` aporta contexto aislado y dobles de `consultar`/`sesion`, `File` y `FileReader`. Sigue pendiente la revisión por E de esos dobles concretos y del entorno operativo de integración. Las validaciones históricas se conservan; la reserva exclusiva para nuevas ejecuciones PostgreSQL reales todavía no está habilitada. Véanse las fuentes y los límites en [Preparación y coordinación](../../../docs/cierre-frontend-integrante-d.md#preparación-y-coordinación).

Cada prueba citará su CA-N. Separar commits de rojo real y verde. Conservar regresiones que ya pasen sin provocar fallos artificiales ni adaptar pruebas a la implementación. No repetir las pruebas internas del transporte, la sesión o los resolvers. Aplicar las protecciones transversales desde el primer ciclo pertinente.

## 2. Ciclo TDD 1 — Acceso y navegación

- [x] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4. Probar los escenarios en DOM con dobles y registrar los fallos reales de las funcionalidades nuevas.
- [x] 2.2 Verde — CA-1, CA-2, CA-3, CA-4. Implementar lo mínimo para integrar sesión, acceso y carga bajo demanda y ejecutar las regresiones.

## 3. Ciclo TDD 2 — Resumen y reportes

- [x] 3.1 Rojo — CA-5, CA-6, CA-7, CA-8, CA-9, CA-10. Probar los escenarios en DOM con dobles y registrar los fallos reales de las funcionalidades nuevas.
- [x] 3.2 Verde — CA-5, CA-6, CA-7, CA-8, CA-9, CA-10. Implementar lo mínimo para conectar métricas, fechas y filtros con resultados identificados y ejecutar las regresiones.

## 4. Ciclo TDD 3 — Consulta y edición de productos

- [x] 4.1 Rojo — CA-11, CA-12, CA-13, CA-14, CA-15. Probar los escenarios en DOM con dobles y registrar los fallos reales de las funcionalidades nuevas.
- [x] 4.2 Verde — CA-11, CA-12, CA-13, CA-14, CA-15. Implementar lo mínimo para completar selección, precarga y validación del formulario y ejecutar las regresiones.

## 5. Ciclo TDD 4 — Escritura de productos

- [x] 5.1 Rojo — CA-16, CA-17, CA-18, CA-19, CA-20. Probar los escenarios en DOM con dobles y registrar los fallos reales de las funcionalidades nuevas.
- [x] 5.2 Verde — CA-16, CA-17, CA-18, CA-19, CA-20. Implementar lo mínimo para conectar alta, edición, baja y reconciliación y ejecutar las regresiones.

## 6. Ciclo TDD 5 — Gestión de pedidos

- [x] 6.1 Rojo — CA-21, CA-22, CA-23, CA-24, CA-25. Probar los escenarios en DOM con dobles y registrar los fallos reales de las funcionalidades nuevas.
- [x] 6.2 Verde — CA-21, CA-22, CA-23, CA-24, CA-25. Implementar lo mínimo para aplicar las cuatro transiciones y tratar conflictos con barra y ejecutar las regresiones.

## 7. Ciclo TDD 6 — Usuarios y roles

- [x] 7.1 Rojo — CA-26, CA-27, CA-28, CA-29, CA-30. Probar los escenarios en DOM con dobles y registrar los fallos reales de las funcionalidades nuevas.
- [x] 7.2 Verde — CA-26, CA-27, CA-28, CA-29, CA-30. Implementar lo mínimo para limitar la gestión a listado y roles ajenos y ejecutar las regresiones.

## 8. Ciclo TDD 7 — Cuenta y moderación propuestas

- [x] 8.1 Rojo — CA-31, CA-32, CA-33, CA-34, CA-35. Probar los escenarios en DOM con dobles y registrar los fallos reales de las funcionalidades nuevas.
- [x] 8.2 Verde — CA-31, CA-32, CA-33, CA-34, CA-35. Implementar lo mínimo para integrar únicamente las propuestas aprobadas de cuenta y moderación y ejecutar las regresiones.

## 9. Ciclo TDD 8 — Herramientas

- [x] 9.1 Rojo — CA-36, CA-37, CA-38, CA-39, CA-40. Probar los escenarios en DOM con dobles y registrar los fallos reales de las funcionalidades nuevas.
- [x] 9.2 Verde — CA-36, CA-37, CA-38, CA-39, CA-40. Implementar lo mínimo para integrar subida protegida y conectividad, retirando el diagnóstico interno y ejecutar las regresiones.

## 10. Ciclo TDD 9 — Concurrencia y privacidad

- [x] 10.1 Rojo — CA-41, CA-42, CA-43, CA-44, CA-45. Probar los escenarios en DOM con dobles y registrar los fallos reales de las funcionalidades nuevas.
- [x] 10.2 Verde — CA-41, CA-42, CA-43, CA-44, CA-45. Implementar lo mínimo para completar exclusión, descarte de respuestas antiguas, privacidad y avisos de cobertura y ejecutar las regresiones.

## 11. Verificación

- [ ] 11.1 Con E verificar integración y recorridos Playwright con roles y datos aislados. Ejecutar npm test, los comandos funcionales y de seguridad de AGENTS.md y la validación estricta. Registrar resultados, bloqueos y uso de IA según las reglas del equipo.


### Evidencia de ciclos TDD

| Criterios | RED | GREEN |
|---|---|---|
| CA-1 a CA-4 | c0ef025 | 30b524e |
| CA-5 a CA-10 | 3187162 | 866e770 |
| CA-11 a CA-15 | 8e38d58 | 04509b3 |
| CA-16 a CA-20 | e11f607 | 11fe53c |
| CA-21 a CA-25 | d4d6a17 | 6abfbcc |
| CA-26 a CA-30 | d214bf4 | 70ba6b5 |
| CA-31 a CA-33 | 6dddcb1 | 25d4f07 |
| CA-34 a CA-35 | fa4ed5c | 89640c5 |
| CA-36 | b65bcc7 | 85261a3 |
| CA-37 | 0a075be | 934b52a |
| CA-38 | b3dd6ab | 63e3f96 |
| CA-39 a CA-40 | 55d4f96 | 335b01e |
| CA-41 a CA-43 | adac665 | cf465a6 |
| CA-44 a CA-45 | eb6bf4c | 5c909c6 |

Regresiones adicionales:

- 23f5b95: concurrencia de subida de imágenes.
- eec4727: integración del panel con el transporte de imágenes.
- 2dce2e2: actualización documental del contrato de imágenes.

### Evidencia de validación parcial

- Vitest: 761/761 pruebas aprobadas en 46 archivos.
- Typecheck: aprobado.
- GraphQL Codegen: aprobado.
- OpenSpec estricto: válido.
- Git diff --check: sin errores.
- Subida de imágenes: 35/35 pruebas aprobadas.
- Pendientes: CA-31 a CA-35 y verificación integral
  contra el servidor real, seguridad y Playwright.
