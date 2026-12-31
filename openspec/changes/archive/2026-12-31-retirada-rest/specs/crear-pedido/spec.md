## REMOVED Requirements

### Requirement: Compatibilidad REST transitoria

**Motivo** — CA-19 permitía 100 unidades y CA-20 exigía mesa y cliente. Rigen el máximo y los campos opcionales ya aprobados para GraphQL. La cobertura reservada de limpieza se traslada según `limpieza-pedidos-test`.

### Requirement: Efecto de CSRF sobre el alta REST del TP4

**Motivo** — CA-72 comprobaba el encabezado del POST retirado. Apollo conserva su prevención de CSRF y `crear-pedido` sus pruebas de alta y rechazo sin escritura.
