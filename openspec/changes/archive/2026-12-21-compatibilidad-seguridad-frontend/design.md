# Diseño de las regresiones

## Context

En e7b4094 el único cambio desde ecf30c4 es la propuesta REST de `imagenes-ruta`. La consolidada de `limites-consulta` termina en CA-15. El delta reproduce CA-10 literalmente porque comparte requisito con CA-11. Se conserva el único recorrido de CONSULTAS_PANEL con todos sus límites y aserciones.

## Goals / Non-Goals

Observar aceptación HTTP y ejecución GraphQL con entradas legítimas. Conservar las decisiones 9, 36, 38, 42, 49, 50 y 56 y todas las protecciones enumeradas en la propuesta. No evaluar autorización real, validación Zod real, persistencia, integridad de datos, invalidación de sesiones, cantidad u orden de consultas SQL ni funcionamiento de DataLoader mediante sustitutos. Los diez escenarios aprobados CA-24 a CA-29 de `verificacion-autorizacion-campos` quedan pendientes y bloqueados por la decisión 56.

Fuera de alcance quedan DOM, E2E, optimización SQL, migraciones, contraseñas reales, operaciones administrativas sin contrato definitivo y variantes condicionales de administración, cuentas o reseñas. El token CSRF de admin.js, la subida de imágenes y el cambio o retiro de rutas REST dependen de sus cambios propios. CA-20 solo cubre barra.

## Decisions

### Procedencia y detección de divergencias

Leer como texto desde src/public/js. Usar el analizador de TypeScript ya instalado en modo JS para localizar por archivo y nombre una única constante literal sin interpolaciones. Extraer su valor interpretado sin ejecutar código del navegador. Usar app.js (obtenerCatalogo), sesion.js (consulta, iniciarSesion, cerrarSesion) y barra.js (consultaBarra, mutacionBarra). Comprobar que la constante alimenta la llamada a consultar y cotejar las variables con el punto de invocación. Fallar ante ausencia, ambigüedad o construcción no reconocida.

Enviar el valor extraído sin reformatearlo. Comparar su AST GraphQL sin ubicaciones con la forma aprobada en los criterios y en frontend-catalogo, frontend-sesion y frontend-barra, incluidos nombres, tipos, argumentos, alias y selección completa. Revisar también la envoltura contra graphql.js al cambiar el cliente. Para CA-11 reemplazar la copia con estadoPendiente singular. Verificar la ruta pedidos → items → producto → nombre y los ocho campos por columna, que dan 2 × (1 + 50 × 8) = 802.

Para los cuatro documentos aún ausentes, mantener constantes de prueba identificadas por fuente (frontend-carrito-pedidos CA-12 y CA-21 y frontend-resenas, consulta y publicación de su diseño). Reproducir solo lo especificado. En cada ejecución buscar los nombres de operación en los literales de src/public/js y fallar ante una aparición sin vincular, incluso si coincide. Revisar en el PR de integración, pasar a extracción obligatoria y retirar la copia. Una divergencia requiere revisión contractual.

### Transporte y evidencia

Reutilizar node:test, node:assert/strict, Supertest, appDePrueba(), enviar() y crearApp. Mantener el SDL leído de src/graphql/schema.graphql, Express, su parser, el montaje HTTP, Apollo, contexto, reglas de profundidad y alias, plugin de costo y formateador reales. Usar únicamente los sustitutos necesarios por caso, objetos planos completos para resolución anidada por defecto y listas representativas. Sin acceso a servicios ni repositorios desde los sustitutos. Generar credenciales efímeras sintéticas sin registrarlas. Sustituir login antes de que pueda intervenir su contador.

Ampliar el tipo plano de variables con objetos y listas JSON recursivos tipados, sin any. Para estas solicitudes serializar una sola vez `JSON.stringify({ query: operacion, variables })`, medir con Buffer.byteLength en UTF-8 y enviar esa misma cadena mediante send con Content-Type application/json, sin operationName ni segunda serialización. Contrastar en CA-17 y cada CA-19 con Content-Length de la petición emitida y registrar los bytes frente a 102400. Usar 20 IDs distintos desde "2147483628" hasta "2147483647" y 100 letras sin espacios para cliente como datos de ejemplo, sin imponer unicidad ni reglas adicionales. En CA-19 contar por iteración Unicode y medir por separado el texto escapado sin delimitadores. Evitar repetir validaciones funcionales.

Comparar status 200, ausencia de la clave errors incluso con datos parciales y data completa con el resultado esperado. Registrar por solicitud campo, alias por info.path.key, info.variableValues y argumentos coercionados, incluidos valores predeterminados del SDL. Comparar el conjunto exacto de llamadas sin depender del orden de ejecución de las columnas. Para yo exigir la clave con valor null y la llamada efectiva. No usar cookies para seguimiento ni sesión anónima.

### Aislamiento durante todo el proceso

El archivo importa estáticamente app y crearApp desde src/app.ts. La exportación predeterminada ejecuta crearApp() al importar. Las rutas REST y los resolvers arrastran servicios y src/db.ts, que construye un Pool de pg, registra un manejador de error y delega query en pool.query. Pedidos también usa pool.connect. El contexto lee la sesión en memoria. El archivo registra describe y test sin hooks before/after ni preparación de datos. Filtrar nombres no evita estos imports.

1. Antes de la línea base revisar de nuevo el grafo completo y la resolución efectiva de pg desde src/db.ts. Exigir un único controlador JS, sin cliente nativo, otras copias, procesos auxiliares de datos ni transporte alternativo. Ante duda, abortar antes de cargar la aplicación. Preparar desde el arranque un entorno sintético sin credenciales reales ni precargas ajenas que impida también la carga automática de archivos .env reales por el runner, Node o el cargador.
2. Limitar el bloqueo de Pool y Client al proceso exclusivo de seguridad-limites-consulta.test.ts. Verificar con dobles inertes y los parámetros reales del runner de las baterías completas que las suites se ejecutan en procesos independientes, comparando sus identificadores y comprobando que el bloqueo queda ausente en las demás. El auxiliar debe preservar las conexiones legítimas de otras suites cuando exista un entorno autorizado según la decisión 56. Si el runner comparte procesos entre suites y no se puede garantizar esa independencia, detenerse y presentar una alternativa para aprobación.

   Usar un auxiliar CommonJS idempotente sin descubrimiento automático. En ejecución selectiva con Node 22, precargarlo mediante --require antes de --import tsx y activar el bloqueo solo en el proceso identificado como ejecutor del archivo. En las baterías, cargarlo como primer import de efectos laterales del archivo, sin precarga global. En ambos casos comprobar con el cargador el orden efectivo y la instalación del bloqueo antes de importar la aplicación o cualquier módulo que pueda acceder a datos. Rechazar una carga tardía si app, db o el controlador ya estaban en caché antes de instalarlo.
3. Resolver pg desde la ruta de db y bloquear connect y query en los prototipos efectivos de Pool y Client antes de construir instancias. Cubrir métodos heredados, impedir reemplazos y verificar identidad y descriptores. Admitir solo la construcción inerte del pool. Cada bloqueo registra un intento irreversible sin datos sensibles, fija salida fallida y lanza de inmediato sin delegar ni abrir sockets. Mantener disponible el HTTP local de Supertest.
4. Exigir señal de instalación en el proceso que ejecuta los casos, comprobar integridad y cero intentos tras la carga, creación, casos y hooks. Mantener el bloqueo sin restauración hasta terminar, con comprobación síncrona en exit y salida no cero incluso si se capturó la excepción. Exigir al supervisor evidencia de inicio y cierre limpio del proceso de prueba, sin aceptar señales ausentes, terminación anormal o casos omitidos. Validar previamente en procesos desechables con dobles inertes y sin aplicación que cada vía, incluso con excepción capturada al importar o finalizar, provoca fallo sin delegación. Nunca sondear una base real.
5. CA-9 conserva la aplicación real. Query.resenas en resolvers/query.ts valida esquemaLimite antes de comentarios.listarRecientes en services/comentarios.service.ts, que importa db. Mantener BAD_USER_INPUT para 0, -1, 101 y 1000000 y TOO_MANY_REQUESTS sin ejecuciones para la combinación con -1000. Cualquier intento de acceso invalida el recorrido aunque coincida el error. Prohibidos tests/helpers.ts, conexiones, consultas, migraciones, preparación, limpieza, reset, seed y escrituras.

### Secuencia de verificación futura

Solo tras aprobación del PR y excepción expresa al rojo inicial, usar Node con la precarga anterior, tsx, --test, --test-concurrency=1 y únicamente tests/seguridad-limites-consulta.test.ts. Primero registrar la línea base completa del archivo sin cambiar sus casos. Después seleccionar con --test-name-pattern el patrón `CA-(10|11|1[6-9]|20):` y comprobar los nombres realmente ejecutados. Repetir el archivo aislado completo incluyendo CA-9. Registrar la primera salida auténtica por etapa aunque sea verde. No fabricar fallos, alterar tests válidos ni desactivar controles. Ante defecto real detenerse y solicitar revisión antes de tocar producción.

## Risks / Trade-offs

Si no puede acreditarse el aislamiento, suspender la ejecución del archivo. Un filtro por sí solo no protege los imports. Proponer por PR separado una suite con carga diferida de crearApp tras el bloqueo comprobado, dejando CA-9 en el original bloqueado y trasladando CA-11 sin duplicarlo. Exigir la misma garantía para la suite nueva. Actualizar test:seguridad de package.json y la referencia de inventario de infra-testing, verificar el glob test:node:todo y la exclusión funcional y de Vitest. Esta alternativa no se adopta aquí. Las baterías integrales requieren el entorno autorizado de la decisión 56.
