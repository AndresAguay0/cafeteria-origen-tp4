# Base testing · CA-15 · Empaquetado en rojo

## Evidencia Docker del integrante C

En 5a91b0a informó ENOENT al leer docker/testing/preparar.sql desde
base-testing-privileges.vitest.test.ts (CA-5). No se reprodujo Docker localmente.

## Inspección en 1d7474d

Sin diferencias respecto de 5a91b0a en Dockerfile, .dockerignore, ambos Compose
y el test de CA-5. El SQL está versionado y .dockerignore lo admite. El Dockerfile
trabaja en /app y copia tests, pero omite el SQL. Ningún montaje de app o
app-test aporta esa ruta. El montaje de solo lectura de db-test sirve únicamente
para inicializar PostgreSQL en ese servicio.

Ambas aplicaciones construyen desde la raíz con el mismo Dockerfile. Ambas
necesitan el archivo cuando ejecutan Vitest directamente o mediante npm test.
CA-5 lee texto y no ejecuta SQL. El script obtiene la clave del entorno.
La copia individual propuesta conserva la cobertura existente de CA-15 y la
compatibilidad Docker de la decisión 56. No requiere ampliar la especificación.
No se necesitan secretos, directorios completos, nuevos permisos ni cambios de red.

## Ejecución local

Node 22.23.3 y Vitest 5.0.5, sin DB_* heredadas y con el guard de pg activo.

```sh
npm run test:vitest -- tests/vitest/base-testing-empaquetado.vitest.test.ts tests/vitest/base-testing-privileges.vitest.test.ts
```

Salida 1. CA-5 pasó con el SQL local. CA-15 falló por faltar la copia individual
a /app/docker/testing/preparar.sql. La regresión comprueba la instrucción COPY
en el formato actual del Dockerfile. La revisión de .dockerignore y los montajes
fue manual. No se verificó una imagen construida.

Sin npm test completo, Docker ni PostgreSQL. Fase verde pendiente de revisión humana.
