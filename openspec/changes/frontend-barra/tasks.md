# Tareas de la cola de barra

Cada CA-N debe tener al menos una prueba cuyo nombre lo cite. Mantener las regresiones correctas y registrar el rojo funcional real antes del verde en commits separados por ciclo. No provocar fallos artificiales ni contar problemas de infraestructura como rojo. No modificar pruebas para que pasen. Si están mal, corregir primero la especificación en un commit propio. Ejecutar npm test antes de marcar tareas.

## 1. Preparación

- [x] 1.1 Verificar aprobaciones por PR y acuerdos con Alesio, Andy y C sobre contrato de sesión, permisos, consistencia y costo de alias, cobertura, orden, pedidos sin ítems y política de recuperación por tasa. Confirmar con el equipo dónde resolver cancelación y entrega.
  - **Pendiente al 23/12/2026.** Falta acreditar el acuerdo específico con C sobre la recuperación ante `TOO_MANY_REQUESTS` definida en CA-24.
  - Confirmar la disponibilidad de orden: OrdenPedido en Query.pedidos según la decisión 50 y el cambio cola-barra.
  - Actualización documental del 22/12/2026: A confirmó la decisión 50 y el contrato de PR #124/#150: FIFO por ID ASC en ambos alias de barra; DESC predeterminado en `Query.pedidos` y fijo para `Mesa.pedidos`; 50 por estado; dos alias independientes sin garantía de instantánea común; cuatro consultas SQL, profundidad 4 y costo 802; ítems vacíos admitidos; transiciones generales PENDIENTE→CANCELADO y LISTO→ENTREGADO, mientras la barra solo expone PENDIENTE→EN_PREPARACION→LISTO. La aprobación de acuerdos de recuperación por límite de tasa con C sigue pendiente; no se cierra 1.1. La confirmación actual no se retrodata como acuerdo previo al RED.
- [x] 1.2 Antes de implementar, disponer con E de Vitest y DOM aislado, temporizadores simulados y promesas controlables. Registrar la línea de base sin Docker y simular solo los contratos de consultar y sesión. No duplicar pruebas de transporte, autenticación, SQL, DataLoader ni autorización del backend.
  - Conciliación para revisión. `30f32f4`, `c74c72b` y `8f69b6e` anteceden a `b6d8050`. Las suites documentan el DOM aislado y los dobles de sesión y consulta. La confirmación del 22/12 registra soporte de temporizadores simulados y promesas controlables con restauración. Falta constancia de coordinación con E antes de implementar. [Evidencia y alcance](../../../docs/cierre-frontend-integrante-d.md#infraestructura-y-coordinación-previa).
  - Revisión documental del 22/12/2026: Permanece abierta por el requisito temporal «Antes de implementar, disponer con E». La confirmación del 22/12 es posterior a la implementación y no acredita esa coordinación previa. Se reconocen Vitest, DOM aislado, restauración de temporizadores, dobles de consulta/sesión y línea de base común; los antecedentes de pruebas se conservan. La confirmación general tampoco documenta expresamente el acuerdo previo sobre promesas controlables. No se modifica retrospectivamente el orden de preparación y RED. Confirmación de Ailén Villalba (E) a las 01:28; ampliación a las 03:44, comunicadas por Valentina en esta revisión. Es una confirmación posterior a los ciclos RED, no una coordinación previa. Véanse las fuentes y los límites en [Preparación y coordinación](../../../docs/cierre-frontend-integrante-d.md#preparación-y-coordinación).
  - Ampliación actual del 22/12/2026: E confirma que temporizadores simulados y promesas controlables forman parte de la infraestructura aprobada, con restauración entre pruebas. Esto acredita el soporte actual, pero no el requisito «antes de implementar»; 1.2 permanece pendiente.

## 2. Inicialización y permisos

- [x] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4, CA-5. Verificar estructura y carga independiente, protección de credenciales, ausencia de consultas sin acceso y controles por rol.
- [x] 2.2 Verde — CA-1, CA-2, CA-3, CA-4, CA-5. Integrar pantalla adaptable, estilos y suscripción compartida con acceso de lectura y escritura diferenciado.

## 3. Consulta y presentación

- [x] 3.1 Rojo — CA-6, CA-7, CA-8, CA-9, CA-10, CA-11, CA-12. Verificar operación y variables, orden numérico, retiro, líneas históricas, listas de 0, 49, 50 y 51, alias ausentes, duplicados internos y cruzados, estados incorrectos y estructuras incompletas.
  - Comprobar orden ASC en ambos alias y el aviso neutral de posibles pedidos adicionales al alcanzar 50.
- [x] 3.2 Verde — CA-6, CA-7, CA-8, CA-9, CA-10, CA-11, CA-12. Implementar lectura conjunta, validación completa y representación segura de columnas, contadores visibles y avisos de límite.
  - Enviar orden ASC en ambos alias y mantener el límite de 50 por estado sin afirmar que la cola está completa.

## 4. Temporización y actualización

- [x] 4.1 Rojo — CA-13, CA-14, CA-15, CA-16, CA-17. Simular 9.999 y 10.000 ms, varios turnos ocupados, actualización a los 8 segundos, colisiones de disparadores, prioridad de reconciliación y hora de última lectura válida.
- [x] 4.2 Verde — CA-13, CA-14, CA-15, CA-16, CA-17. Coordinar un reloj, actualización manual y transporte exclusivo sin turnos acumulados ni pausa por visibilidad.

## 5. Transiciones

- [x] 5.1 Rojo — CA-18, CA-19, CA-20, CA-21, CA-22. Cubrir ambos avances, destino manipulado, doble clic, teclado y otro pedido. Verificar ausencia de cambios optimistas, confirmación exacta, lectura prioritaria única y conservación ante recarga fallida.
- [x] 5.2 Verde — CA-18, CA-19, CA-20, CA-21, CA-22. Integrar CambiarEstadoBarra con bloqueo previo y aplicar solo cambios confirmados sin habilitar escritura antes de reconciliar.

## 6. Recuperación y concurrencia

- [x] 6.1 Rojo — CA-23, CA-24, CA-25, CA-26. Simular rechazos concurrentes, ausencia, errores de red e internos, parciales, ID o estado incorrectos y pedidos que reaparecen o faltan. Comprobar pausa por tasa en ambas operaciones, recuperación manual y propiedad del bloqueo.
- [x] 6.2 Verde — CA-23, CA-24, CA-25, CA-26. Distinguir rechazo e incertidumbre, proteger acciones y vista, gestionar pausa y recuperación y reevaluar disponibilidad sin reenvíos.

## 7. Privacidad y seguridad

- [x] 7.1 Rojo — CA-27, CA-28, CA-29, CA-30. Resolver promesas tras pérdida de permisos, salida, nueva cuenta o mismo usuario reautenticado. Verificar retirada inmediata, rechazos vigentes y obsoletos, ausencia de persistencia, texto literal, reloj cancelado y única lectura diferida de la última generación autorizada.
- [x] 7.2 Verde — CA-27, CA-28, CA-29, CA-30. Invalidar por generación, retirar información privada, comunicar solo errores vigentes y reiniciar exclusivamente desde el coordinador actual tras liberar el transporte propio.

### Evidencia histórica del cierre documental

El [cierre de cola-barra](../archive/2026-12-20-cola-barra/tasks.md) registrado en `8d0603e` acredita `npm test` en Docker con PostgreSQL aislado. Aprobaron 308 pruebas Node y 391 Vitest, sin fallos ni cancelaciones. La [sesión de barra](../../../docs/sesiones/2026-12-19-implementacion-tdd-frontend-barra-abreviada.md) registra 57/57 casos específicos.

- **2.1 y 2.2** — `b6d8050` → `23cada3`, `fb13e61` → `7928b9a`, `d3de430` y `c0f9f3a` → `39512a4`, `eb1b7b5` → `fddd052`. Pantalla adaptable, credenciales protegidas, suscripción y controles por rol. La regresión `6fdb64b` cubre el formulario sin JavaScript.
- **3.2** — `5f473f4`, `4e0facb` → `fddd052` y regresión `744b6bf`. Ambos alias usan ASC y límite 50. `validarCola` comprueba las dos listas con un conjunto común de identificadores antes de mostrar tarjetas, contadores y avisos.
- **4.2** — `5f473f4` → `fddd052` y regresiones `744b6bf`, `78b3ae6`. El reloj único de 10 segundos se reinicia al actualizar manualmente y descarta turnos ocupados sin depender de la visibilidad.
- **5.2** — `4e0facb` → `fddd052` y casos de `78b3ae6`. `cambiarEstado` bloquea antes del envío, exige ID y estado exactos y mantiene bloqueada la escritura hasta una lectura válida.
- **6.2** — `78b3ae6` → `0638610` y `ff40226` → `baff7ab`. Rechazos, incertidumbre hasta la reaparición del pedido, pausa por tasa y recuperación manual sin repetir la mutación.
- **7.2** — `ff40226` → `baff7ab`. Se descartan resultados obsoletos, se retira la vista privada y el coordinador inicia la lectura vigente al liberarse el transporte.

Las regresiones posteriores cubren los casos de listas, tiempos, destino manipulado, confirmaciones y almacenamiento pendientes en el corte histórico. Ver [balance del 23/12](../../../docs/cierre-frontend-integrante-d.md#balance-del-23122026) para los límites de 3.1 a 7.1 y la validación pendiente.

## 8. Integración

- [x] 8.1 Verificar endpoint, resolvers, cliente GraphQL y sesión reales con costo y consistencia de alias. Coordinar con E Playwright con reset y seed desde creación pública hasta LISTO. Registrar el funcional sin Docker, el funcional en Docker privado, la seguridad desde WSL, el checklist ✔ en Compose y el recorrido E2E conforme a la matriz acreditada. Documentar validaciones, permisos, errores y evidencia de IA.
  - Conciliación para revisión. CA-12 de Playwright, validado por E, sigue el mismo ID desde su creación pública por GraphQL hasta LISTO. Las constancias de cola y límites acreditan el costo y los resultados por alias. [Matriz y evidencia por tarea](../../../docs/cierre-frontend-integrante-d.md#conciliación-de-acreditaciones-con-e).

## Actualización del 24/12/2026

Validación funcional integral sin Docker acreditada por E
en PR #236, registro 91398fc, sobre b774ed2:
304/304 Node y 2025/2025 Vitest, salida 0.
Validación Docker anterior: PR #231, registro 1fe71a5,
sobre d7829a6: 304/304 Node y 2016/2016 Vitest.

- 1.1 cerrada: acuerdo actual de C sobre CA-24,
  costo, profundidad y límites. No acredita
  coordinación anterior al RED.
- 4.1 cerrada: cobertura de temporización,
  exclusión y reconciliación.
- 5.1 cerrada: cobertura automatizada y verificación
  manual de Enter y Espacio del 23/12.
- Permanecen pendientes 3.1, 6.1 y 7.1.

## Acreditacion de regresiones del 24/12/2026

Revision integrada: fd80828.

Validacion local sin Docker:
- Barra: 70/70.
- Sesion y cierre: 19/19.
- Formulario de resenas: 80/80.
- Consulta de resenas: 24/24.
- Total: 193/193.
- TypeScript y git diff --check aprobados.

Evidencia por tarea:

- 3.1: PR #241 y #242. Especificacion a35643b,
  RED 320be9f y GREEN d4678a8. Se admiten pedidos
  con items vacios sin eliminar las validaciones restantes.
- 6.1: PR #239. RED 6ad1a68 y GREEN a0ba7e8.
  La pausa por tasa se mantiene ante una recuperacion
  manual fallida, tanto en consulta como en mutacion.
- 7.1: PR #243, commit 094b756. Regresiones de
  cierre confirmado durante consulta y mutacion pendientes.
  No se requiere modificar la implementacion.

En ese corte quedaban pendientes `npm test` sobre la revisión compartida
y la integración 8.1.

Las tareas **3.1, 6.1 y 7.1** quedan acreditadas con esa cobertura focalizada
y el `npm test` de `43b1733` (304/304 Node y 2172/2172 Vitest, salida `0`).
En ese corte la integración real de **8.1** y la salvedad histórica de **1.2** seguían
abiertas. [Cierre de D](../../../docs/cierre-frontend-integrante-d.md#cierre-documental-de-cinco-regresiones-con-la-revisión-común).

**Cierre tecnico 31/12/2026:** 1.2: infraestructura previa al RED y pruebas acreditadas. Coordinacion previa no acreditada.
