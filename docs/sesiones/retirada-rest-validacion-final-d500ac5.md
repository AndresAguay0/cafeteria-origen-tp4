# Retirada REST · Validación final del 31/12/2026

## Alcance, revisión y conformidades

- Revisión de código acreditada: `d500ac537ead57c739fa01fb0d597d08ccfea45e` (`feat/retirada-rest`). La especificación y su matriz fueron aprobadas en [PR #307](https://github.com/AndresAguay0/cafeteria-origen-tp4/pull/307), integradas por `fbd9022`. Se conserva la protección de la decisión 45 contra la exposición de contraseñas y hashes. El PR de implementación está pendiente de apertura/revisión.
- El 31/12/2026 E informó que Valentina (D, frontend) confirmó su conformidad con R1/R2, las selecciones afectadas y los perfiles utilizados. E registra su conformidad de testing con las selecciones y perfiles aquí detallados. Las conformidades de A y C para el piloto, la de D para los tres tramos funcionales Docker y la conformidad del equipo para las selecciones de seguridad y CA-31 se registraron por E en las referencias de sus respectivas constancias operativas. No se trasladan autorizaciones a nuevas revisiones ni se extiende su vigencia.
- Únicos registros REST conservados: `GET /api/salud` y `POST /api/admin/imagenes`; se conserva el manejo HTTP implícito de Express, el 404 JSON común, los estáticos, `/uploads`, las sesiones, las protecciones y el SDL. El diff de `src/graphql/schema.graphql` entre `fbd9022` y `d500ac5` se verificó vacío.
- R1/R2: la única capa de transporte del navegador es `graphql.js`, con su excepción de subida protegida de imágenes. Las [regresiones RED de servidor/frontend](retirada-rest-red.md) y su GREEN de 294/294, más 702 complementarias, conservaron R3–R6 y los dobles DOM. La suite `retirada-rest-frontend.vitest.test.ts` forma parte de la corrida Vitest final.

## Resultados por perfil

| Selección y comando | Perfil y resultado |
| --- | --- |
| CA-6 a CA-8 de integración de runners: `npm test` | PostgreSQL 16 nativo privado de Ubuntu WSL2, namespace `origen-testing`, destino `origen_test` y rol `origen_test_app` en puerto privado 55432. Node: 302/302; Vitest: 2257/2257 en 138 archivos. Salida y captura 0. Registro local sin marcas y sin conexiones TCP establecidas al cierre. No se usó Docker en esta ejecución. |
| CA-5, piloto reservado funcional: `node --import tsx scripts/testing/entrada-piloto-docker.ts <autoridad> <registro> --pedidos-ca19-ca20` | Docker Desktop WSL2, revisión final, CA-19/20 (máximo vigente, omisiones y rechazo de 21 según la selección). Salida 0 y reserva liberada. |
| CA-5, complemento Node del perfil Docker: `npm run test:node:docker` | Proyecto exclusivo `origen-testing-ca5-d500ac5-20261231082207`, PostgreSQL dedicado sin publicar puertos y comprobación de privilegios de solo lectura. Node 302/302, sin fallos, cancelados ni omitidos. Se usó el complemento separado del piloto, con la imagen de pruebas de la revisión acreditada; cierre del proyecto privado. Se conservó el volumen de pruebas, no se acredita borrado de todos sus datos. |
| CA-5, Vitest Docker aislado: `npm run test:vitest` | Misma imagen de pruebas, sin red ni montajes de la base: 2257/2257 en 138 archivos. Salida 0. |
| `npm run test:seguridad` | Perfil privado `docker-desktop-wsl2-default`. Cinco selecciones reservadas aprobadas y liberadas; complemento histórico de 17 archivos, salida 0 y cierre confirmado. Salida y captura globales 0, registro de reservas vacío. Detalle por criterio debajo. |
| CA-31 independiente de imágenes | `entrada-piloto-docker.ts`, selección propia del cambio `migracion-csrf-token-graphql`, constancia específica de `d500ac5`. Admitida, resultado CA-31 aprobado, salida y captura 0, cierre liberado y sin marcas. |
| `docker compose up -d --build --wait` | Compose habitual, imagen de app reconstruida, app recreada y app/db healthy. Manifest de imagen `sha256:7cef9d5beb7810a31287f4702f1bf3784ba81bb10e799b0dafa4212bbecf9ec9`. No se usó el destino habitual para las baterías que escriben. |
| `docker compose exec -T app npm run check:security` | Sobre el Compose reconstruido: 39/39 controles críticos cubiertos. AUTH-13 (credenciales de ejemplo) y CFG-05 (usuario del contenedor) son dos controles recomendados pendientes preexistentes, no nuevos requisitos de retirada. El checklist es análisis estático, no reemplaza las pruebas reales. |
| Playwright CA-11/12, `npm run test:e2e` | Evidencia previa de `0dd20ccd38f15d79b4032d90b0be8a4165fbb39f`, Windows Chromium y PostgreSQL privado 55433: cliente y barra aprobados, reset/seed previo a cada recorrido, salida 0 y cierre confirmado. [Registro y huellas originales](retirada-rest-playwright-0dd20cc.md). Reutilizada según 5.3; el diff `0dd20cc..d500ac5 -- src scripts/e2e tests/e2e package.json package-lock.json` está vacío. No se declara una nueva corrida E2E en `d500ac5`. |
| Verificaciones estáticas | E informó `typecheck` y `codegen:check` aprobados sobre `d500ac5`; también `git diff --check`. El informe de la sesión GREEN de `d500ac5` registra OpenSpec estricto, typecheck y diff sin errores. El cierre documental vuelve a comprobar OpenSpec y el diff antes del PR. |

Las suites de administración de productos CA-21 y reportes CA-12 están incluidas en el inventario funcional aprobado. La corrida final completa acredita las suites que contienen esos faltantes, no se presenta como ejecución RED con PostgreSQL. Las aserciones y destinos concretos están en la [matriz funcional](retirada-rest-red-funcional-limpieza.md#matriz-funcional-por-caso) y su [GREEN](retirada-rest-green-funcional-limpieza.md#cobertura-funcional).

## Seguridad por selección

| Archivo y bloque | Criterios aprobados | Cierre |
| --- | --- | --- |
| `tests/seguridad.test.ts` · sesión | CA-66, CA-67, CA-70, CA-71 | Liberada |
| `tests/seguridad.test.ts` · validación de entrada | CA-73, CA-74 | Liberada |
| `tests/seguridad.test.ts` · administración | CA-75, CA-76, diferenciados | Liberada |
| `tests/seguridad-sesion-cookies.test.ts` · cookies | CA-1, CA-2, CA-3 | Liberada |
| `tests/seguridad-graphql.test.ts` · falla 30 | CA-24/25/27/28 y CA-26/29 por MOZO, BARISTA y ADMIN; 10 escenarios y dos registros padre | Liberada |
| `scripts/testing/runner-seguridad.ts` · complemento histórico | Los 17 archivos del inventario aprobado. Salida 0; el resumen agregado no expone un total individual de casos por archivo. | Confirmado |
| `tests/reservados/seguridad-csrf-ca31.test.ts` · selección independiente | CA-31 de imágenes | Liberada |

La [matriz de fallas y equivalencias](retirada-rest-red-seguridad.md#correcciones-de-la-consigna), su [GREEN](retirada-rest-green-seguridad.md) y la [conciliación del complemento histórico](retirada-rest-complemento-seguridad.md) identifican por caso los contratos GraphQL vigentes, las aserciones conservadas y las extinciones REST justificadas por la spec. CA-72 pierde únicamente el doble intento REST; CA-75/76 conservan ambos rechazos, calibración y cero invocaciones al ejecutor. La retirada del diagnóstico conserva el 404, la ausencia de datos y de efectos, incluso con ADMIN. Se mantiene el mapa histórico de fallas 1–32 y no se atribuyen automáticamente acreditaciones de otros cambios o revisiones.

## Secuencia de correcciones y fallos previos

- Se conservan los [RED de servidor/frontend](retirada-rest-red.md), [funcional/limpieza](retirada-rest-red-funcional-limpieza.md), [seguridad/checklist](retirada-rest-red-seguridad.md) y [composición](retirada-rest-red-composicion.md). Las matrices se prepararon antes de sus GREEN; los casos dependientes de PostgreSQL y de autorización no se ejecutaron como RED operativo cuando faltaban esas condiciones.
- `b5e0237` RED / `ec289e7` GREEN: el archivo de limpieza transaccional faltaba en el contexto de inclusión del piloto. La regresión pasó de un fallo esperado a 5/5.
- `26c6a008`: conservó 71 fuentes históricas verificadas contra sus SHA-256, en una fixture de Vitest, para las simulaciones de CA-31 sin depender de Git dentro de la imagen. Se conservaron los controles de fuente alterada; no constituye una acreditación del árbol operativo.
- `129f998` RED / `0235494` GREEN: CA-75/76 migrados a GraphQL, con conciliación de huellas TP4. Pasaron 13/13 Node de evidencia, 9/9 focalizadas Vitest y 50/50 de integración/falla 30 con Docker aislado.
- La batería histórica de seguridad anterior no confirmó el cierre. E registró la recuperación supervisada y autorizada: reserva liberada y recursos ajenos preservados. El inventario tenía referencias a rutas antiguas.
- `933fe17` RED / `758c578` GREEN: nueva regresión detectó 62 referencias REST obsoletas. Se conciliaron los contratos históricos, conservando los 17 archivos. Informe de Codex: 98 Vitest, 32 casos Node en memoria y siete comprobaciones HTTP aisladas aprobadas. La acreditación operativa corresponde a la corrida final, no a esta simulación.
- `71821c5` RED / `d500ac5` GREEN: conciliación del grafo propio de CA-31; revisión de 71 fuentes, 16 huellas propias actualizadas y 67 huellas TP4 verificadas; conservación de la fixture y de las huellas históricas. Informe de Codex: 52/52 pruebas aisladas, typecheck y OpenSpec estricto; alteraciones transitivas rechazadas antes de instalar la guarda. CA-31 y la batería posterior acreditan la revisión final.
- Los fallos previos de WSL2 se conservan en [su registro de recuperación](retirada-rest-recuperacion-historico-wsl2-f069bd6.md). Los reintentos finales incluyeron un rechazo de autenticación PostgreSQL (28P01) y un error de permisos al crear un temporal de Vitest en el checkout custodiado. E comprobó la identidad efectiva de conexión, corrigió la entrada de credenciales y los permisos del directorio de pruebas, sin editar fuentes ni datos. La ejecución final de `npm test` terminó con salida 0, registro vacío y sin conexiones establecidas. Los timeouts aislados de WSL sobre el filesystem montado se contrastaron con Docker y el checkout nativo; no se ampliaron los tiempos de las aserciones para dar un verde artificial.

## Evidencias bajo custodia de E

Los siguientes nombres, ubicaciones y SHA-256 provienen de las salidas de consola entregadas por E. Son huellas reportadas de los originales, no archivos de log incorporados a Git. Las constancias privadas, credenciales y marcas no forman parte del PR.

| Ubicación del original | SHA-256 |
| --- | --- |
| `/var/lib/origen-testing/reintento-final-d500ac5.IcW554/npm-test.log` | `4a2cf8ed32387f0876df2f685078e2d4a0ab345f4c7576d410a14b37b10936f3` |
| `~/ca5-d500ac5-Sef0Of/piloto.log` | `f1a6993e626b0d08e51e71dda706cf298b03f355a44230abc2323a2375d861f5` |
| `~/ca5-d500ac5-Sef0Of/node.log` | `2580d3179b468167cdc445e91e66144e368db8ad5a33f195cf75da6212916db7` |
| `~/ca5-d500ac5-Sef0Of/vitest.log` | `c89e8a4d23589693dcd0e2eb1b995dee813502922de3fb1f12eb7fd3a7c44b3f` |
| `~/.local/state/origen/constancias-seguridad-d500ac5-BKnY0T/seguridad.log` | `156d5b9f552219e7e285fc4a80de99185fd3e8c348d1eb3b0ad235283dc89598` |
| `~/.local/state/origen/constancia-ca31-d500ac5-mc6V86/ca31.log` | `d927c46ed75e4a4122103b4cbb4d6ffa52580271446fec49a960752afc0db7f0` |
| `~/compose-d500ac5-YZcTjB/compose.log` | `fe2beaa68107e23b9bfa17bbee2256cd1a6557c299f080f2533114536703ec3d` |
| `~/compose-d500ac5-YZcTjB/checklist.log` | `07fcd9103da8ed47c3f22dc73ea904ce5e3bc48909b6a5dab08d5ad2cbf9aabf` |

Los registros previos se conservan como historia. Queda pendiente el PR de implementación, su revisión y la integración autorizada; no se afirma que el cambio ya esté incorporado a `dev`. La tarea 5.4 queda abierta hasta incorporar esa referencia. Los pendientes históricos de otros cambios no se cierran por arrastre.
