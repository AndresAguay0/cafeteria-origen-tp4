## 1. Aprobación y preparación

- [ ] 1.1 Aprobar la propuesta/spec y resolver los pendientes señalados en `design.md` antes de fijar valores operativos.
- [ ] 1.2 Inspeccionar el esquema PostgreSQL, foreign keys, secuencias, manejo de sesiones y bootstrap; documentar la lista cerrada de objetos de reset.
- [ ] 1.3 Registrar la línea de base de tests, seguridad,
  typecheck y codegen:check utilizando una base autorizada
  para las suites que necesiten PostgreSQL.
  No ejecutar reset ni seed de la nueva infraestructura.
- [ ] 1.4 Preparar base/rol dedicados mediante procedimiento administrativo separado; comprobar grants y ausencia de privilegios sobre bases habituales.

## 2. Contratos de aislamiento (TDD)

- [ ] 2.1 Tests rojos CA-1/CA-2: ausencia del SDL fuera de `NODE_ENV=test`; fallo cerrado por variable ausente, default de desarrollo o configuración inválida; sin inicialización/escritura.
- [ ] 2.2 Tests rojos CA-3/CA-4: token inválido no consulta DB; identidad, atributos/membresías/grants incorrectos bloquean escritura usando la misma conexión.
- [ ] 2.3 Test rojo CA-5: verificar permisos mínimos del rol dedicado y separación de escritura respecto de la base habitual.
- [ ] 2.4 Registrar evidencia roja y commit `test: base-testing aislamiento (rojo)`.
- [ ] 2.5 Implementar configuración fail-closed, composición SDL de testing y controles; producción conserva SDL y resolvers actuales.
- [ ] 2.6 Verificar tests de CA-1 a CA-5 y registrar evidencia verde; commit `feat: base-testing aislamiento (verde)`.

## 3. Reset/seed transaccionales (TDD)

- [ ] 3.1 Tests rojos CA-6/CA-7: tablas autorizadas vacías, secuencias reiniciadas, sesiones invalidadas tras commit y repetición segura.
- [ ] 3.2 Tests rojos CA-8/CA-11: inyección de fallos demuestra rollback total y sesión conservada si reset no confirma; no se filtran SQL/stack/secretos.
- [ ] 3.3 Tests rojos CA-9/CA-10: catálogo y cuentas estables, bcrypt verificable, seed idempotente y estado lógico reproducible.
- [ ] 3.4 Registrar evidencia roja y commit `test: base-testing reset y seed (rojo)`.
- [ ] 3.5 Implementar servicio transaccional con conexión única, comprobaciones dentro de transacción, SQL fijo/parametrizado, liberación garantizada y auth previa.
- [ ] 3.6 Verificar CA-6 a CA-11 con base dedicada; registrar evidencia y commit `feat: base-testing reset y seed (verde)`.

## 4. Integración local/Docker (TDD)

- [ ] 4.1 Tests rojos CA-12/CA-13 cubren variables explícitas, selección del destino autorizado y aislamiento de recursos; la prueba local solo usa la base dedicada.
- [ ] 4.2 Verificación de no regresión CA-14:
  ejecutar Vitest mediante el agregador con variables DB_*
  presentes en el padre y confirmar el aislamiento
  y el guard existente de pg.Pool.
  No provocar fallos artificiales en comportamientos
  previamente implementados.
- [ ] 4.3 Verificar CA-15: los comandos generales
  no ejecutan las nuevas mutaciones de testing y
  la integración destructiva permanece separada.
- [ ] 4.4 Registrar evidencia roja y commit `test: base-testing integración (rojo)`.
- [ ] 4.5 Incorporar comando explícito `test:db`, preparación/documentación PostgreSQL local y compose testing con nombres/red/volumen/base/rol propios y sin puerto db publicado.
- [ ] 4.6 Verificar CA-12 a CA-15; ejecutar los tests de integración únicamente contra la base dedicada y el entorno Docker separado.
- [ ] 4.7 Registrar evidencia y commit `feat: base-testing integración (verde)`.

## 5. No regresión y documentación

- [ ] 5.1 Ejecutar `npm test`, `npm run test:vitest`, `npm run test:todo`, `npm run test:seguridad` y `npm run check:security`.
- [ ] 5.2 Ejecutar `npm run typecheck` y `npm run codegen:check`; confirmar que producción no incorpora SDL/tipos de mutaciones de testing.
- [ ] 5.3 Documentar variables, generación de secretos, preparación administrativa, comandos local/Docker, reset/seed, exclusión de producción y serialización de E2E.
- [ ] 5.4 Registrar resultados, riesgos y uso de IA; ningún log/evidencia debe contener secretos.
- [ ] 5.5 Ejecutar npm audit y npm audit --omit=dev,
  comparar con la línea de base y registrar nuevos avisos.

## 6. Entrega

- [ ] 6.1 Ejecutar `openspec validate base-testing --strict`.
- [ ] 6.2 Abrir PR de implementación con evidencias de cada CA y revisión de seguridad.
- [ ] 6.3 Obtener aprobación e integrar según el flujo del equipo.
- [ ] 6.4 Archivar el cambio mediante el proceso de documentación aprobado.
