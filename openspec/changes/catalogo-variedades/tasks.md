# Tareas de catálogo de variedades

## 1. Preparación y aprobación

- [x] 1.1 Obtener y registrar la aprobación del equipo para los cinco criterios, incluida la decisión propuesta en CA-5, antes de escribir pruebas o implementar. Identificar la revisión aprobada como etapa `spec:`.
- [x] 1.2 Confirmar la separación entre Vitest sin PostgreSQL y la integración con base dedicada. Registrar las garantías de la decisión 56, reserva y limpieza del README antes de cualquier escritura. Si faltan, dejar pendientes las ejecuciones afectadas.

## 2. RED — pruebas de aceptación

Crear al menos una prueba por criterio con su identificador CA-N en el nombre. Usar el servidor Apollo con el SDL y los resolvers reales. Mantener activas las protecciones de Vitest y restaurar dobles y recursos al terminar.

- [x] 2.1 CA-1. Comprobar en integración aislada los cuatro productos del escenario, la exclusión del valor nulo, la ausencia de duplicados, la inclusión de Colombia y las notas exactas. En Vitest usar un doble tipado con orden controlado para detectar si el resolver reordena.
- [x] 2.2 CA-2. Simular que el servicio entrega una lista vacía y exigir `data.variedades` igual a `[]` sin errores.
- [x] 2.3 CA-3. Comparar las respuestas sin sesión y con CLIENTE, MOZO, BARISTA y ADMIN. Exigir el mismo contenido y orden sin errores.
- [x] 2.4 CA-4. Ejecutar una sola vez el documento de `ConsultarProductosAdmin` del diseño con sesión ADMIN y límite 50. Comprobar los tres productos activos y las dos variedades en una respuesta sin errores.
- [x] 2.5 CA-5. En Vitest devolver desde un doble de `catalogo.variedades()` un nombre válido y otro desconocido, sin persistirlos. Para cada selección verificar la invocación del doble, `data: null` y el error exacto con `INTERNAL_SERVER_ERROR` y «Error interno.». Descartar filtraciones de valores internos, SQL o trazas en toda la respuesta.
- [x] 2.6 Ejecutar las pruebas focalizadas y registrar la evidencia de `test: catalogo-variedades (rojo)`. Distinguir fallos del contrato de problemas de entorno. Conservar toda regresión que ya pase.

### Evidencia de preparación y RED

- CA-1 a CA-5 aprobados por el equipo e integrados en `dev` mediante el PR #180 (revisión `05cf971`, etapa `spec: catalogo-variedades`).
- Vitest usa el guard de PostgreSQL y la restauración de estado configurados en `vitest.config.ts`. La integración dedicada usa `docker-compose.test.yml` y `npm run test:db`, con comprobación de privilegios y activación explícita para reset y seed.
- Bloqueo PostgreSQL (1.2 y parte de 2.1). `docker compose -f docker-compose.test.yml ps` no pudo resolver la configuración requerida de testing. La reserva en `scripts/e2e/reserva.ts` está sin asignar. No se acreditaron la identidad efectiva, los privilegios, la reserva exclusiva ni las condiciones de limpieza para escritura. Quedan pendientes el escenario de cuatro productos de CA-1 en PostgreSQL y las corridas integrales que escriben, incluido `npm test`. No se abrió una conexión a la base ni se ejecutaron escrituras.
- RED focalizado en `tests/vitest/catalogo-variedades.vitest.test.ts`. Seis casos fallan por la ausencia de `Query.variedades`. CA-1 comprueba el orden del doble y las notas. CA-2 y CA-3 reciben el error del campo no nulo en vez de los datos esperados. CA-4 invoca el servicio de productos con límite 50 y falla al resolver variedades. En ambas selecciones de CA-5 la respuesta ya coincide con el error saneado, pero el doble registra cero llamadas.
- Regresiones verdes. 64 pruebas existentes de `frontend-admin-productos.dom.vitest.test.ts`, `base-testing-entornos.vitest.test.ts` y `base-testing-compose.vitest.test.ts`. `npm run typecheck` pasó.

## 3. GREEN — resolver tipado

- [x] 3.1 CA-1 a CA-4. Registrar el resolver público con los tipos generados. Mapear una llamada a `catalogo.variedades()` mediante `NOTAS_ORIGEN`, preservando orden, filtros y contrato REST. Comprobar los cuatro criterios y el tipado estricto.
- [x] 3.2 CA-5. Comprobar cada clave propia antes de indexar y dejar que `formatError` sanee la inconsistencia. Reejecutar CA-1 a CA-5 sin alterar las pruebas para hacerlas pasar y registrar la evidencia de `feat: catalogo-variedades (verde)`.

### Evidencia de GREEN sin PostgreSQL

- El resolver público llama una vez a `catalogo.variedades()` y devuelve objetos del tipo generado `Variedad` en el orden del servicio. La guarda comprueba claves propias de `NOTAS_ORIGEN` antes de acceder a la descripción.
- Pasaron los seis casos del catálogo y las 64 regresiones focalizadas. En ambas selecciones de CA-5 la prueba confirmó una llamada al servicio y la respuesta saneada `INTERNAL_SERVER_ERROR` con «Error interno.». Pasaron `npm run typecheck`, `npm run codegen:check`, `openspec validate catalogo-variedades --strict` y `git diff --check`.
- `npm run test:vitest` obtuvo 1189 de 1200 pruebas aprobadas (59 de 61 archivos) y terminó con dos errores de workers de Windows (código 3221226505) en las suites `ca-6-8-runner-aggregation` y `ca-10-state-restoration`. La repetición con `--maxWorkers=2` obtuvo el mismo resultado.
- La verificación posterior en Docker Linux usó la revisión `16ee512`. Vitest aprobó 1200/1200 pruebas y 61/61 archivos, con código de salida `0`. Se ejecutaron y aprobaron los 8/8 casos de `ca-6-8-runner-aggregation` y los 3/3 de `ca-10-state-restoration`. El contenedor se ejecutó sin red y con el guard de PostgreSQL activo. Los cierres observados en Windows no se reprodujeron en Linux. Su causa exacta sigue sin determinarse.
- Siguen pendientes el escenario de CA-1 con los cuatro productos en PostgreSQL y las comprobaciones integrales que lo incluyen. La reserva continúa sin asignar y no hubo escrituras.

### Coordinación con E — 2026-12-21

- Se acordó conservar la implementación y las pruebas aisladas aprobadas.
- Permanecen pendientes las verificaciones con PostgreSQL real y la regresión integral hasta completar la migración de tests funcionales y definir el procedimiento de reserva exclusiva.
- Evidencia aislada conservada: seis casos de aceptación aprobados, 64 regresiones focalizadas aprobadas, Vitest en Docker Linux con 1200/1200 pruebas y 61/61 archivos aprobados, `npm run typecheck` y `npm run codegen:check` aprobados, y OpenSpec strict válido.
- CA-1 integral y las tareas que dependen de PostgreSQL siguen pendientes. Esta coordinación no completa tareas parcialmente verificadas.

### Evidencia posterior del piloto reservado de CA-1

- El integrante E acreditó el piloto autorizado en una instancia privada y descartable de PostgreSQL, con reserva exclusiva y limpieza individual por propiedad. CA-1 quedó en verde como regresión de integración, con salida `0`. Se confirmó el descarte de los recursos privados, el registro de reservas vacío y la conservación de los recursos ajenos. El piloto se ejecutó sin reset ni seed. Los dos intentos anteriores aprobaron el caso funcional y quedaron retenidos por falta de confirmación del drenaje. [Evidencia registrada en `36936d4`](../../../USO-DE-IA.md#2026-12-22--integrante-e-ailén-villalba--validación-operativa-y-cierre-del-piloto-de-reserva-exclusiva).
- La decisión 56 y las condiciones de reserva y limpieza quedaron acreditadas para ese piloto. La corrida aislada de `5f7aedd` confirmó la separación de Vitest respecto de PostgreSQL. Toda nueva ejecución con PostgreSQL requiere autorización para su destino y selección, además de acreditar identidad, privilegios, reserva y limpieza antes de escribir. [Procedimiento del piloto reservado](../../../docs/base-testing.md#piloto-reservado-de-catálogo-en-ubuntu-wsl-2).
- El PR #196 conservó el caso y sus aserciones e incorporó el transporte PostgreSQL compartido en `caso-piloto-catalogo.ts`. Ese cambio motivó la revalidación de CA-1 sobre `5f7aedd` mediante el perfil reservado de catálogo. La evidencia del piloto anterior conserva su alcance.

## 4. Regresiones funcionales y de seguridad

- [ ] 4.1 Ejecutar `npm run test:vitest` y comprobar las regresiones del panel. En el entorno aislado habilitado ejecutar `npm test`. Verificar catálogo GraphQL y autorización. La integración explícita de CA-1 ya está acreditada sobre `5f7aedd` y, conforme al acuerdo con E, no requiere una repetición individual.
- [ ] 4.2 Ejecutar `npm run test:seguridad` con las mismas garantías de aislamiento y `npm run check:security`. Registrar los resultados y comprobar que el checklist termina en ✔.

## 5. Verificaciones finales

- [x] 5.1 Comprobar que `npm run typecheck` y `npm run codegen:check` terminan sin errores y que se conservan SDL, tipos generados, servicio, PostgreSQL, dependencias y frontend.
- [ ] 5.2 Ejecutar `openspec validate catalogo-variedades --strict` y `git diff --check`. Revisar el alcance del cambio y presentar al equipo la evidencia por criterio, el acceso público, el saneamiento de errores y cualquier verificación pendiente.

### Primera etapa de verificaciones aisladas en `5f7aedd`

- `npm run test:vitest` terminó con salida `0`, con 1820/1820 pruebas y 97/97 archivos aprobados, sin fallos ni omisiones. Se usó una imagen de `5f7aedd` en Docker Linux con Node `22.24.0`, red deshabilitada y las guardas de PostgreSQL activas para `Pool` y `Client`.
- Catálogo de variedades aprobó 6/6 casos en 1 archivo, incluidas ambas selecciones de CA-5. El panel administrativo aprobó 197/197 pruebas en 12 archivos. La reserva exclusiva y la adopción de pedidos aprobaron 590/590 regresiones aisladas en 35 archivos.
- La primera corrida salió con código `1`, con 1811 pruebas y 94 archivos aprobados, nueve fallos en tres archivos y ninguna omisión. El Dockerfile de aplicación omitía el manifiesto `docker-compose.reserva-piloto.yml` y las recetas Docker que leen las suites del piloto. La repetición usó la misma imagen y montó esos archivos de `5f7aedd` en solo lectura, sin modificar código ni pruebas.
- `npm run typecheck`, `npm run codegen:check`, `openspec validate catalogo-variedades --strict` y `git diff --check` terminaron con salida `0`. `npm run check:security` también salió con `0` y terminó con ✔ en los 37 controles críticos, con tres recomendaciones pendientes. Se verificó que el checklist solo lee archivos y emite el informe por consola. Se ejecutó sin red y con el sistema de archivos de la imagen en solo lectura.
- La revisión de alcance confirmó la conservación del SDL, los tipos generados, el servicio de catálogo, el contrato y el esquema de PostgreSQL, las dependencias y el comportamiento del frontend. La operación `ConsultarProductosAdmin` conserva su selección tras pasar a una constante. Los cambios del proveedor y el transporte corresponden a la infraestructura de testing.
- La etapa fue aislada y la evidencia se conservó fuera del repositorio. Al finalizar esta etapa quedaban pendientes la revalidación reservada de CA-1 en `5f7aedd`, `npm test`, `npm run test:seguridad`, la comprobación dirigida del contrato REST de variedades y el cierre de la evidencia por criterio. Los resultados aislados cubren parte de 4.1, 4.2 y 5.2.

### Revalidación operativa de CA-1 — 2026-12-23

- El integrante E autorizó y confirmó la revalidación de `CA-1: devuelve variedades distintas con descripción` con PostgreSQL real sobre `5f7aedd3141552987fb88f3497cfe161611facd2`, que integra los PR #195 y #196. El caso terminó con salida `0` usando el transporte PostgreSQL compartido. E recibió las salidas originales para documentar la evidencia de infraestructura.
- El recorrido usó Ubuntu WSL 2, Docker Desktop, Node `22.24.0` y npm `10.9.9`, en una copia independiente del repositorio sobre ext4 y con una constancia de custodia específica con permisos `0600`.
- El inventario de las `03:19:18 UTC` y el de las `03:25:12 UTC` confirmaron que se conservaron los mismos 6 contenedores, 5 redes y 15 volúmenes preexistentes. Los contenedores habituales de aplicación y PostgreSQL siguieron activos y saludables. El registro persistente de reservas terminó vacío y la copia del repositorio conservó la revisión exacta y el árbol limpio. El recorrido se limitó a CA-1, sin reset, seed ni baterías generales.
- La revalidación acredita los cuatro productos y el resultado completo de CA-1. Junto con el doble de orden controlado, acredita 2.1. Los seis casos aislados y el tipado estricto de la misma revisión acreditan 3.1 y 3.2 junto con este resultado operativo. La cobertura aislada de CA-5 conserva ambas selecciones y el error saneado. CA-1 queda registrado como regresión de integración en verde y se conserva el RED histórico de Vitest.
- Siguen pendientes 4.1, 4.2 y 5.2. Faltan `npm test`, `npm run test:seguridad`, la comprobación dirigida del contrato REST de variedades y el cierre de la evidencia por criterio. Las corridas con PostgreSQL quedan sujetas a las autorizaciones y garantías de aislamiento de sus propias selecciones.

### Acuerdo con E sobre la regresión integral — 2026-12-23

- El integrante E confirmó que las regresiones generales se coordinarán conjuntamente sobre una revisión común de `dev`, en un entorno autorizado, con condiciones de aislamiento y comandos acordados de antemano. Las especificaciones correspondientes compartirán la evidencia para evitar ejecuciones redundantes.
- `npm test` y `npm run test:seguridad` permanecen bloqueados. Durante la planificación se evaluará si la cobertura de la regresión integral acredita el contrato REST de variedades o si hace falta una comprobación dirigida adicional.
- La revalidación operativa de CA-1 ya está acreditada y el acuerdo no requiere repetir el piloto. Las tareas 4.1, 4.2 y 5.2 permanecen abiertas hasta completar sus verificaciones y registrar la evidencia correspondiente.

### Actualización del acuerdo con E — 2026-12-26

- E acordó retirar de 4.1 la comprobación de la respuesta de `GET /api/productos/variedades`. La consigna original (*TP Final · Cafetería Origen: de REST a GraphQL*, p. 2) dispone que las rutas REST de negocio se eliminen y que su funcionalidad pase a `POST /graphql`. Conserva la subida de imágenes y el healthcheck. La p. 10 exige migrar las pruebas funcionales del TP4 que sigan siendo aplicables y conservar la batería de seguridad migrada, además de cubrir las fallas nuevas. Por eso se retira únicamente la comprobación del formato REST transitorio de variedades. El retiro de rutas del código queda fuera de esta propuesta documental.
- **Regresión funcional.** E confirmó que se puede reutilizar el antecedente registrado en el [PR #236](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/236) (`91398fc`). `npm test` se ejecutó el 24/12 sobre `b774ed22867c847ae71c0d3fc7e54301b3f4c6e3` en Ubuntu WSL2 con PostgreSQL privado. Terminó con salida `0`, 304/304 pruebas de Node y 2025/2025 de Vitest en 115 archivos, con cierre confirmado. [Acreditación funcional](../../../docs/base-testing.md#acreditación-operativa-de-ca-6-a-ca-8-del-24122026).
- **Regresión de seguridad.** E acreditó el 26/12 la batería integral `npm run test:seguridad` sobre `a9d6c5bc6e5a76de603d1753f39608a459ec4859` ([PR #260](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/260)). La salida general fue `0`. Se aprobaron 12/12 casos TP4, 10/10 escenarios de falla 30 (12 registros al contar los dos padres) y los 20 archivos del complemento histórico. Se liberaron seis reservas y se confirmó el cierre. La acreditación se incorporó en el PR #261 (`f118016`). [Acreditación de seguridad](../../../docs/base-testing.md#acreditación-operativa-de-seguridad-del-26122026).
- Se realizará una última regresión general sobre una revisión común de `dev`, con el entorno, las selecciones y las garantías de aislamiento acordados con E. Se registrarán la revisión efectiva y los resultados de esa corrida. La revalidación operativa de CA-1 del 23/12 en `5f7aedd` ya está acreditada y E confirmó que no hace falta repetirla individualmente. Las tareas 4.1, 4.2 y 5.2 quedan abiertas para completar la regresión general y la revisión final de la evidencia.
