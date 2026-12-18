## 1. Preparación

- [x] 1.1 Confirmar aprobación de la especificación original.
- [x] 1.2 Registrar versiones de Node, npm y auditoría inicial.
- [x] 1.3 Completar y actualizar la línea de base de tests
  y typecheck.
- [x] 1.4 Obtener aprobación formal de la corrección
  de dependencias y requisitos de Node.
- [x] 1.5 Instalar las dependencias directas aprobadas,
  actualizar engines.node a ^22.22.2 y aplicar el
  override específico de minimatch.
- [x] 1.6 Verificar los requisitos engines.node de
  las dependencias transitivas del lockfile.
- [x] 1.7 Ejecutar npm audit y npm audit --omit=dev.
  Confirmar la eliminación de los avisos nuevos y
  comprobar que no aparezcan avisos adicionales.
- [x] 1.8 Revisar los scripts de instalación bloqueados
  y no autorizarlos sin justificación.
- [x] 1.9 Verificar las dependencias instaladas y
  registrar la compatibilidad funcional del override
  durante las pruebas de generación.

## 2. TDD (rojo)

- [x] 2.1 Crear tests de generación automática CA-1.
- [x] 2.2 Crear fixtures de tipado positivo y negativo
  para CA-2 y CA-3.
- [x] 2.3 Crear tests de generación reproducible y
  detección de desactualización CA-4 y CA-5.
- [x] 2.4 Usar copias temporales aisladas y eliminarlas
  después de cada prueba.
- [x] 2.5 Verificar los rojos esperados sin modificar
  el SDL ni los resolvers.
- [x] 2.6 Registrar commit test: graphql-codegen (rojo).

## 3. Implementación (verde)

- [x] 3.1 Crear codegen.ts.
- [x] 3.2 Configurar los plugins y Contexto.
- [x] 3.3 Incorporar scripts codegen y codegen:check.
- [x] 3.4 Generar y versionar types.ts.
- [x] 3.5 Verificar CA-1 a CA-5 en verde.
- [x] 3.6 Verificar TypeScript estricto.
- [x] 3.7 Registrar commit feat: graphql-codegen (verde).

## 4. Docker y no regresión

- [x] 4.1 Incorporar la configuración de Codegen
  al Dockerfile.
- [x] 4.2 Verificar CA-6 dentro de Docker con asistencia
  de otro integrante, incluyendo la versión efectiva
  de Node y la ejecución de los comandos de Codegen.
- [x] 4.3 Ejecutar npm run test:vitest, npm test,
  npm run test:todo, npm run test:seguridad,
  npm run check:security y npm run typecheck.
- [x] 4.4 Comparar los resultados con la línea de base.
- [x] 4.5 Verificar npm audit y revisar nuevos avisos.
- [x] 4.6 Documentar resultados de CA-7.

## 5. Entrega

- [x] 5.1 Documentar comandos de generación y verificación.
- [x] 5.2 Documentar ubicación y uso de los tipos.
- [x] 5.3 Registrar el uso de IA y la revisión humana.
- [ ] 5.4 Abrir PR de implementación con evidencia.
- [ ] 5.5 Obtener aprobación e integrar en dev.
- [ ] 5.6 Comunicar al equipo la disponibilidad de los tipos.

## Fuera de alcance

La adaptación de los resolvers existentes corresponde
a los integrantes responsables de cada funcionalidad.

No modificar el SDL, los servicios, las validaciones
Zod ni los permisos como parte de este cambio.

## Registro de preparación — 17/12/2026

- Especificación original aprobada e integrada
  mediante PR #66.
- Node local: 22.23.3.
- npm local: 12.2.0.
- Vitest: 80/80 tests exitosos.
- Tests funcionales Node: 89/90.
- Tests de seguridad: 107/107.
- Checklist de seguridad: 37/37 controles críticos.
- TypeScript estricto: correcto.
- CA-22 de administracion.test.ts presenta una
  incompatibilidad con el comando ping de Windows.
- Un integrante informó que las pruebas funcionan
  dentro de Docker.
- Auditoría inicial: 5 vulnerabilidades.
- Auditoría posterior a la instalación inicial:
  8 vulnerabilidades.
- Auditoría de producción: 5 vulnerabilidades.
- Se detectaron incompatibilidades transitivas con
  Node 22.12.0.
- El equipo autorizó elevar el mínimo de Node y
  evaluar el override de minimatch.
- La instalación inicial se guardó mediante git stash
  antes de corregir la especificación.
- Queda pendiente completar la línea de base,
  actualizarla con los cambios recientes de dev y
  validar la solución propuesta.
- No se inició la fase roja ni se modificaron tests
  existentes.

  ## Registro posterior a la corrección de dependencias

- Corrección de la especificación aprobada mediante PR #69.
- Línea de base actualizada sobre el commit fb67b4b.
- npm test: Node 89/90 y Vitest 80/80.
- npm run test:seguridad: 116/116.
- npm run test:todo: Node 209/210 y Vitest 80/80.
- El único fallo corresponde al CA-22 de administración
  relacionado con ping en Windows.
- Checklist de seguridad: 37/37 controles críticos.
- TypeScript estricto: correcto.
- engines.node actualizado a ^22.22.2.
- Dependencias directas de Codegen instaladas con
  versiones exactas y --ignore-scripts.
- Override de minimatch 11.0.15 aplicado correctamente.
- npm audit: 5 vulnerabilidades preexistentes.
- npm audit --omit=dev: 5 vulnerabilidades preexistentes.
- Los nuevos avisos de minimatch dejaron de aparecer.
- No se detectaron requisitos engines.node incompatibles
  con Node 22.22.2 en el lockfile.
- Typecheck posterior a la instalación: correcto.
- Compatibilidad funcional del override pendiente
  de las pruebas de generación.
- Validación Docker pendiente.
- No se detectaron cambios de versión ni eliminaciones
  en las dependencias productivas preexistentes al
  comparar las entradas de ambos lockfiles.
- El ejecutable local de GraphQL Code Generator
  responde correctamente con la versión 7.4.6.
- npm install-scripts ls informa tres scripts bloqueados:
  @apollo/protobufjs 1.2.8, esbuild 0.28.2 y esbuild 0.25.12.
- No se autorizó la ejecución de estos scripts.

### Validación de la fase roja

- CA-1 a CA-5: cinco fallos esperados por ausencia del script `codegen`.
- Se revisaron manualmente los fixtures positivos y negativos, la inferencia de Contexto, el aislamiento temporal y las comprobaciones de generación y sincronización.
- Typecheck estricto y OpenSpec válidos.
- La compilación efectiva de los contratos y la comprobación de drift quedan pendientes de la fase verde.
- No se modificaron los resolvers ni el esquema GraphQL.
- Validación en Docker pendiente.

### Primera generación de tipos

- npm run codegen ejecutado correctamente.
- npm run codegen:check ejecutado correctamente.
- Typecheck estricto correcto.
- Se detectaron tres usos de any generados automáticamente
  por typescript-resolvers en los helpers de suscripciones,
  en las líneas 379, 380 y 388 de types.ts.
- No se modificó manualmente el archivo generado.
- Aceptación de estos helpers pendiente de aprobación del equipo.

### Validación de la fase verde

- CA-1 a CA-5: 5/5 tests exitosos en 42,41 segundos.
- npm run codegen y npm run codegen:check correctos.
- Typecheck estricto correcto con TypeScript 5.9.3.
- Compatibilidad funcional del override de minimatch
  comprobada mediante las pruebas de generación.
- Un integrante del equipo aprobó conservar los tres
  usos de any generados automáticamente en los helpers
  de suscripciones.
- La excepción se limita al archivo autogenerado types.ts.
  Se mantiene la prohibición de utilizar any en código manual.
- No se modificaron el SDL ni los resolvers existentes.
- Validación integral y Docker pendientes.

- Se configuró .gitattributes para conservar finales LF
  en types.ts y permitir exclusivamente la línea vacía
  final producida por Codegen, sin editar el archivo generado.

- Se incorporó codegen.ts al Dockerfile.
- Se mantienen la imagen node:22-alpine y la instalación
  de dependencias mediante npm ci.
- La reconstrucción y validación efectiva del contenedor
  quedan pendientes de la colaboración de otro integrante.

  ### Validación local posterior a la integración de Dockerfile

- Vitest: 85/85 tests exitosos en 12 archivos.
- Typecheck y codegen:check correctos.
- Checklist de seguridad: 37/37 controles críticos cubiertos.
- npm audit: 5 vulnerabilidades preexistentes (1 moderada y 4 altas).
- npm audit --omit=dev: las mismas 5 vulnerabilidades.
- No se detectaron nuevos avisos de seguridad.
- OpenSpec y git diff --check correctos.
- Validación efectiva en Docker pendiente.

### Validación integral en Docker

Resultados informados por otro integrante del equipo
sobre la rama feat/graphql-codegen-impl dentro de Docker:

- Node: v22.24.0, compatible con engines.node ^22.22.2.
- npm test: 175/175 (90 Node + 85 Vitest).
- npm run test:todo: 295/295 (210 Node + 85 Vitest).
- npm run test:seguridad: 116/116.
- npm run check:security: 37/37 controles críticos;
  3 controles recomendados pendientes.
- npm run codegen: correcto.
- npm run codegen:check: correcto antes y después
  de la regeneración.
- npm run typecheck: correcto.
- Cero tests fallidos o cancelados.
- Git sin modificaciones después de la generación.

### Comparación con la línea de base

- Vitest: de 80 a 85 tests exitosos.
- Se incorporaron cinco tests de infraestructura de Codegen.
- Las suites Node pasan completamente dentro de Docker.
- No se reproduce la incompatibilidad de ping observada
  previamente en Windows.
- La batería de seguridad mantiene 116/116 tests exitosos.
- No se introdujeron nuevas vulnerabilidades.
- CA-1 a CA-7 verificados satisfactoriamente.

### Uso de IA y revisión humana

- Codex asistió en la creación inicial de las pruebas TDD.
- ChatGPT asistió en la revisión de los fixtures,
  la configuración de Codegen y la preparación de
  los comandos de validación.
- La integrante E realizó correcciones y verificaciones
  manuales durante las fases roja y verde.
- Otro integrante aprobó la excepción de los tres any
  autogenerados y verificó la integración dentro de Docker.
- El detalle de las interacciones se incorporará a la
  bitácora general USO-DE-IA.md durante su consolidación.