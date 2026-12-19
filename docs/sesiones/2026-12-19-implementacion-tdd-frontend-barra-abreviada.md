# Implementación TDD de frontend-barra

Fecha: 19/12/2026.
Responsable: Valentina Vitale — Integrante D.
Rama: feat/frontend-barra-impl.

## Herramientas utilizadas

ChatGPT como asistente conversacional, OpenSpec, Git,
Visual Studio Code y Vitest.

La integrante D realizó manualmente la implementación,
ejecución de pruebas y revisión de los cambios.

## Objetivo

Implementar la pantalla independiente de barra mediante
GraphQL, respetando los 30 criterios de aceptación aprobados
y la decisión 50 sobre el orden ascendente de los pedidos.

## Desarrollo

Se implementaron:

- Acceso diferenciado para MOZO, BARISTA y ADMIN.
- Consulta GraphQL mediante dos alias con ASC y límite 50.
- Validación y presentación conjunta de ambas columnas.
- Actualización manual y automática cada diez segundos.
- Transiciones de preparación y finalización.
- Exclusión de operaciones simultáneas.
- Recuperación ante errores y resultados inciertos.
- Protección de información privada ante cambios de sesión.
- Representación segura de datos mediante nodos de texto.

## Ciclo TDD: CA-25

RED: 31 pruebas aprobadas y una fallida.

La advertencia de incertidumbre permanecía después de
recuperar el pedido mediante una consulta válida.

GREEN: se centralizó la advertencia en el conjunto de
pedidos inciertos, evitando mantener mensajes obsoletos.

## Ciclo TDD: CA-26 y CA-29

RED: 45 pruebas aprobadas y dos fallidas.

La finalización de una mutación obsoleta sobrescribía el
mensaje de actualización de la nueva generación.

GREEN: se verificó la generación antes de actualizar el
mensaje y se delegó la recuperación al coordinador actual.

Commit GREEN: baff7ab.

## Intervención humana

La integrante D revisó las propuestas de ChatGPT,
implementó los cambios manualmente y ejecutó las pruebas.

Se mantuvieron los criterios aprobados y se conservaron
los fallos funcionales reales en commits RED separados
de sus correspondientes correcciones GREEN.

## Resultados verificados

- 10/10 pruebas de inicialización y permisos.
- 47/47 pruebas de consulta, transiciones y concurrencia.
- 57/57 pruebas específicas de frontend-barra.
- 357/357 pruebas generales de Vitest.
- 27/27 archivos de pruebas aprobados.
- TypeScript sin errores.
- OpenSpec estricto válido.
- git diff --check sin errores.

## Pendientes

- Integración con los resolvers reales.
- Verificación de consistencia y costo de los alias.
- Coordinación del recorrido E2E con el integrante E.
- Ejecución integral de pruebas con PostgreSQL aislado.
- Revisión de cobertura detallada y cierre de tareas OpenSpec.
- Incorporación de la referencia en USO-DE-IA.md.

Las pruebas DOM aprobadas no sustituyen las pruebas
de integración con el backend real.