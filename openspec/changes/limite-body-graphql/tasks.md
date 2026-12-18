# Tareas posteriores a la aprobación del PR de especificación

## 1. Escribir primero los tests

Usar un test por criterio en `tests/seguridad-graphql.test.ts` con los nombres indicados y el montaje real descrito en el diseño. El archivo ya participa en `npm run test:seguridad`. No cambiar package.json.

- [x] 1.1 `CA-18: acepta un cuerpo inferior al límite` — comprobar 102 399 bytes y la respuesta de yo.
- [x] 1.2 `CA-19: acepta exactamente 102 400 bytes` — comprobar la frontera inclusiva.
- [x] 1.3 `CA-20: rechaza un byte de exceso` — comprobar ausencia de data y un solo error.
- [x] 1.4 `CA-21: devuelve HTTP 413 y BAD_USER_INPUT en JSON` — comprobar estado, tipo y código.
- [x] 1.5 `CA-22: devuelve solo el mensaje fijo y el código permitido` — comparar la respuesta completa y descartar la marca enviada.
- [x] 1.6 `CA-23: evita ejecutar resolvers al superar el límite` — comprobar el control positivo y el contador tras el rechazo.
- [x] 1.7 `CA-24: conserva el comportamiento de las rutas REST` — comparar los dos 404 y verificar salud.

## 2. Comprobar el rojo

- [x] 2.1 Ejecutar `docker compose exec app npm run test:seguridad`. Se esperan fallos en CA-20 a CA-22 por el formato anterior. CA-23 también podría fallar porque exige `BAD_USER_INPUT` además de comprobar que el resolver no se ejecuta. El límite de tamaño ya existe, por lo que algunos tests nuevos pueden pasar desde el inicio. No fabricar fallos artificiales.
  - Si el control positivo de CA-23 no registra la llamada al resolver real, investigar el montaje de la aplicación y corregir la estrategia de observación antes de implementar. No aceptar un contador desconectado ni reemplazar el esquema real.
- [x] 2.2 Ejecutar `docker compose exec app npm test` como referencia funcional. Antes de modificar código de producción, investigar los resultados inesperados y conservar los resultados reales de la etapa roja. Registrar el resultado de cada criterio de CA-18 a CA-24 e identificar cuáles fallaron y por qué. No alterar los tests para que pasen.

### Evidencia de la etapa roja sobre 24a7813

| Comando en orden de ejecución | Salida | Resultado |
| --- | --- | --- |
| `docker compose exec app node --import tsx --test tests/seguridad-graphql.test.ts` | 1 | 17 de 21 pasan |
| `docker compose exec app npm run test:seguridad` | 1 | 137 de 141 pasan. Solo fallan CA-20 a CA-23 de este cambio |
| `docker compose exec app npm test` | 0 | Pasan 172 de Node y 300 de Vitest |
| `docker compose exec app npm run typecheck` | 0 | Ambas configuraciones sin errores |

Con 102 401 bytes se obtuvo HTTP 413, `application/json`, `{"error":"request entity too large"}`. El manejador general devuelve el mensaje del parser antes de Apollo.

- CA-18 y CA-19 pasan con 102 399 y 102 400 bytes respectivamente, HTTP 200 y `{"data":{"yo":null}}`.
- CA-20 falla porque falta el arreglo `errors`. Se cuentan cero errores en lugar de uno.
- CA-21 falla porque el código es `undefined` en vez de `BAD_USER_INPUT`. Estado y tipo correctos.
- CA-22 falla por el campo `error` y el mensaje del parser en lugar del error fijo. La marca no aparece.
- CA-23 falla solo por el código ausente. El contador de `Query.yo` fue uno tras el control y siguió en uno tras el rechazo.
- CA-24 pasa con ambos 404 idénticos y salud en HTTP 200 con los valores esperados.

## 3. Implementar después del rojo

- [ ] 3.1 Para CA-18 a CA-24 conservar el parser de 100kb, su posición y el límite general de 1mb. Manejar exclusivamente el exceso del parser de POST /graphql antes de Apollo y reutilizar el mensaje fijo de BAD_USER_INPUT. Delegar los demás errores. Mantener el SDL y los permisos.

## 4. Comprobar el verde

- [ ] 4.1 Ejecutar `docker compose exec app npm run test:seguridad` y confirmar los siete criterios y la batería existente.
- [ ] 4.2 Ejecutar `docker compose exec app npm test`, `docker compose exec app npm run check:security` y `docker compose exec app npm run typecheck`. Registrar los resultados y señalar en el PR los cambios de validación y errores.
