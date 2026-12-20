# CA-5 · Regresión de tablas temporales

## Evidencia Docker comunicada por un integrante del equipo sobre `cce2ce1`

Ambos Compose funcionaron simultáneamente. El integrante comprobó el aislamiento
de red, volumen y base, y confirmó que los datos habituales quedaron intactos.
Reset, seed y `test:db` pasaron. Vitest aprobó 486/486 pruebas.

`npm test` registró 14 fallos PostgreSQL `42501` en los fixtures de
`cola-barra-listado`, `gestion-pedidos-filtros` y `gestion-pedidos-limites`.
Estos fixtures usan `CREATE TEMP TABLE ... ON COMMIT DROP`. La revisión humana
identificó que `docker/testing/preparar.sql` revoca los privilegios de PUBLIC
en `origen_test` y solo concede CONNECT a `origen_test_app`.

## Fase roja

Con las variables `DB_*` eliminadas, ejecutar
`npm run test:vitest -- tests/vitest/base-testing-privileges.vitest.test.ts`.
Se espera que falte TEMPORARY en la lista de permisos.

La integración de CA-5 consulta los privilegios efectivos en modo de solo
lectura. Exige TEMPORARY en origen_test y conserva los controles de
aislamiento previamente aprobados sobre otras bases. En esta fase no se
ejecutaron Docker ni PostgreSQL.

Revisión humana: se detectó que una aserción adicional endurecía la excepción previamente documentada para la base de mantenimiento postgres. Se retiró esa aserción antes de confirmar el commit rojo. La regresión exige TEMPORARY en origen_test y conserva los controles de aislamiento aprobados sobre otras bases.