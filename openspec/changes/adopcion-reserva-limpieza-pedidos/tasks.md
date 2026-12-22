## 1. Revisión y aprobación

- [ ] 1.1 Revisar y aprobar el cambio con E, A y C e integrar la especificación en dev antes de implementar.
- [ ] 1.2 Acordar la interfaz de acreditación, las capacidades por propósito, la selección autorizada y la estrategia de integración con reserva-exclusiva-testing.
- [ ] 1.3 Confirmar que se mantienen los casos REST, auxiliares compartidos y selecciones existentes, así como el bloqueo de ejecuciones reales.

## 2. TDD aislado

- [ ] 2.1 Reutilizar la evidencia RED de c035873 y revisar los dobles existentes sin modificar las aserciones funcionales.
- [ ] 2.2 Añadir regresiones CA-AD-1 a CA-AD-6 mediante mecanismos reales de acreditación y puertos simulados.
- [ ] 2.3 Registrar resultados iniciales auténticos, distinguir fallos funcionales de instrumentación y conservar el aislamiento.

## 3. Implementación

- [ ] 3.1 Implementar la interfaz de adopción aprobada utilizando el proveedor reservado y el participante autorizado.
- [ ] 3.2 Conectar CA-10 de correccion-limpieza-pedidos-test con la acreditación efectiva.
- [ ] 3.3 Completar CA-19 y ambos subcasos de CA-20, preservando propiedad, limpieza individual, transacción y errores.
- [ ] 3.4 Verificar la pérdida de garantías antes y después de operaciones, manteniendo la barrera ante incertidumbre.

## 4. Verificación aislada e integración

- [ ] 4.1 Ejecutar las regresiones aisladas de adopción y las existentes de CA-4 a CA-10 con las guardas vigentes.
- [ ] 4.2 Ejecutar npm run typecheck y git diff --check.
- [ ] 4.3 Revisar los cambios con E, A y C y registrar las evidencias RED y GREEN.
- [ ] 4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.

## 5. Validación operativa

- [ ] 5.1 Confirmar el perfil autorizado y la acreditación completa del ciclo de reserva y cierre.
- [ ] 5.2 Verificar CA-19, CA-20 y las regresiones correspondientes conforme a correccion-limpieza-pedidos-test.
- [ ] 5.3 Registrar resultados y limitaciones, coordinar con C y habilitar únicamente las ejecuciones expresamente aprobadas.