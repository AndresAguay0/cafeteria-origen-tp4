# CA-6 · fase roja del cierre de procesos del lanzador ordinario

Windows, Node 22.23.3, rama `feat/playwright-e2e-impl`, base `e69ce30`. Las pruebas se ejecutan por separado desde la raíz del repositorio.

```bash
node --test tests/infra-playwright/arbol.aislada.cjs
rc=$?
printf 'CA-6, salida %s\n' "$rc"
```

## Evidencia

| Escenario | Éxito | Fallo del CLI | Interrupción |
| --- | --- | --- | --- |
| Descendiente del CLI terminado antes de liberar | Rojo | Rojo | Rojo |
| Descendiente del navegador terminado antes de liberar | Rojo | Rojo | Rojo |
| Proceso ajeno al árbol aún responde por IPC | Pasa | Pasa | Pasa |
| Rechazo de la confirmación comunicado como fallo de cierre | Pasa | Rojo | Rojo |

Resultado de la corrida válida: 12 pruebas, 4 aprobadas y 8 fallidas por ERR_ASSERTION, salida 1. Sin canceladas ni omitidas. En los seis casos con trabajador se observó el PID vivo al entrar en liberar, al desconectar y al retornar de lanzar. La reserva simulada seguía ocupada al entrar en liberar y ya estaba libre en las dos muestras posteriores. La limpieza del arnés esperó la salida natural de los trabajadores después de tomar las muestras.

En los tres casos con rechazo de fin el resultado fue no exitoso. Tras un éxito previo se informó el cierre. Tras otro error o una interrupción solo se informó recorrido o interrupcion. Se propone para revisión que la etapa identifique explícitamente el cierre sin confirmar, aun cuando ya hubiera otro motivo de fallo.

El primer ensayo del arnés terminó en 1 por interpretar el recurso opcional del evento IPC como parte del mensaje. Se corrigió la comprobación del señuelo para contrastar por separado el mensaje y la ausencia de recurso. Ese ensayo quedó fuera del recuento.

## Alcance

- `tests/infra-playwright/arbol.aislada.cjs` carga el código de lanzar, prepararYRecorrer, abrirNavegador y ejecutarPlaywright mediante TypeScript en memoria. Reutiliza escenario de integracion.ts para la reserva, el servidor y el transporte en memoria. Sustituye el lanzamiento del CLI y la API externa de Chromium por procesos Node. Ningún archivo de recorrido se crea ni se descubre.
- `tests/infra-playwright/senuelo.cjs` identifica por IPC al trabajador separado, reutilizando el modo trabajador de `tests/verificacion-e2e/procesos.cjs`. El fallo del CLI usa salida 23. La interrupción se solicita con AbortController tras recibir la señal de arranque. La señal 0 solo consulta la existencia del PID. Otro proceso del arnés, fuera de los dos árboles probados, debe responder antes de que el propio arnés lo cierre.
- La supervisión auxiliar acreditada en Windows no interviene en estas mediciones. No se ejecutó el comando E2E, PostgreSQL, Docker, Chromium ni mutaciones reales. Las pruebas no acreditan el cierre efectivo de Playwright o Chromium reales.

## Controles

El runner aislado original pasó 144/144 con salida 0 y las pruebas del punto de entrada pasaron 17/17 con salida 0. Se usó una lista permitida de variables del sistema. Typecheck y node --check para ambos archivos CJS terminaron en 0. Los archivos de implementación, las pruebas anteriores, OpenSpec y reserva.ts permanecen intactos. Pendiente revisión humana antes del verde.
