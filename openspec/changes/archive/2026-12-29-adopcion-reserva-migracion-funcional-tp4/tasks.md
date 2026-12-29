## 1. Revisión y aprobación

- [x] 1.1 Revisar y aprobar proposal, design, spec y tasks antes de implementar la adopción.
- [x] 1.2 Acordar la interfaz de usuarios exclusivos, sesiones y conexiones reservadas.
  - El diseño del PR #197 y la composición integrada en el PR #262 registran el uso del contrato compartido de usuarios, sesiones y conexiones por propósito.
- [x] 1.3 Acordar la selección Node, delegación, modo efectivo y compatibilidad con el runner global.
- [x] 1.4 Coordinar con C los contratos de sesión, CSRF, hooks y ventanas exclusivas.
  - Fabricio confirmó en la constancia registrada en `1e6a447` los contratos de sesión y CSRF, la compatibilidad de los hooks con las garantías de aislamiento, propiedad y limpieza, y las condiciones de las ventanas exclusivas y selecciones reservadas. [Mensaje completo de Fabricio](../2026-12-29-migracion-tests-funcionales-tp4/tasks.md#constancia-de-coordinación-con-c).
- [x] 1.5 Integrar la especificación aprobada en dev.

## 2. Acreditación y preparación

- [x] 2.1 Registrar RED auténtico de las nuevas regresiones de acreditación y selección.
- [x] 2.2 Implementar el participante reservado y las guardas previas a efectos (CA-AM-1).
- [x] 2.3 Verificar mediante RED y GREEN la preparación acreditada del catálogo y mesas (CA-AM-2).

## 3. Usuarios, sesiones y HTTP

- [x] 3.1 Registrar RED de las incompatibilidades de usuarios exclusivos y sesiones.
- [x] 3.2 Implementar la adaptación revisada sin debilitar las guardas (CA-AM-3).
- [x] 3.3 Acreditar propiedad y retirada de sesiones incluso ante fallos (CA-AM-4).
- [x] 3.4 Integrar el servidor privado y transporte GraphQL reservado (CA-AM-5).
- [x] 3.5 Verificar las regresiones aisladas correspondientes.

## 4. Pedidos y limpieza

- [x] 4.1 Reutilizar los mecanismos existentes de propiedad y limpieza transaccional (CA-AM-6).
- [x] 4.2 Verificar mediante RED y GREEN los caminos nuevos de fallo e incertidumbre (CA-AM-7).
- [x] 4.3 Conectar los siete casos preparados sin modificar sus aserciones funcionales.
- [x] 4.4 Verificar las regresiones aisladas y la preservación de las anteriores (CA-AM-8).

## 5. Integración y validación

- [x] 5.1 Revisar la implementación y comprobar typecheck y diff.
- [x] 5.2 Integrar la selección y delegación previamente aprobadas (CA-AM-9).
- [x] 5.3 Acreditar el perfil operativo, custodia, destino privado y selección exacta.
- [x] 5.4 Ejecutar únicamente CA-1 a CA-7 y registrar sus primeros resultados auténticos.
- [x] 5.5 Verificar limpieza, restauración lógica y cierre supervisado (CA-AM-10).
- [x] 5.6 Documentar evidencias, limitaciones y resultados en USO-DE-IA.md y documentación pertinente.
- [x] 5.7 Completar la revisión e integración del cambio.
  - El PR #262 integró la adopción. Los PR #270 y #271 integraron la corrección operativa y su constancia, mantenida en la revisión ejecutada `0249f29`.

[Acreditación operativa del 27/12/2026](../../../../docs/base-testing.md#acreditación-operativa-de-la-migración-funcional-tp4-del-27122026) (5.3 a 5.5).

No marcar tareas sin evidencia correspondiente.
No fabricar RED ni inferir resultados reales de verificaciones aisladas.
Las baterías generales y el cierre de la migración funcional original
permanecen sujetos a sus propias condiciones de autorización.
