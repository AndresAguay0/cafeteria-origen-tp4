## 1. Preparación

- [ ] 1.1 Confirmar aprobación de la especificación.
- [ ] 1.2 Registrar versiones de Node, npm y auditoría inicial.
- [ ] 1.3 Registrar línea de base de tests y typecheck.
- [ ] 1.4 Instalar las dependencias de Codegen aprobadas
  y verificar compatibilidad de dependencias transitivas.

## 2. TDD (rojo)

- [ ] 2.1 Crear tests de generación automática CA-1.
- [ ] 2.2 Crear fixtures de tipado positivo y negativo
  para CA-2 y CA-3.
- [ ] 2.3 Crear tests de generación reproducible y
  detección de desactualización CA-4 y CA-5.
- [ ] 2.4 Usar copias temporales aisladas y eliminarlas
  después de cada prueba.
- [ ] 2.5 Verificar los rojos esperados sin modificar
  el SDL ni los resolvers.
- [ ] 2.6 Registrar commit test: graphql-codegen (rojo).

## 3. Implementación (verde)

- [ ] 3.1 Crear codegen.ts.
- [ ] 3.2 Configurar los plugins y Contexto.
- [ ] 3.3 Incorporar scripts codegen y codegen:check.
- [ ] 3.4 Generar y versionar types.ts.
- [ ] 3.5 Verificar CA-1 a CA-5 en verde.
- [ ] 3.6 Verificar TypeScript estricto.
- [ ] 3.7 Registrar commit feat: graphql-codegen (verde).

## 4. Docker y no regresión

- [ ] 4.1 Incorporar la configuración de Codegen
  al Dockerfile.
- [ ] 4.2 Verificar CA-6 dentro de Docker con asistencia
  de otro integrante.
- [ ] 4.3 Ejecutar npm run test:vitest, npm test,
  npm run test:todo, npm run test:seguridad,
  npm run check:security y npm run typecheck.
- [ ] 4.4 Comparar los resultados con la línea de base.
- [ ] 4.5 Verificar npm audit y revisar nuevos avisos.
- [ ] 4.6 Documentar resultados de CA-7.

## 5. Entrega

- [ ] 5.1 Documentar comandos de generación y verificación.
- [ ] 5.2 Documentar ubicación y uso de los tipos.
- [ ] 5.3 Registrar el uso de IA y la revisión humana.
- [ ] 5.4 Abrir PR de implementación con evidencia.
- [ ] 5.5 Obtener aprobación e integrar en dev.
- [ ] 5.6 Comunicar al equipo la disponibilidad de los tipos.

## Fuera de alcance

La adaptación de los resolvers existentes corresponde
a los integrantes responsables de cada funcionalidad.

No modificar el SDL, los servicios, las validaciones
Zod ni los permisos como parte de este cambio.