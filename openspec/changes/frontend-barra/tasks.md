# Tareas de la cola de barra

Cada CA-N debe tener al menos una prueba cuyo nombre lo cite. Mantener las regresiones correctas y registrar el rojo funcional real antes del verde en commits separados por ciclo. No provocar fallos artificiales ni contar problemas de infraestructura como rojo. No modificar pruebas para que pasen. Si están mal, corregir primero la especificación en un commit propio. Ejecutar npm test antes de marcar tareas.

## 1. Preparación

- [ ] 1.1 Verificar aprobaciones por PR y acuerdos con Alesio, Andy y C sobre contrato de sesión, permisos, consistencia y costo de alias, cobertura, orden, pedidos sin ítems y política de recuperación por tasa. Confirmar con el equipo dónde resolver cancelación y entrega.
  - Confirmar la disponibilidad de orden: OrdenPedido en Query.pedidos según la decisión 50 y el cambio cola-barra.
- [ ] 1.2 Antes de implementar, disponer con E de Vitest y DOM aislado, temporizadores simulados y promesas controlables. Registrar la línea de base sin Docker y simular solo los contratos de consultar y sesión. No duplicar pruebas de transporte, autenticación, SQL, DataLoader ni autorización del backend.

## 2. Inicialización y permisos

- [ ] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4, CA-5. Verificar estructura y carga independiente, protección de credenciales, ausencia de consultas sin acceso y controles por rol.
- [ ] 2.2 Verde — CA-1, CA-2, CA-3, CA-4, CA-5. Integrar pantalla adaptable, estilos y suscripción compartida con acceso de lectura y escritura diferenciado.

## 3. Consulta y presentación

- [ ] 3.1 Rojo — CA-6, CA-7, CA-8, CA-9, CA-10, CA-11, CA-12. Verificar operación y variables, orden numérico, retiro, líneas históricas, listas de 0, 49, 50 y 51, alias ausentes, duplicados internos y cruzados, estados incorrectos y estructuras incompletas.
  - Comprobar orden ASC en ambos alias y el aviso neutral de posibles pedidos adicionales al alcanzar 50.
- [ ] 3.2 Verde — CA-6, CA-7, CA-8, CA-9, CA-10, CA-11, CA-12. Implementar lectura conjunta, validación completa y representación segura de columnas, contadores visibles y avisos de límite.
  - Enviar orden ASC en ambos alias y mantener el límite de 50 por estado sin afirmar que la cola está completa.

## 4. Temporización y actualización

- [ ] 4.1 Rojo — CA-13, CA-14, CA-15, CA-16, CA-17. Simular 9.999 y 10.000 ms, varios turnos ocupados, actualización a los 8 segundos, colisiones de disparadores, prioridad de reconciliación y hora de última lectura válida.
- [ ] 4.2 Verde — CA-13, CA-14, CA-15, CA-16, CA-17. Coordinar un reloj, actualización manual y transporte exclusivo sin turnos acumulados ni pausa por visibilidad.

## 5. Transiciones

- [ ] 5.1 Rojo — CA-18, CA-19, CA-20, CA-21, CA-22. Cubrir ambos avances, destino manipulado, doble clic, teclado y otro pedido. Verificar ausencia de cambios optimistas, confirmación exacta, lectura prioritaria única y conservación ante recarga fallida.
- [ ] 5.2 Verde — CA-18, CA-19, CA-20, CA-21, CA-22. Integrar CambiarEstadoBarra con bloqueo previo y aplicar solo cambios confirmados sin habilitar escritura antes de reconciliar.

## 6. Recuperación y concurrencia

- [ ] 6.1 Rojo — CA-23, CA-24, CA-25, CA-26. Simular rechazos concurrentes, ausencia, errores de red e internos, parciales, ID o estado incorrectos y pedidos que reaparecen o faltan. Comprobar pausa por tasa en ambas operaciones, recuperación manual y propiedad del bloqueo.
- [ ] 6.2 Verde — CA-23, CA-24, CA-25, CA-26. Distinguir rechazo e incertidumbre, proteger acciones y vista, gestionar pausa y recuperación y reevaluar disponibilidad sin reenvíos.

## 7. Privacidad y seguridad

- [ ] 7.1 Rojo — CA-27, CA-28, CA-29, CA-30. Resolver promesas tras pérdida de permisos, salida, nueva cuenta o mismo usuario reautenticado. Verificar retirada inmediata, rechazos vigentes y obsoletos, ausencia de persistencia, texto literal, reloj cancelado y única lectura diferida de la última generación autorizada.
- [ ] 7.2 Verde — CA-27, CA-28, CA-29, CA-30. Invalidar por generación, retirar información privada, comunicar solo errores vigentes y reiniciar exclusivamente desde el coordinador actual tras liberar el transporte propio.

## 8. Integración

- [ ] 8.1 Verificar endpoint, resolvers, cliente GraphQL y sesión reales con costo y consistencia de alias. Coordinar con E Playwright con reset y seed desde creación pública hasta LISTO. Registrar npm test sin Docker, los tres comandos de AGENTS.md en Docker y el recorrido E2E. Documentar validaciones, permisos, errores y evidencia de IA.
