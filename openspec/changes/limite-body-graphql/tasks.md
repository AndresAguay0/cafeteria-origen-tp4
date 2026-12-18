# Tareas posteriores a la aprobación del PR de especificación

## 1. Escribir primero los tests

Usar un test por criterio en `tests/seguridad-graphql.test.ts` con los nombres indicados y el montaje real descrito en el diseño. El archivo ya participa en `npm run test:seguridad`. No cambiar package.json.

- [ ] 1.1 `CA-18: acepta un cuerpo inferior al límite` — comprobar 102 399 bytes y la respuesta de yo.
- [ ] 1.2 `CA-19: acepta exactamente 102 400 bytes` — comprobar la frontera inclusiva.
- [ ] 1.3 `CA-20: rechaza un byte de exceso` — comprobar ausencia de data y un solo error.
- [ ] 1.4 `CA-21: devuelve HTTP 413 y BAD_USER_INPUT en JSON` — comprobar estado, tipo y código.
- [ ] 1.5 `CA-22: devuelve solo el mensaje fijo y el código permitido` — comparar la respuesta completa y descartar la marca enviada.
- [ ] 1.6 `CA-23: evita ejecutar resolvers al superar el límite` — comprobar el control positivo y el contador tras el rechazo.
- [ ] 1.7 `CA-24: conserva el comportamiento de las rutas REST` — comparar los dos 404 y verificar salud.

## 2. Comprobar el rojo

- [ ] 2.1 Ejecutar `docker compose exec app npm run test:seguridad`. Se esperan fallos en CA-20 a CA-22 por el formato anterior. CA-23 también podría fallar porque exige `BAD_USER_INPUT` además de comprobar que el resolver no se ejecuta. El límite de tamaño ya existe, por lo que algunos tests nuevos pueden pasar desde el inicio. No fabricar fallos artificiales.
  - Si el control positivo de CA-23 no registra la llamada al resolver real, investigar el montaje de la aplicación y corregir la estrategia de observación antes de implementar. No aceptar un contador desconectado ni reemplazar el esquema real.
- [ ] 2.2 Ejecutar `docker compose exec app npm test` como referencia funcional. Antes de modificar código de producción, investigar los resultados inesperados y conservar los resultados reales de la etapa roja. Registrar el resultado de cada criterio de CA-18 a CA-24 e identificar cuáles fallaron y por qué. No alterar los tests para que pasen.

## 3. Implementar después del rojo

- [ ] 3.1 Para CA-18 a CA-24 conservar el parser de 100kb, su posición y el límite general de 1mb. Manejar exclusivamente el exceso del parser de POST /graphql antes de Apollo y reutilizar el mensaje fijo de BAD_USER_INPUT. Delegar los demás errores. Mantener el SDL y los permisos.

## 4. Comprobar el verde

- [ ] 4.1 Ejecutar `docker compose exec app npm run test:seguridad` y confirmar los siete criterios y la batería existente.
- [ ] 4.2 Ejecutar `docker compose exec app npm test`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`. Registrar los resultados y señalar en el PR los cambios de validación y errores.
