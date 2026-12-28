## Why

El campo `error` de `probarConexion` no debe exponer la salida de error del proceso.

## What Changes

Si el proceso escribe en stderr, `error` devuelve un mensaje fijo en castellano, sin ese texto.
