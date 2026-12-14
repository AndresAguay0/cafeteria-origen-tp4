# Propuesta de cliente GraphQL

## Motivación

El sitio y el panel duplican el uso de `fetch` y toman decisiones a partir de `res.ok`. Una mutación rechazada con HTTP 200 podría vaciar el carrito si se conserva esa lógica al migrar.

## Cambios propuestos

- Exponer únicamente `globalThis.consultar(operacion, variables)` desde `src/public/js/graphql.js` para los scripts clásicos. Mantener las funciones auxiliares privadas.
- Enviar operaciones nombradas con variables separadas y mantener la sesión del mismo origen.
- Entregar datos únicamente ante éxito confirmado. Rechazar con instancias de `Error`, conservar los mensajes públicos válidos de errores esperados y usar mensajes de respaldo seguros en los demás casos. Cada pantalla controla su estado y el DOM.

## Capacidades

### Nuevas

- `cliente-graphql` cubre el envío y la interpretación de consultas y mutaciones del sitio, el panel y la barra.

### Modificadas

Ninguna.

## Impacto

La futura implementación usará la API del navegador y el contrato de `servidor-graphql` y `sesion`. Las pruebas unitarias dependerán de la infraestructura de Vitest a cargo de E. El cambio mantiene intactos el SDL y el servidor.

Cada migración posterior reemplazará las llamadas REST de su pantalla y verificará el uso de `textContent` y la conservación del estado. Queda pendiente acordar cómo centralizar las excepciones REST de archivos y CSRF. Este cambio tampoco altera las rutas actuales.
