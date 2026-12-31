## ADDED Requirements

### Requirement: Efecto de CSRF sobre el alta REST del TP4
Mientras exista POST /api/pedidos la regresión SHALL variar únicamente la cabecera anti-CSRF y comprobar persistencia en ambos pasos.

#### Scenario: CA-72 rechazo y alta real
- **GIVEN** un ADMIN autenticado, token de su sesión obtenido por GraphQL, mismo origen y cuerpo válido con mesa "1", cliente de prueba y una unidad de un producto activo existente
- **WHEN** envía el POST sin token en ningún canal
- **THEN** recibe 403 con error `Token anti-CSRF inválido o faltante.` y pedidos y pedido_items quedan sin cambios
- **AND** al repetir con la misma sesión y cuerpo agregando solo X-CSRF-Token correcto recibe 201 con id nuevo y al releer hay exactamente un pedido adicional con ese id, mesa y cliente y un único ítem asociado del producto y cantidad enviados
