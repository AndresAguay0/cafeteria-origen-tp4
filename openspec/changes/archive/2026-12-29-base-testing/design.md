## Contexto

El proyecto usa PostgreSQL 16, `pg.Pool` singleton en `src/db.ts`, configuración con defaults en `src/config.ts`, `inicializarBase()` en el arranque de `src/server.ts`, Apollo montado desde `src/app.ts`, y un SDL de producción leído de `src/graphql/schema.graphql`. La decisión 56 requiere base/rol dedicados, operaciones solo en `NODE_ENV=test`, comprobación explícita de conexión, compatibilidad local/Docker y preservación del aislamiento Vitest. `scripts/vitest-pg-guard.ts` ya intercepta `pg.Pool` en Vitest y el agregador elimina `DB_*` del entorno de Vitest.

## Objetivos y límites

**Objetivos:** evitar escrituras accidentales fuera de una base de pruebas autorizada; poder restablecer y cargar datos reproducibles; mantener producción y Vitest aislados; habilitar configuración local y Docker.

**No objetivos:** implementar Playwright, cambiar reglas de negocio, migrar tests funcionales, ampliar privilegios de la base habitual o alterar el contrato GraphQL de producción.

## Decisiones

### 1. Configuración fail-closed

Testing requiere `NODE_ENV=test` y variables explícitas para host, puerto, base, usuario, contraseña de conexión, token y credenciales de los usuarios sembrados. No se aceptarán defaults de desarrollo ni valores vacíos. La base/rol esperados se validarán contra valores de allowlist de testing; en cualquier error el servidor real no arranca sus escrituras ni inicializa datos. El arranque de testing no llamará `inicializarBase()`.

El proceso de pruebas de integración tendrá un comando separado (`test:db`) y su configuración no se heredará en Vitest. No se cambia `npm test` para resetear/sembrar. Unit tests de configuración/resolvers usarán dobles, sin abrir conexiones.

### 2. SDL y aplicación

Las definiciones `resetear` y `sembrar` vivirán en un SDL complementario de testing y se combinarán con el SDL normal solo en el factory/configuración explícita del servidor de test. El archivo de producción, Codegen de producción y `crearApp()` por defecto no cargarán esa extensión. El resolver delega a un servicio de testing; no incluye lógica SQL. Las operaciones no son invocables desde los servidores de desarrollo/producción.

```graphql
extend type Mutation {
  resetear: Boolean!
  sembrar: Boolean!
}
```

### 3. Autorización y chequeo de conexión

Cada operación exige `X-Test-Token`, comparado en tiempo constante si el entorno permite esa primitiva, con un secreto configurado y exclusivo de testing. El control ocurre antes de adquirir conexión. Después, la misma conexión obtiene `current_database()`, `current_user` y atributos/membresías de rol pertinentes; compara contra valores autorizados y niega rol superuser, `CREATEDB`, `CREATEROLE`, herencia de privilegios peligrosos y grants fuera de la base/tablas/secuencias esperadas. La comprobación se repite por operación, dentro de la transacción antes de SQL destructivo, evitando confiar solo en el entorno configurado o en una comprobación hecha por otra conexión.

La instalación administrativa inicial de base/rol es un procedimiento documentado separado: nunca se ejecuta desde la app, no conecta como superusuario durante el uso normal, y no incluye credenciales literales versionadas.

- La identidad y los privilegios del rol se comprueban al arrancar el servidor de testing, antes de escuchar peticiones.
- Se vuelven a comprobar dentro de cada transacción.
- El procedimiento administrativo verifica el aislamiento respecto de otras bases. No debemos pretender comprobar todos los permisos de objetos de otras bases mediante una única conexión a origen_test.

### 4. Reset

Reset usa un cliente dedicado de `pool.connect()`, `BEGIN`, verificación de identidad/permisos y `TRUNCATE` con tabla fija explícita, `RESTART IDENTITY`, sin `CASCADE`; confirma o revierte y siempre libera la conexión. La lista es `pedido_items`, `pedidos`, `comentarios`, `productos`, `usuarios`, validada contra el esquema y relaciones antes de implementación. Fallar ante una FK/tabla inesperada es seguro. La invalidación de sesiones en memoria ocurre únicamente después de `COMMIT`; no es posible hacerla atómica con PostgreSQL, por lo que se define este orden para que un fallo SQL no cierre sesiones.

### 5. Seed

Seed usa la misma estrategia transaccional/conexión/verificación. Catálogo reutiliza `CATALOGO`; cuentas de test tienen identidades, roles y nombres constantes, y secretos de contraseña provistos por variables de entorno sin defaults. Contraseñas se hashean con bcrypt. Seed actualiza o inserta de modo idempotente, con política explícita para restricciones y registros existentes, y no incluye usuarios iniciales de desarrollo. La reproducibilidad se juzga por estado lógico; bcrypt produce salts distintos.

### 6. PostgreSQL local y Docker

El procedimiento local crea base y rol dedicados por acción administrativa externa, con grants mínimos y contraseña de entorno. El compose separado define recursos con nombres/proyecto propios, volumen y red aislados, variables secretas requeridas y app-test conectada solo a db-test. No publica puerto de PostgreSQL. Si la app de testing publica HTTP para una herramienta, el binding es loopback. El compose habitual y su volumen permanecen intactos.

### 7. Estrategia de pruebas

Cada CA recibe al menos un test cuyo nombre cita el identificador CA (regla SDD/TDD). Tests unitarios de decisiones/errores usan doubles; tests de integración PostgreSQL se ubican fuera de los patrones generales, bajo un comando explícito que exige configuración de test y comprueba antes de escribir. Probar identidad incorrecta puede usar un servidor/doble o una instancia efímera dedicada, nunca la base local del usuario por defecto. Vitest conserva `scripts/vitest-pg-guard.ts`, la limpieza de variables del agregador, configuraciones y setup actuales.

### 8. Limpieza final de la suite destructiva (CA-16 a CA-20)

CA-11 compara las filas posteriores al rollback con un estado preparado que incluye productos inactivos, roles alterados y los datos artificiales de `poblar()`. La inicialización funcional inserta los registros faltantes con `ON CONFLICT DO NOTHING` y conserva esos productos y comentarios. Se mantienen intactas las aserciones de atomicidad, rollback y sesiones de CA-8 y CA-11, así como `inicializarBase()`.

`test:db` conserva la validación de configuración y el paso previo de CA-5. Solo la suite destructiva habilitada con `TEST_BASE_TESTING_RESET_SEED=1` se encarga de la limpieza. Una vez disponibles Apollo y el pool, y antes de preparar datos, se debe garantizar la ejecución de la limpieza al finalizar la suite, incluso ante un fallo de prueba. Se espera a que terminen las comprobaciones y se retiren los interceptores de fallos antes de iniciar la limpieza.

La suite reutiliza las mutaciones GraphQL con el token y las comprobaciones de identidad y privilegios de cada operación. Espera una respuesta sin errores con valor `true` de `resetear` antes de invocar `sembrar`. Exige la misma confirmación del seed. Son transacciones independientes. Si el reset confirma y el seed falla, la base puede quedar vacía y se informa como no restaurada. El seed aislado conservaría los registros ajenos.

El resultado de las pruebas y el de la limpieza se registran por separado. Si falla cualquiera, la ejecución falla. Tras el intento de limpieza se garantiza el intento de cierre de ambos recursos, incluso si uno de los cierres falla. La regresión aislada usará dobles sin PostgreSQL para observar el orden y los errores. La comprobación de filas reales requiere una ejecución exclusiva y autorizada en la base descartable.

## Riesgos y mitigaciones

- **Configuración que apunta a base equivocada:** defaults prohibidos, identidad comprobada por conexión, rol dedicado sin grants externos y fallo sin escritura.
- **Privilegios indirectos:** verificar atributos y membresías heredadas además de `rolsuper`; probar rol no privilegiado en setup real.
- **TRUNCATE parcial o alcance ampliado:** una transacción, tablas constantes, sin `CASCADE`, fail closed ante esquema inesperado.
- **Seed que oculta datos divergentes:** especificar upsert determinista y probar estado lógico en ejecuciones repetidas.
- **Reset durante E2E concurrente:** documentar serialización/lock de operación compartida; evitar ejecuciones simultáneas sobre una misma base.
- **Mutación alcanzable fuera de testing:** comprobar SDL de cada `NODE_ENV` y ejecución rechazada antes del resolver.
- **Vitest conectado por entorno heredado:** mantener el guard y verificar con `DB_*` presentes en el padre.
- **Docker cruza recursos habituales:** nombres, red, volumen, usuario, base y configuración separados; nunca publicar el puerto db-test.

## Configuración operativa propuesta

- Base PostgreSQL: origen_test.
- Rol PostgreSQL: origen_test_app.
- Host local autorizado: 127.0.0.1.
- Host del entorno Docker: db-test.
- DB_PORT obligatorio y explícito.
- Si no puede garantizarse el aislamiento local,
  se utilizará una instancia PostgreSQL separada.
- Usuarios de seed: testing_cliente y testing_barista.
- Contraseñas de seed configuradas mediante
  TEST_CLIENT_PASSWORD y TEST_BARISTA_PASSWORD.
- Las contraseñas se almacenarán con bcrypt.
- TEST_RESET_TOKEN contendrá 32 bytes aleatorios
  representados mediante 64 caracteres hexadecimales.
- SESSION_SECRET será obligatorio e independiente
  del token de testing.
- El token se comprobará mediante comparación
  en tiempo constante.
- Los recorridos E2E compartirán la base únicamente
  de forma secuencial, sin ejecuciones concurrentes.
- El seed actualizará las identidades predefinidas
  y no eliminará registros ajenos a esas identidades.

Estas decisiones operativas deberán aprobarse junto
con la especificación antes de implementar.
