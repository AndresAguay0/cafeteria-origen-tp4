## 1. Aprobación y línea base

- [ ] 1.1 Obtener aprobación grupal de la spec y de la excepción de verde inicial, y autorización para implementar.
- [ ] 1.2 Confirmar entorno local aislado de la decisión 56, identidad y permisos efectivos del pool y esquema listo. Si falta garantía, detenerse y solicitar decisión humana antes de implementar.
- [ ] 1.3 Registrar HEAD, estado Git y línea base con los comandos de la sección 5 antes de cambiar tests. Comparar con 160/160 de seguridad, 481/481 funcionales, 37/37 críticos y typecheck limpio.

## 2. Preparación de CA-24 a CA-29

- [ ] 2.1 Separar el bloque HTTP real en `tests/seguridad-graphql.test.ts` con Supertest y preparación local al bloque. Tomar inventario previo de filas y sesiones.
- [ ] 2.2 Generar marcas únicas por escenario y rol. Registrar `t.after` antes de escribir, con registro de ids y recuperación por producto propio ante respuesta parcial o ausente.
- [ ] 2.3 Insertar producto válido y usuarios exclusivos sin sobrescribir filas. Registrar ids, crear sesiones propias, comprobar rol con `yo` y aislar visitantes sin cookie.
- [ ] 2.4 Capturar id antes de aserciones. Verificar propiedad, borrar por ids parametrizados con cascada de ítems, retirar productos, cerrar sesiones y borrar usuarios propios aun ante fallos. Evitar limpiezas globales y rollback externo.

## 3. Casos HTTP de regresión

- [ ] 3.1 CA-24 verificar creación anónima, persistencia, cliente nulo y ausencia del nombre y de errores.
- [ ] 3.2 CA-25 verificar lo mismo con CLIENTE mediante alias y fragmento.
- [ ] 3.3 CA-26 comprobar el nombre exacto en subtests separados de MOZO, BARISTA y ADMIN.
- [ ] 3.4 CA-27 comparar error público UNAUTHENTICATED exacto, mesa nula, campos públicos conservados y ausencia de historial y detalles internos.
- [ ] 3.5 CA-28 comprobar el mismo alcance con CLIENTE y FORBIDDEN exacto mediante fragmento y alias.
- [ ] 3.6 CA-29 comprobar número y lista conforme al SDL sin fijar contenido en subtests de MOZO, BARISTA y ADMIN.

## 4. Primera ejecución y aislamiento

- [ ] 4.1 Ejecutar primero `docker compose exec app node --import tsx --test tests/seguridad-graphql.test.ts` con los casos nuevos. Registrar resultados originales por CA y rol, código de salida y limpieza.
- [ ] 4.2 Clasificar resultados inesperados. Separar infraestructura, datos y sesión de fallos de contrato. Ante incumplimiento real documentar y detenerse antes de modificar producción.
- [ ] 4.3 Comparar inventarios antes y después, verificar ausencia de residuos y conservación de datos ajenos. Revisar cierre ante aserciones fallidas y respuestas parciales. Repetir en serie y comprobar que los otros bloques siguen pasando.

## 5. Verificación final y evidencia

- [ ] 5.1 Ejecutar `docker compose exec app node --import tsx --test tests/seguridad-graphql.test.ts`.
- [ ] 5.2 Ejecutar `docker compose exec app npm run test:seguridad`.
- [ ] 5.3 Ejecutar `docker compose exec app npm test` antes de marcar tareas.
- [ ] 5.4 Ejecutar `docker compose exec app npm run check:security` y comprobar el cierre en ✔.
- [ ] 5.5 Ejecutar `docker compose exec app npm run typecheck`.
- [ ] 5.6 Registrar totales, omisiones, códigos de salida y evidencia de aislamiento sin secretos. Revisar el diff. Con verde inicial aprobado registrar solo el commit de regresión tras la spec, sin rojo artificial, protecciones desactivadas, ajustes para forzar éxito ni feat vacío.
