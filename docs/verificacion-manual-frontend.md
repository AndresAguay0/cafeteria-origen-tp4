# Verificación manual del frontend

**Responsable:** Valentina Vitale  
**Fecha:** 22/12/2026  
**Alcance:** observaciones manuales en entorno local de desarrollo.

## Entorno

- Windows; Node v22.24.0 y npm 10.9.9.
- Docker 29.9.3; contenedores `origen_app` y `origen_db` saludables.
- Código fuente montado mediante bind mount.
- Aplicación en `localhost:8080`.
- `GET /api/salud` devolvió `ok: true` y servicio `cafeteria-origen`.
- Revisión local observada: `07fc1c3`, basada en `03a36a0` de `dev`. Los cambios de `07fc1c3` son documentales.

## Evidencia directa compartida

La pestaña Network mostró cuatro solicitudes GraphQL con HTTP 200, iniciadas desde `graphql.js:10`.

La consulta de sesión observada fue:

```graphql
query ConsultarSesion { yo { id usuario nombre rol } }
```

Variables: `{}`. Respuesta: `{"data":{"yo":null}}`. Esto corresponde directamente al caso anónimo de [frontend-sesion CA-2](../openspec/changes/frontend-sesion/specs/frontend-sesion/spec.md). La observación de la respuesta no acredita los demás recorridos de sesión.

Para el catálogo se observó este documento:

```graphql
query ObtenerCatalogo($filtro: FiltroProductos) {
  productos(filtro: $filtro) {
    id nombre tipo tamanio variedad { nombre } descripcion precio
  }
}
```

Variables: `{"filtro":{"tipo":"EXPRESO","origen":"Colombia"}}`. La respuesta contenía tres productos, sin errores GraphQL:

| ID | Producto | Precio |
|---:|---|---:|
| 4 | Espresso Pocillo Colombia | 5740 |
| 5 | Espresso Mediano Colombia | 7360 |
| 6 | Espresso Taza grande Colombia | 8980 |

La selección observada coincide con los campos de [frontend-catalogo CA-2](../openspec/changes/frontend-catalogo/specs/frontend-catalogo/spec.md); el filtro coincide directamente con los valores de CA-3 (tipo) y CA-4 (origen). Una única solicitud filtrada no acredita CA-5 (documento estable entre cambios), ni los demás comportamientos de filtros o presentación. También se compartió una captura inicial del catálogo con 20 productos y sus categorías, orígenes, tamaños, precios y descripciones. No se incorpora una captura al repositorio.

## Comprobaciones informadas por Valentina

Valentina informó como satisfactorios, sin compartir payloads, respuestas ni capturas que permitan verificarlos independientemente:

- Comportamiento local del carrito: cantidades, subtotales, total, eliminación, persistencia al recargar y estado vacío.
- Recorrido público de reseñas.
- Acceso anónimo al panel administrativo.

Estas comunicaciones se registran como reporte de la usuaria, no como evidencia directa ni como cierre de los CA correspondientes.

## Límites y pendientes

- Las observaciones corresponden al entorno de desarrollo.
- No se confirmó ningún pedido ni se publicó ninguna reseña.
- No se realizaron pruebas integrales contra PostgreSQL de testing.
- No se acreditaron recorridos completos por roles, logout, retirada de datos privados, transiciones de barra ni teclado nativo.
- La estabilidad literal del documento GraphQL entre cambios de filtros no se acredita con una única solicitud observada.
- La reserva exclusiva de testing continúa pendiente de habilitación por E.
- No se cierran tareas completas con esta evidencia parcial.
