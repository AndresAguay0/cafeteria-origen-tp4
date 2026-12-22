# Compatibilidad de las operaciones del frontend

## Why

La auditoría estática de 26 operaciones en ecf30c4 no justifica cambiar límites. La regresión de barra aún omite el orden explícito y usa otro nombre de variable. Falta evidencia HTTP reproducible para el catálogo, la sesión, los pedidos y las reseñas.

## What Changes

- Conservar CA-10 y actualizar CA-11 en su lugar. Agregar CA-16 a CA-20 para solicitudes legítimas, incluidas las de mayor contenido acordado y la expansión del JSON en UTF-8.
- Usar documentos presentes en el cliente y, para carrito y reseñas, las selecciones aprobadas hasta que existan sus documentos. Exigir correspondencia verificable y aislamiento de PostgreSQL desde antes de importar la aplicación.
- Mantener profundidad 6, costo 1000, 5 alias, paginación predeterminada 50 y máxima 100, cuerpo GraphQL de 100 KiB, límite de intentos de login, batching desactivado, introspección desactivada en producción, prevención CSRF de Apollo y formateo y sanitización de errores.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `limites-consulta` amplía las regresiones de aceptación del frontend sin cambiar el comportamiento productivo.

## Impact

El trabajo posterior se concentra en `tests/seguridad-limites-consulta.test.ts` y un auxiliar de aislamiento exclusivo de pruebas. Sin cambios de SDL, producción, decisiones, dependencias ni scripts. Requiere PR aprobado y autorización específica de verde inicial.

Quedan fuera las mutaciones administrativas sin documento definitivo y las operaciones condicionales de administración, cuentas o reseñas, pendientes de sus contratos. Las migraciones del frontend, el token CSRF desde admin.js, la subida de imágenes, el renombrado y la eliminación de rutas REST corresponden a los cambios de sus pantallas y a `imagenes-ruta`. Se excluyen cambios reales de contraseña, DOM, E2E, optimización SQL y DataLoader.

Los resolvers sustituidos no demuestran autorización real, validación Zod real, persistencia, integridad de datos, invalidación de sesiones, cantidad de consultas SQL ni funcionamiento de DataLoader. Los diez escenarios CA-24 a CA-29 de `verificacion-autorizacion-campos` siguen aprobados, pendientes y bloqueados por la decisión 56, al igual que sigue pendiente la ejecución integral con base autorizada.
