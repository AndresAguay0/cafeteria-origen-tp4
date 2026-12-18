# Tasks

Requerir aprobación manual del cambio antes de implementar. Seguir el orden de commits de AGENTS.md (`spec:`, `test:` en rojo, `feat:` en verde y `refactor:` si corresponde). Ejecutar `docker compose exec app npm test` antes de marcar cada tarea. Mantener un test por criterio con el prefijo `CA-N:`. Si un test es incorrecto, corregir primero la especificación en un commit propio.

## 1. Preparación

- [x] 1.1 Confirmar en el PR la aprobación de la especificación y de las dos decisiones propuestas en design.md. Verificar que el servidor GraphQL responda a una consulta de __typename.
- [x] 1.2 Registrar en el PR los resultados iniciales de los cuatro comandos de la sección 5, incluidos los tests REST de productos y seguridad del catálogo.

## 2. Listado y filtros

- [x] 2.1 Tests en rojo para CA-1, CA-2, CA-3, CA-4, CA-5, CA-6, CA-7, CA-8, CA-20 y CA-23. Comparar el filtro y los campos nulos con su omisión, también al combinar campos nulos con un tipo válido. Incluir las pruebas GraphQL del catálogo en npm test y observar los parámetros de la consulta al combinar los filtros con un límite explícito. Verificar los fallos por comportamiento pendiente.
- [x] 2.2 Implementar en verde Query.productos, el adaptador de Producto y los filtros de listar con orden y LIMIT parametrizado para valores válidos. Para CA-23, tratar el filtro nulo y sus campos nulos como omitidos sin descartar valores como precioMax 0. Comprobar que pasen los diez tests de 2.1 y se conserve el listado REST.

## 3. Límites

- [x] 3.1 Tests en rojo para CA-9, CA-10, CA-11, CA-12, CA-13, CA-14 y CA-15. Aislar los 101 activos, restaurar los datos y comprobar en npm test los fallos de normalización y rango. Conservar los casos que el valor por defecto del esquema ya cubra.
- [x] 3.2 Implementar en verde el valor 50 ante omisión o null y el control de 1 a 100 previo al servicio. Verificar los siete criterios de 3.1, incluido el código BAD_USER_INPUT y su mensaje fijo.

## 4. Detalle y precio compartido

- [x] 4.1 Tests en rojo para CA-16, CA-17, CA-18, CA-19, CA-21 y CA-22. Comparar lista y detalle, verificar null sin errores para productos ausentes o inactivos y observar la parametrización del ID. Para CA-22, comprobar que los identificadores que, tras su conversión numérica, no sean enteros entre 1 y 2147483647 inclusive devuelvan null sin errores ni consultas SQL. Conservar los casos existentes e incluir los valores fuera del rango de PostgreSQL. Confirmar con npm test los fallos por comportamiento pendiente y conservar como regresión los casos que ya pasen.
- [x] 4.2 Implementar en verde Query.producto con la opción de solo activos en obtener. Reutilizar el adaptador y el resultado de calcularPrecio. Para CA-22, validar antes de cualquier consulta SQL que el identificador convertido mediante Number(id) sea un entero entre 1 y 2147483647 inclusive. Devolver null sin errores ni consultas SQL ante valores inválidos. Verificar los seis criterios de 4.1 y el comportamiento REST previo.

## 5. Verificación final

- [ ] 5.1 Ejecutar `docker compose exec app npm test` y verificar los 23 criterios y la suite funcional en verde.
- [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad` y comprobar que pase la batería completa.
- [ ] 5.3 Ejecutar `docker compose exec app npm run check:security`, verificar el ✔ final y documentar en el PR validación, visibilidad pública y errores.
- [ ] 5.4 Ejecutar `docker compose exec app npm run typecheck` y verificar que TypeScript termine sin errores.
