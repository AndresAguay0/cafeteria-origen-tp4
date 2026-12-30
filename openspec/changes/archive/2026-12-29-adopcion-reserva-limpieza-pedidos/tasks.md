## 1. Revisión y aprobación

- [x] 1.1 Revisar y aprobar el cambio con E, A y C e integrar la especificación en dev antes de implementar.
- [x] 1.2 Acordar la interfaz de acreditación, las capacidades por propósito, la selección autorizada y la estrategia de integración con reserva-exclusiva-testing.
- [x] 1.3 Confirmar que se mantienen los casos REST, auxiliares compartidos y selecciones existentes, así como el bloqueo de ejecuciones reales.

## 2. TDD aislado

- [x] 2.1 Reutilizar la evidencia RED de c035873 y revisar los dobles existentes sin modificar las aserciones funcionales.
- [x] 2.2 Añadir regresiones CA-AD-1 a CA-AD-6 mediante mecanismos reales de acreditación y puertos simulados.
- [x] 2.3 Registrar resultados iniciales auténticos, distinguir fallos funcionales de instrumentación y conservar el aislamiento.

## 3. Implementación

- [x] 3.1 Implementar la interfaz de adopción aprobada utilizando el proveedor reservado y el participante autorizado.
- [x] 3.2 Conectar CA-10 de correccion-limpieza-pedidos-test con la acreditación efectiva.
- [x] 3.3 Completar CA-19 y ambos subcasos de CA-20, preservando propiedad, limpieza individual, transacción y errores.
- [x] 3.4 Verificar la pérdida de garantías antes y después de operaciones, manteniendo la barrera ante incertidumbre.

## 4. Verificación aislada e integración

- [x] 4.1 Ejecutar las regresiones aisladas de adopción y las existentes de CA-4 a CA-10 con las guardas vigentes.
- [x] 4.2 Ejecutar npm run typecheck y git diff --check.
- [x] 4.3 Revisar los cambios con E, A y C y registrar las evidencias RED y GREEN.
- [x] 4.4 Integrar las correcciones mediante PR revisado y mantener bloqueadas las ejecuciones reales no acreditadas.

## 5. Validación operativa

- [x] 5.1 Confirmar el perfil autorizado y la acreditación completa del ciclo de reserva y cierre.
- [x] 5.2 Verificar CA-19, CA-20 y las regresiones correspondientes conforme a correccion-limpieza-pedidos-test.
- [x] 5.3 Registrar resultados y limitaciones, coordinar con C y habilitar únicamente las ejecuciones expresamente aprobadas.

## Evidencia de cierre documental

- **1.1–1.3.** El PR #190 integró el delta aprobado. La ventana de A y C autorizó únicamente el piloto privado de CA-19 y CA-20, con las selecciones históricas y las restricciones de ejecución preservadas.
- **2.1–2.3, 3.1–3.4 y 4.1–4.4.** Se reutilizó `c035873` y se verificó la adopción aislada de CA-AD-1 a CA-AD-6. Los resultados RED/GREEN y las verificaciones de tipo y diff quedaron en los ciclos integrados por el PR #196. [Bitácora de adopción de pedidos](../../../../USO-DE-IA.md#2026-12-22--integrante-e-ailén-villalba--implementación-tdd-de-la-adopción-de-reserva-exclusiva-para-pedidos).
- **5.1–5.3.** El piloto `05eb5e6` aprobó CA-19 y CA-20 con salida `0`, cierre supervisado y registro vacío. Se preservaron los recursos ajenos. El resultado autoriza únicamente el alcance acreditado para ese perfil. [Resultado operativo](../../../../docs/base-testing.md#piloto-reservado-de-pedidos-en-ubuntu-wsl-2).
