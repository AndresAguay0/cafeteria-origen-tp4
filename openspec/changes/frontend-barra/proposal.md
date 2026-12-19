# Cola de preparación de Cafetería Origen

## Why

El personal necesita ver en una sola pantalla los pedidos pendientes y en preparación, con sus ítems y mesas. La cola debe actualizarse cada diez segundos sin duplicar cambios de estado ni exponer información de otra sesión.

## What Changes

- Incorporar una pantalla de dos columnas adaptable al dispositivo con autenticación compartida, lectura para MOZO, BARISTA y ADMIN y acciones de preparación para BARISTA y ADMIN.
- Leer ambos estados en una sola operación GraphQL con dos alias, orden ASC y límite de 50 por estado. Mostrar cantidades visibles y advertir cuando podrían existir pedidos adicionales.
- Coordinar el temporizador, la actualización manual y las transiciones a EN_PREPARACION y LISTO mediante una única operación de barra en curso.
- Distinguir confirmaciones, rechazos e incertidumbre. Conservar únicamente información autorizada y descartar respuestas antiguas.

## Capabilities

### New Capabilities

- `frontend-barra` — Consulta y avance de la cola activa por personal autorizado.

### Modified Capabilities

Ninguna. Se consumen los contratos existentes de pedidos, cliente GraphQL y sesión.

## Impact

La implementación futura comprende `src/public/barra.html`, `src/public/js/barra.js` y ajustes específicos en `src/public/css/styles.css`. No cambia el schema, los límites de seguridad, el cliente, la sesión ni el backend. Quedan fuera la administración general, cancelación, entrega, consultas individuales y persistencia de la cola.

Se requiere aprobación por PR antes de implementar. La propuesta depende de la integración de frontend-sesion, del cliente, de las operaciones de pedidos y del entorno de pruebas. Deben coordinarse costo, consistencia y cobertura de la cola con el equipo.
