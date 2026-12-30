# Inicio de RED para retirada-rest

`feat/retirada-rest` parte del merge del PR #307 en `origin/dev`, `fbd9022d249ee0526914eb4aaf28bb7cc4324097`. Su segundo padre es `bf2ac3507d501a7c9e904e5c1668bba614fe03fc`, el commit de la especificación. La tarea 1.1 registra la conformidad indicada por el usuario. La evidencia del merge proviene de Git local tras actualizar el remoto. La vista de revisiones de GitHub no estuvo accesible.

## Servidor

- CA-29 reprodujo el RED para las 26 combinaciones de método y ruta del diseño con cada agente. Las 52 solicitudes tuvieron un resultado distinto del 404 JSON esperado. Los intentos de SQL se detuvieron en la guarda y devolvieron 500. Las rutas protegidas devolvieron 401 al agente anónimo. Con sesión ADMIN y token propios, `yo` y diagnóstico devolvieron 200 y la llamada a `ping` quedó interceptada. `logout` siguió emitiendo una cookie de cierre. Express conservaba los siete montajes heredados.
- `imagenes-ruta` CA-12 reprodujo 401 para el nombre anterior con agente anónimo y confirmó 404 con ADMIN. Pasaron CA-1 a CA-11, incluidos los dos lados del límite de 700 KiB, el destino confinado de la subida, los rechazos de origen, rol y token y la ausencia de llamadas de escritura en los rechazos comprobados.
- Pasaron CA-2 y CA-24 para salud, el 404 JSON y el alcance del límite GraphQL. En sesión CA-31 se obtuvo el token por GraphQL para dos sesiones, se rechazó el token cruzado y se aceptó el propio con escritura simulada. CA-32 confirmó los dos 404 del token REST anterior.

## Frontend

- CA-30 reutiliza R1 y R2 del pendiente C.1 de `cliente-graphql`. R1 falló porque `app.js` y `admin.js` también referencian `fetch`. R2 falló por `API` y `api` en ambos scripts y por `postJSON`, `putJSON` y `patchJSON` en `admin.js`.
- Pasaron las comprobaciones de documentos nombrados, variables y destinos del cliente existente, R3 a R6 y las suites DOM seleccionadas. La suite de imágenes del panel conserva la obtención previa del token y el rechazo del resultado si cambia la sesión (sesión CA-30).

## Ejecución y alcance

Con Node 22.23.3 y Vitest 5.0.5, la selección dio **6 fallos esperados y 288 pruebas aprobadas** en 15 archivos, con salida 1. También pasaron `npm run typecheck`, `openspec validate retirada-rest --strict` y la comprobación de whitespace para el diff y los archivos nuevos.

La guarda `scripts/vitest-pg-guard.ts` se cargó desde la configuración del repositorio. El preflight de la suite comprobó que el pool de la aplicación usaba el constructor protegido, y la suite de la guarda verificó por separado el bloqueo del transporte. Las sesiones se crearon en memoria y se limpiaron al cerrar Apollo. Las llamadas de subida a `mkdirSync` y `writeFileSync` se sustituyeron por dobles, igual que `spawn` para conectividad.

Esbuild recibió acceso denegado al cargar la configuración dentro del sandbox. El cargador alternativo tampoco pudo cargarla porque requiere `__dirname`. La corrida válida usó la configuración original con autorización de ejecución. `npm test` quedó fuera de la selección porque delega al perfil funcional con PostgreSQL. Tampoco se ejecutaron Docker, las baterías contra PostgreSQL real ni los hooks de las suites Node de imágenes y servidor. Las comprobaciones aisladas validan los argumentos y efectos simulados de la subida. La persistencia real en disco queda fuera de esta fase.

Selección exacta ejecutada desde el worktree

```powershell
$seleccionRed = @(
  'tests/vitest/retirada-rest-servidor.vitest.test.ts',
  'tests/vitest/retirada-rest-frontend.vitest.test.ts',
  'tests/vitest/reserva-pg-guard.vitest.test.ts',
  'tests/vitest/cliente-graphql-admin.vitest.test.ts',
  'tests/vitest/cliente-graphql-imagenes.vitest.test.ts',
  'tests/vitest/transporte-documentos-frontend.vitest.test.ts',
  'tests/vitest/documentos-pedidos-frontend.vitest.test.ts',
  'tests/vitest/frontend-admin-imagenes.dom.vitest.test.ts',
  'tests/vitest/frontend-sesion-inicio.dom.vitest.test.ts',
  'tests/vitest/frontend-sesion-cierre.dom.vitest.test.ts',
  'tests/vitest/frontend-sesion-roles.dom.vitest.test.ts',
  'tests/vitest/frontend-sesion-concurrencia.dom.vitest.test.ts',
  'tests/vitest/frontend-catalogo-consulta.dom.vitest.test.ts',
  'tests/vitest/frontend-catalogo-interacciones.dom.vitest.test.ts',
  'tests/vitest/frontend-resenas-consulta.dom.vitest.test.ts'
)
node node_modules/vitest/vitest.mjs run @seleccionRed --reporter=dot
```
