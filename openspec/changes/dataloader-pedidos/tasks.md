# Tareas de la funcionalidad 10

Plan para después de la aprobación manual. Aplicar las dependencias del diseño por prueba. Iniciar las unitarias con dobles y reservar las verificaciones HTTP para cuando estén integrados los servicios correspondientes. Cada CA-N tendrá una prueba con ese identificador en el nombre, incluida en npm test. En RED registrar el fallo observado o la cobertura previa si el comportamiento ya existe. En GREEN ejecutar npm test antes de marcar las tareas. Nunca cambiar una prueba para hacerla pasar.

## 1. Contexto y caché

- [x] 1.1 RED — CA-1 y CA-2. Probar cargas repetidas antes y después del despacho y dos solicitudes con igual sesión y datos modificados. Verificar identidad de instancias y lecturas efectivas.
- [x] 1.2 GREEN — Incorporar dataloader con aprobación si sigue ausente, crear la fábrica tipada por solicitud y conectar crearContexto. Verificar CA-1 y CA-2 sin caché global.

## 2. Relaciones de pedido

- [x] 2.1 RED — CA-3, CA-4 y CA-5. Probar filas desordenadas, huecos, repeticiones, parámetros, importes históricos, catálogo público, mesa textual y retiro. Registrar el resultado de cada prueba.
- [x] 2.2 GREEN — Conectar los lotes de ítems y productos existentes, reconstruir por clave y aprovechar datos del padre. Derivar mesa sin SQL. Comprobar CA-3 a CA-5 y las regresiones de creación y consulta.

## 3. Acceso y errores

- [x] 3.1 RED — CA-8 a CA-12. Probar roles y visitante con caché precargada en el contexto de prueba, espiar accesos denegados y simular tanto una falla general como una referencia inexistente entre dos productos válidos. Verificar la posición del error y de ambos resultados. Verificar códigos, mensajes y propagación de null.
- [x] 3.2 GREEN — Mantener las guardas y validaciones antes de cada carga, la privacidad de cliente y formatError. Representar cada producto ausente con un error en su posición y verificar su saneamiento. Confirmar CA-8 a CA-12 con los resolvers reales.

## 4. Pedidos por mesa

- [x] 4.1 RED — CA-6 y CA-7. Contar lecturas con mesas repetidas y distintas, filtros, límites y alias anidados. Verificar el orden y las listas vacías por mesa.
- [x] 4.2 GREEN — Integrar la clave compuesta y extender el listado compartido con filtros parametrizados y límite por partición. Verificar CA-6 y CA-7 y repetir CA-8 a CA-12.

## 5. Conteo de extremo a extremo

- [x] 5.1 RED — CA-13. Preparar 20 pedidos, calibrar el contador y ejecutar MedirPedidos según el diseño. Registrar ejecuciones y exclusiones, comprobar la respuesta completa y restaurar la instrumentación aun ante fallos.
- [x] 5.2 GREEN — Verificar CA-13 con una a tres consultas del grafo. Si aparecen lecturas por fila, corregir la coordinación de los lotes y repetir sin relajar el máximo.

## 6. Invalidación en la misma solicitud

- [x] 6.1 RED — CA-14. Precargar listas con dobles y comprobar el orden entre confirmación, invalidación y recarga. En integración ejecutar los dos cambios de estado de la misma mesa en una sola operación según el diseño. Comparar ambas respuestas y detectar listas obsoletas.
- [x] 6.2 GREEN — CA-14. Invalidar las claves afectadas de la solicitud tras confirmar y antes de resolver los campos anidados. Verificar la recarga para cada filtro y límite afectado, la primera respuesta intacta y la segunda actualizada.

## 7. Verificación integrada

- [ ] 7.1 Ejecutar `docker compose exec app npm test` y confirmar los 14 criterios y las regresiones previas, incluidos cambios de estado.
- [ ] 7.2 Ejecutar `docker compose exec app npm run typecheck` y verificar que termine sin errores de tipos.
- [ ] 7.3 Ejecutar `docker compose exec app npm run test:seguridad` y `docker compose exec app npm run check:security`. Verificar la batería en verde y el cierre con ✔.
