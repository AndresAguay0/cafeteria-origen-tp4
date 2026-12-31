# Playwright E2E — Validación local final

Fecha: 21/12/2026.
Responsable: Ailén Villalba, integrante E.

## Contexto

- Especificación aprobada: PR #145.
- Implementación integrada: PR #164.
- Commit de integración en dev: e1b4466.
- Validación sobre la rama de implementación: 3fa198e.
- Frontend de carrito integrado mediante PR #156.

## Entorno

- Windows con Git Bash.
- Node.js 22.23.3.
- npm 12.2.0.
- PostgreSQL 16.16.
- Playwright 1.66.1.
- Chromium 161.0.8219.4.
- Base exclusiva: origen_test.
- Rol limitado: origen_test_app.

No se utilizaron credenciales de desarrollo ni producción.
Las credenciales de testing se proporcionaron mediante
variables de entorno.

## Resultados

| Comprobación | Resultado | Salida |
| --- | --- | --- |
| test:db en solo lectura | 1/1 | 0 |
| test:db con reset y seed | CA-5 y seis subtests aprobados | 0 |
| E2E cliente CA-11 | Aprobado | 0 |
| E2E barista CA-12 | Aprobado | 0 |
| E2E ambos recorridos | Aprobado | 0 |
| E2E orden inverso | Aprobado | 0 |
| Vitest con dos workers | 846/846 | 0 |
| Node funcional | 307/308 | 1 |
| Seguridad | 187/188 | 1 |
| Checklist de seguridad | 37/37 críticos | 0 |
| Typecheck | Aprobado | 0 |
| Codegen check | Aprobado | 0 |
| OpenSpec estricto | Aprobado | 0 |

## Incidencias

La primera regresión funcional obtuvo 306/308 debido
al fallo conocido del ping de Windows y a un pedido
abierto en la base de testing.

Se ejecutó el mecanismo autorizado de reset y seed,
se comprobó la ausencia de pedidos y se repitió la
regresión. El resultado fue 307/308, conservando
únicamente el fallo preexistente CA-22 de
tests/administracion.test.ts.

La batería de seguridad presentó un fallo de carga
en tests/seguridad-limites-consulta.test.ts: el extractor
de documentos GraphQL del PR #163 rechaza CrearPedido
tras la integración del frontend del PR #156.

La incompatibilidad fue comunicada al equipo.
No se modificaron las pruebas ni las guardas para
obtener resultados positivos.

## Aislamiento y cierre

Se verificaron la identidad de la base, los privilegios,
la exclusión entre participantes, el servidor propio
y la terminación de los procesos supervisados.

La reserva local se habilitó temporalmente para los
recorridos autorizados y se restauró al finalizar.

No se incorporaron credenciales ni la reserva local
habilitada al repositorio.

La comprobación de cierre con Chromium real corresponde
a ejecuciones exitosas. La cobertura de fallos del árbol
de procesos se documentó separadamente mediante pruebas
aisladas y procesos señuelo.

## Pendientes

- Repetir la batería de seguridad tras la corrección
  coordinada con el equipo.
- Completar las comprobaciones de regresión restantes.
- Validar Docker en un entorno compatible.
- Completar la documentación de instalación y ejecución.
- Cerrar y archivar OpenSpec tras la revisión humana.

La implementación y los recorridos E2E reales fueron
validados localmente. No se declara cerrado el cambio
completo mientras existan verificaciones pendientes.
