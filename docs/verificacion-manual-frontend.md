# Verificación manual del frontend

## Verificación del 22/12/2026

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

## Límites y pendientes del 22/12/2026

- Las observaciones corresponden al entorno de desarrollo.
- No se confirmó ningún pedido ni se publicó ninguna reseña.
- No se realizaron pruebas integrales contra PostgreSQL de testing.
- No se acreditaron recorridos completos por roles, logout, retirada de datos privados, transiciones de barra ni teclado nativo.
- La estabilidad literal del documento GraphQL entre cambios de filtros no se acredita con una única solicitud observada.
- La reserva exclusiva de testing continúa pendiente de habilitación por E.
- No se cierran tareas completas con esta evidencia parcial.

## Teclado nativo del 23/12/2026

Valentina Vitale usó Opera basado en Chromium en Windows, sin versión exacta informada. El servidor temporal en `127.0.0.1:49173` sirvió el frontend real de `5663e8b` con respuestas GraphQL simuladas en memoria e identidades ficticias CLIENTE y BARISTA. No se usaron PostgreSQL, Docker ni un backend real.

### Contadores y procedencia

| Pantalla y momento | Fuente informada | Mutaciones | Pendientes | Lecturas | Rechazos | Envíos convencionales |
|---|---|---:|---:|---:|---:|---:|
| Reseñas durante la espera | Valentina | 1 | 1 | 3 | 0 | 0 |
| Reseñas tras liberar | Valentina | 1 | 0 | 4 | 0 | 0 |
| Barra al finalizar | Captura de finalización descrita por Valentina | 1 | 0 | 6 | 0 | 0 |

El registro de barra corresponde a una captura de finalización. No se informó a qué tecla corresponde ni se aportaron contadores separados para ambas ejecuciones.

### Comprobaciones confirmadas por Valentina

- **Reseñas, CA-12 y CA-13.** Enter dentro del área de texto conservó el salto de línea. Con el foco en «Publicar reseña», Enter inició la publicación. Durante la espera se bloquearon la edición y los envíos repetidos. Al liberar la respuesta apareció la confirmación, se limpió el borrador y se actualizó el listado. Valentina confirmó verbalmente que las variantes sin JavaScript de la aplicación y sin cliente GraphQL funcionaron satisfactoriamente.
- **Barra, CA-21.** Valentina confirmó que activó el avance con Enter y con Espacio en ejecuciones independientes. Durante la espera se mantuvo la exclusión, sin operaciones adicionales ni avances encolados. El pedido #12 pasó de `PENDIENTE` a `EN_PREPARACION`. Apareció la confirmación y los controles volvieron a estar disponibles.

Estas verificaciones complementan Vitest. No sustituyen `npm test` integral ni los recorridos Playwright con API real. `frontend-resenas 4.1` y `frontend-barra 5.1` quedan abiertas como candidatas a cierre, sujetas a la validación integral y las demás condiciones pendientes.

## Sesión del 23/12/2026

Valentina Vitale realizó las verificaciones manuales de `frontend-sesion 2.2` en Opera basado en Chromium sobre Windows. El servidor temporal en `127.0.0.1:49173` sirvió el frontend real de `5663e8b` con respuestas GraphQL simuladas en memoria, sin PostgreSQL, Docker ni backend real.

Valentina informó resultados satisfactorios para los cinco criterios.

| Criterio | Observación manual confirmada por Valentina |
|---|---|
| CA-1 | Comprobó la consulta inicial, las notificaciones de estado y generación, las suscripciones y el cese de notificaciones al cancelar una suscripción. |
| CA-2 | La sesión anónima permitió seguir usando las funciones públicas. |
| CA-3 | La interfaz mostró la identidad autenticada y habilitó los controles autorizados. |
| CA-4 | La interfaz mostró el nombre de usuario cuando el nombre era nulo, estaba vacío o contenía solo espacios. |
| CA-5 | La interfaz retiró de inmediato la información privada durante la verificación y mantuvo la protección ante el rechazo y las identidades inválidas. Una nueva verificación con identidad válida permitió recuperar la sesión. |

La evidencia procede de la confirmación manual de Valentina. La simulación permite comprobar la respuesta del frontend sin acreditar la recuperación de sesión contra el backend real. La tarea 2.2 queda abierta como candidata a cierre hasta acreditar `npm test` integral con una base aislada.

## Integración de sesión y reseñas del 29/12/2026

La validación manual se informó sobre `aa398b6` en Docker privado, con la base exclusiva `origen_test` y la aplicación en el puerto local `3107`. El preflight aprobó **1/1** y la preparación con reset y seed aprobó **7/7**, según el informe de la ejecución. Se cotejó `aa398b6` con `8b43357` en Git. Entre ambos cortes solo cambiaron `docs/playwright-e2e.md` y `openspec/changes/playwright-e2e/tasks.md`, por lo que las entradas de la validación son equivalentes. La ejecución corresponde a `aa398b6`.

### Evidencia observada en las capturas

La siguiente transcripción se basa en el detalle aportado por Ailén sobre las capturas revisadas en ChatGPT. Las imágenes se conservan fuera del repositorio. Esta revisión documental utilizó el detalle aportado como fuente.

| Punto | Observación visual comunicada |
| --- | --- |
| Consulta inicial | Solicitudes GraphQL con HTTP `200`. `ConsultarSesion` devolvió `{"data":{"yo":null}}`. |
| Borrador y login | El borrador `Bien.` se mostró con el aviso de iniciar sesión para publicar. Tras el login se vio la identidad CLIENTE y se conservó el borrador. |
| Publicación | `PublicarResena` envió únicamente `texto: "Bien."` y `puntaje: 5`. `crearResena` devolvió el ID textual `"1"`. La interfaz confirmó la publicación, limpió el formulario y mostró la reseña. La consulta posterior devolvió el autor **Cliente de prueba**, el texto `Bien.` y el puntaje `5`. |
| CLIENTE y salida del panel | La barra mostró acceso restringido y el panel quedó limitado a cambiar la contraseña propia. Tras el logout, el panel volvió a mostrar el formulario de inicio de sesión. |
| BARISTA | Se vieron la identidad, la cola con el pedido de prueba `1` de la mesa `4` y el botón «Comenzar preparación». |
| ADMIN | Se vieron el rol ADMIN, el resumen administrativo y, en la barra, el pedido de prueba `1` pendiente y los controles de preparación. |

### Comprobaciones manuales informadas

Ailén informó estas comprobaciones del recorrido.

- **Sesión entre páginas.** Se mantuvo la identidad de CLIENTE al navegar entre páginas.
- **Continuidad pública.** Catálogo, filtros, carrito y seguimiento de pedidos siguieron operativos durante el recorrido de reseñas y sesión.
- **MOZO.** Pudo consultar la cola. Los cambios de estado y la administración quedaron fuera de su acceso.
- **Salida y error.** Al cerrar sesión se borró el borrador y se retiraron los datos privados. Un intento con contraseña incorrecta mostró el mensaje público esperado.
- **Preparación y retiro.** MOZO y ADMIN se prepararon mediante `conUsuarioExclusivo`. Se informó la limpieza de ambas cuentas, el retiro del entorno privado, la conservación del volumen y el estado saludable del Compose habitual.

### Estado de las tareas 7.1

Ambas tareas siguen abiertas. Falta registrar la conformidad de B y E para la integración de sesión y la coordinación con E del alcance de Playwright para ambas tareas, reutilizando los recorridos existentes. La constancia de `npm test` sin Docker corresponde a `c899660` y la del checklist en Compose a `aa398b6`. En ese corte quedaron sin acreditar las invocaciones literales `docker compose exec app npm test` y `docker compose exec app npm run test:seguridad`. La [conciliación para revisión](cierre-frontend-integrante-d.md#conciliación-de-acreditaciones-con-e) documenta el funcional y la seguridad en sus perfiles autorizados. [Funcional sin Docker](base-testing.md#validación-integral-de-e-sobre-c899660) · [Checklist en Compose](playwright-e2e.md#continuidad-del-compose-habitual-en-aa398b6).

La ejecución fue manual. Codex cotejó las revisiones y redactó esta constancia a partir de los resultados informados.
