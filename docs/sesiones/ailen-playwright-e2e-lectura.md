# Playwright E2E · verificación local de lectura de 3.1 y 3.2

## Resultado manual informado por la operadora

La verificación preparada sobre `f155179` terminó con **salida 0 en ambos modos** en Windows, desde Git Bash. Se utilizó PostgreSQL local 16.16 en `127.0.0.1:5432`, base `origen_test`, con `current_user` y `session_user` iguales a `origen_test_app`. Antes de la corrida se habían informado cero conexiones adicionales, CA-5 de `test:db` aprobado en lectura y el puerto HTTP 45001 disponible.

Los dos intentos anteriores fallaron en configuración porque las variables de testing no estaban exportadas en la terminal utilizada. Se corrigió el entorno sin cambios de código. No se informó el código de salida de esos intentos.

### Supervisión auxiliar de Windows (`-SoloProcesos`)

```text
OK CA-6 descendiente detectado tras salida con error del padre
OK CA-6 controlador y descendientes terminados
Salida 0
```

### PostgreSQL y servidor propio (`-Lectura`)

```text
OK CA-3/5 identidad, privilegios y bloqueo propio
OK CA-5 segundo participante rechazado en 1 ms
OK CA-4 escucha propia confirmada por IPC en 127.0.0.1:45001
OK CA-4/9 consulta yo anonima sin token
OK CA-6 servidor cerrado, sin clientes adicionales, bloqueo conservado
OK CA-5 liberacion y readquisicion con la primera sesion abierta
OK CA-6 controlador y descendientes terminados
Salida 0
```

La readquisición con la primera sesión todavía abierta confirma la liberación explícita del bloqueo. El rechazo de la segunda participante tardó 1 ms en esta corrida. La sonda anónima solo verificó la consulta `yo`.

**CA-6 queda parcialmente verificado.** El supervisor auxiliar detectó al descendiente tras el fallo del padre y confirmó la terminación de los procesos bajo su supervisión en ambos modos. Sigue pendiente comprobar que `npm run test:e2e` espere la terminación efectiva de todo el árbol de Playwright y Chromium antes de liberar el bloqueo, también ante fallos e interrupciones. Las tareas 3.1 y 3.2 siguen abiertas.

## Controles aislados posteriores

Codex repitió únicamente los controles siguientes. Cada proceso recibió una lista limitada de variables del sistema, sin `DB_*`, credenciales ni secretos de testing heredados. No se repitió la conexión real.

| Control | Resultado | Salida |
| --- | --- | --- |
| `node tests/infra-playwright/ejecutar.cjs` | 144/144, sin canceladas ni omitidas | 0 |
| `node --test tests/infra-playwright/entrada.aislada.cjs` | 17/17, sin canceladas ni omitidas | 0 |
| `npm.cmd run typecheck` | Ambos proyectos TypeScript aprobados | 0 |
| `git diff --check` | Sin errores de espacios. Avisos de normalización LF a CRLF en tres archivos TypeScript | 0 |

El primer intento del runner en el sandbox terminó con salida 1 por `uv_os_get_passwd ENOMEM` al iniciar `tsx`. El resultado de la tabla corresponde a la repetición aislada fuera del sandbox. Al filtrar el entorno, el primer intento de Git terminó con salida 1 por la diferencia de propietario del repositorio. Se repitió con `safe.directory` limitado a este repositorio y a la invocación, sin cambiar la configuración global.

## Ejecución manual en Git Bash

Usar la terminal que ya tiene exportadas las variables de testing. No cargar .env, imprimir el entorno ni pegar secretos. Requiere Windows PowerShell, Node 22 del proyecto y las dependencias instaladas. Reservar la instancia sin test:db, aplicación de testing u otros clientes durante toda la corrida. No ejecutar ambos comandos de supervisión en paralelo.

```bash
cd '/d/Programas/Programas/Programacion VI/trabajo-practico-4'
powershell.exe -NoProfile -NonInteractive -File ./tests/verificacion-e2e/supervisar.ps1 -SoloProcesos
rc=$?
printf 'Procesos, salida %s\n' "$rc"
```

Solo si el control anterior da 0 y se mantiene la reserva exclusiva, ejecutar el siguiente bloque tras revisión.

```bash
powershell.exe -NoProfile -NonInteractive -File ./tests/verificacion-e2e/supervisar.ps1 -Lectura
rc=$?
printf 'Lectura, salida %s\n' "$rc"
```

No hacen falta argumentos de conexión. La comprobación utiliza el puerto HTTP fijo 45001. Rechaza NODE_OPTIONS, NODE_DEBUG, variables PG* externas y la configuración incompatible con las guardas de testing. El supervisor exige exactamente un modo. No modifica la política de ejecución de PowerShell. Si la política local o un Job externo impide supervisar, detenerse y revisar la restricción.

## Qué se comprueba

- CA-3 y CA-5. La conexión dedicada usa el cliente de bloqueo real, modo de solo lectura y verificarPrivilegiosTesting antes de competir. Se comprueban PID y ausencia de sesiones adicionales. El segundo participante debe tener otro PID y recibir false de pg_try_advisory_lock en menos de 1000 ms. El umbral mide una consulta local, excluye conexión y validación. Un error, timeout o veto de permisos no cuenta como rechazo por contención.
- CA-4 y CA-9. El servidor de testing se inicia en loopback con PGOPTIONS de solo lectura y PGAPPNAME efímero exclusivos del hijo. El adaptador exige escucha por IPC, PID del hijo y puerto. Se verifica la sesión del pool con su marca y que sea la única adicional. Se valida exactamente una consulta yo, sin cookies ni X-Test-Token. El socket se coteja por IPC. Se espera HTTP exitoso, yo nulo y ausencia de errores GraphQL.
- CA-5 y CA-6. El cierre espera el proceso del servidor y la confirmación del supervisor. Se revalida el bloqueo y la ausencia de las demás sesiones antes de liberar. La tercera conexión validada adquiere y libera el bloqueo mientras sigue abierta la primera. Se espera el cierre de los clientes propios. No se termina ninguna sesión desde SQL.
- CA-6 en Windows. Un Job Object anónimo contiene al supervisor y sus descendientes. Se compara el conjunto de procesos con la línea de base del controlador antes de liberar y se exige que solo quede el supervisor tras salir Node. El modo SoloProcesos provoca salida 23 de un padre auxiliar y exige detectar un trabajador separado aún activo y después su terminación natural. No abre red, no usa Playwright y no representa un recorrido.

La salida esperada de cada bloque es 0. En lectura deben aparecer las confirmaciones de bloqueo, rechazo con tiempo, IPC, yo, cierre, readquisición y terminación. Ante salida distinta de 0 o interrupción, conservar únicamente el diagnóstico de etapa y código, no repetir automáticamente ni reutilizar la instancia sin volver a comprobar sesiones y puerto. Los bloques finally intentan cerrar los recursos propios aun en error. El supervisor observa sin matar procesos. Si no confirma el drenaje en ocho segundos, la prueba falla y se intenta igualmente liberar y desconectar. Un fallo de supervisión no demuestra ausencia de procesos.

## Límites y antecedentes de preparación

El Job solo cubre esta comprobación. El comando ordinario aún espera al hijo directo del CLI de Playwright. En Windows terminar ese proceso no garantiza la terminación de trabajadores descendientes. La prueba auxiliar no acredita el árbol real del navegador, pérdida de bloqueo durante recorridos, ni errores de cierre de Chromium. La escucha depende del canal de diagnóstico de Node 22. Los controles de sesiones son observaciones puntuales y el bloqueo solo excluye participantes. No se deshabilitan rutas de la aplicación al iniciar el servidor. El modo PostgreSQL de lectura es una defensa adicional y la sonda tiene cuerpo y cabeceras restringidos.

Cambios en scripts/e2e/bloqueo.ts para garantizar lectura en el cliente asesor y observar sesiones, en comando.ts para reutilizar las listas de entorno y en lanzador.ts para reutilizar la sonda y el cierre. Se añadieron lectura.ts, supervisar.ps1 y procesos.cjs en tests/verificacion-e2e, fuera del descubrimiento de suites. No se tocó reserva.ts ni se habilitaron casos reales.

Durante el desarrollo del supervisor, dos ensayos aislados de procesos dieron salida 1 por una colisión de nombres en PowerShell y porque el trabajador ordinario no sobrevivía al padre. Tras corregir el nombre y el aislamiento del auxiliar, SoloProcesos dio 0. Estos ensayos precedieron a los dos rechazos de configuración de la terminal informados en la verificación manual.
