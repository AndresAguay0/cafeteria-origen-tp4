# Tareas después de la aprobación

## 1. Cierre de Apollo desde Express

- [ ] 1.1 Registrar primero el commit `spec: teardown de Apollo para Supertest` tras la aprobación.
- [ ] 1.2 Rojo. Agregar regresiones de CA-33, CA-34 y CA-35 con Supertest y Apollo real, sin PostgreSQL. Verificar por separado que fallan por la ausencia del cierre público. Mantener intactos los tests existentes. Registrar `test: teardown de Apollo para Supertest (rojo)`.
- [ ] 1.3 Verde. Implementar el cierre por instancia y la coordinación de arranque de [este diseño](design.md) para que pasen CA-33, CA-34 y CA-35. Ejecutar las pruebas dirigidas, `npm run typecheck` y `npm test`, y verificar los contratos GraphQL con las comprobaciones de seguridad existentes en el entorno autorizado. Registrar `feat: teardown de Apollo para Supertest (verde)`.

## Seguimiento

- Después de integrar este cambio, retomar CA-12 en `infra-testing` y completar allí el helper reutilizable de Supertest y su acreditación.
