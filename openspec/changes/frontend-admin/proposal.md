# Administración de Cafetería Origen

## Why

El panel del TP4 consulta varias secciones al ingresar y depende de REST. Necesitamos conservar las tareas administrativas con GraphQL y evitar que una sesión nueva vea información de la anterior.

## What Changes

- Restringir el panel a ADMIN y consultar cada pestaña al abrirla.
- Migrar resumen, reportes, productos, pedidos, listado de usuarios, roles y prueba de conexión. Completar la edición de productos y retirar el consumo del diagnóstico interno.
- Conservar la subida REST protegida, condicionada a la revisión formal del cliente compartido.
- Someter a aprobación la moderación de reseñas y el cambio de contraseña propia compartido fuera del panel.

## Capabilities

### New Capabilities

- `frontend-admin`: gestión del panel y coordinación con la sesión y las herramientas compartidas.

### Modified Capabilities

Ninguna. La revisión de `cliente-graphql` requiere un cambio separado y aprobado.

## Impact

Esta propuesta es documental. La implementación posterior afectaría a `src/public/admin.html`, `js/admin.js` dentro de ese directorio público, estilos y módulos asociados. La sección de cuenta propuesta alcanzaría también a `index.html`. Se mantienen el esquema, los resolvers y las decisiones compartidas. Quedan fuera la edición general de usuarios, las contraseñas de terceros y la eliminación de rutas del servidor.
