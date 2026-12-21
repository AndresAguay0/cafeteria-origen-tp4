# Spec Delta

## Purpose

Define cómo `probarConexion` ejecuta el ping: con `child_process.spawn`, sin shell y con el host como un argumento propio (falla 20, dec. 43). La lista blanca y el corte por tiempo ya los cubren CA-23, CA-24 y CA-25 de `tests/seguridad-administracion-graphql.test.ts`, y esta spec no los repite.

Condiciones comunes:
- "Un ADMIN con sesión" es una sesión abierta en el `Map` `sesiones` con rol `admin`; la petición GraphQL lleva su cookie `sid`.
- El espía es `t.mock.method(childProcess, 'spawn')` sobre el módulo `child_process`, sin reemplazar la implementación: registra cada llamada y ejecuta el original.
- "Sin shell" significa que la opción `shell` de la llamada es `false` o no está. Cualquier otro valor (`true` o la ruta de un shell) cuenta como shell.

## ADDED Requirements

### Requirement: probarConexion ejecuta el ping sin shell
`probarConexion` SHALL ejecutar `ping` con `child_process.spawn`, con el host como un elemento propio de la lista de argumentos. La llamada MUST NOT usar un shell: la opción `shell` MUST ser `false` o no estar.

#### Scenario: CA-1 spawn se llama sin shell con un host válido
- **GIVEN** un ADMIN con sesión y un espía sobre `child_process.spawn`
- **WHEN** envía la mutación `probarConexion(host: "127.0.0.1")`
- **THEN** la respuesta no tiene `errors` y `comando` es `ping -c 3 127.0.0.1`
- **AND** `spawn` se llamó exactamente una vez durante la petición
- **AND** esa llamada recibió el programa `ping` y los argumentos `['-c', '3', '127.0.0.1']`
- **AND** la opción `shell` de esa llamada es `false` o no está
