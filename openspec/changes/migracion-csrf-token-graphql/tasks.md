## 1. Aprobaciones

- [x] 1.1 Validar estrictamente el cambio y revisar referencias y diferencias.
- [x] 1.2 Hacer el commit `spec: migración del token CSRF a GraphQL` con los cinco artefactos OpenSpec y la sustitución propuesta de la decisión 17 en decisiones.md. Abrir el PR exclusivamente documental hacia `dev` para revisión de B.
- [ ] 1.3 Solicitar en el PR la revisión de B sobre la especificación, incluidos CA-24 a CA-32 y el contexto obligatorio, y la sustitución de la decisión 17. Verificar su aprobación y la integración del PR en `dev` antes de implementar tests o código. Coordinar con E las condiciones antes de ejecutar pruebas y con D el alcance de CA-30 antes de intervenir en el panel.

## 2. Campo GraphQL

- [x] 2.1 Antes de preparar o ejecutar CA-24 a CA-29, incluido el rojo, confirmar que E completó, integró y acreditó la infraestructura de testing conforme a la decisión 56. Revisar las garantías antes de cada ejecución.
- [x] 2.2 Escribir un test HTTP por criterio CA-24 anónimo, CA-25 token e identidad, CA-26 cookies, CA-27 A/B/A, CA-28 invalidación y vencimiento, CA-29 estabilidad. Usar SDL y resolvers reales. Incluir la suite en la selección acordada de seguridad.
- [x] 2.3 Registrar evidencia selectiva de los seis fallos por campo desconocido con aislamiento válido. Descartar fallos de infraestructura. Hacer commit exclusivo `test: consulta del token CSRF (rojo)` antes de implementar.
- [x] 2.4 Para CA-24 a CA-29 agregar solo el campo nullable al SDL y ejecutar npm run codegen. Revisar tipos generados.
- [x] 2.5 Para CA-24 a CA-29 declarar `csrfToken: string | null` obligatorio, proyectar usuario y token desde una única lectura y devolver ctx.csrfToken en Query. Completar el literal de tests/autorizacion.test.ts:64 con null y el de tests/vitest/helpers/doubles.ts:39-46 con el token de la sesión configurada o null. Preservar las aserciones y el orden de los callbacks. Permitir el GET solo durante la transición.
- [ ] 2.6 Verificar el verde selectivo de CA-24 a CA-29 y el tipado estricto. Comprobar fixtures, yo y Apollo en entorno autorizado sin cambiar aserciones. Hacer commit separado `feat: consulta del token CSRF (verde)`. La evidencia selectiva no sustituye la verificación integral.

## 3. Consumidores y retiro

- [ ] 3.1 Elaborar, aprobar e integrar por separado la ampliación TP4 del diseño, incluidos sesion-cookies CA-1 y CA-2. Seguir su TDD y verificar consumidores indirectos antes del retiro.
- [ ] 3.2 Con D y las aprobaciones de frontend-admin y cliente-graphql, probar CA-30 con transporte observado y CA-31 con sesiones y archivos aislados. Registrar el rojo del panel y la situación real de la regresión del servidor en commit de tests.
- [ ] 3.3 Para CA-30 integrar con D la validación de respuesta y token no vacío, las cancelaciones y el POST con cookies del mismo origen y X-CSRF-Token sin leer sid ni persistir el token. Para CA-31 verificar que el middleware vigente rechaza el cruce aunque el panel ignore el cambio de sesión. Verificar verde y guardar el cambio funcional por separado.
  - El recorrido reservado de CA-31 aprobó en `2e48096`. La constancia cubre la verificación del servidor de 3.2 y 3.3 para CA-31. Ambas tareas siguen abiertas por su alcance de CA-30. [Constancia operativa de CA-31](../../../docs/base-testing.md#acreditación-operativa-de-ca-31-de-la-migración-csrf-del-28122026)
- [ ] 3.4 Comprobar que ningún consumidor requiere el GET. Probar CA-32 con y sin sesión y confirmar el rojo mientras exista. Hacer commit exclusivo de tests.
- [ ] 3.5 Para CA-32 retirar solo el GET, verificar 404 y repetir CA-24 a CA-31. Hacer commit funcional en verde.

## 4. Cierre

- [ ] 4.1 En entorno autorizado y aislado según decisión 56 ejecutar npm test, npm run test:seguridad y npm run check:security hasta confirmar verde y ✔. Verificar integración del panel con D y E.
- [ ] 4.2 Documentar contrato y retiro, reconciliar referencias activas y validar estrictamente. Comprobar el retiro definitivo del GET como condición de cierre.
- [ ] 4.3 Mantener las tareas sin marcar hasta ejecutar npm test en un entorno autorizado y confirmar el verde y la evidencia de cada tarea. Registrar resultados selectivos por separado. Para el marcado definitivo exigir también la verificación integral de 4.1.
- [ ] 4.4 Archivar únicamente después de completar las tareas y todas las verificaciones exigidas.
