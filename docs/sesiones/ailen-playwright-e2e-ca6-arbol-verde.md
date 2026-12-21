# CA-6 · Cierre del árbol en Windows

El supervisor conserva el mismo Job Object y vuelve a consultar sus miembros mientras haya descendientes. A los ocho segundos el comando avisa que sigue esperando. Solo después de confirmar el cierre se libera el bloqueo y se desconecta la sesión dedicada.

Si se pierde definitivamente la confirmación, el lanzador conserva el fallo original, informa el bloqueo operativo y mantiene la sesión bajo vigilancia. El comando conserva la marca local `.e2e-en-curso`. Una nueva invocación en esa copia del repositorio rechaza la marca existente. También puede quedar una marca tras una caída o un error de limpieza.

Ante un bloqueo operativo, suspender los reintentos. Revisar el árbol propio, la sesión y los temporales antes de autorizar la recuperación manual. Si se pierde la sesión, PostgreSQL libera su bloqueo. La marca solo protege esta copia del repositorio.

## Evidencia aislada

`node --test tests/infra-playwright/arbol.aislada.cjs` terminó con código 0. Pasaron 15 de 15 pruebas, sin omisiones ni cancelaciones. Se conservaron las aserciones previas. Se añadieron la salida tardía del señuelo a los 13 segundos y el rechazo de una marca previa simulada.

Se usaron procesos señuelo y un doble de la sesión. Queda pendiente verificar el comando con PostgreSQL y Chromium reales. Los recorridos siguen deshabilitados. No se repitieron las demás verificaciones.

## Validación humana complementaria

El 21/12/2026 se verificaron manualmente, sin utilizar
Codex para la ejecución y con el entorno filtrado:

- Runner aislado: 144/144, salida 0.
- Punto de entrada: 17/17, salida 0.
- Typecheck: salida 0.
- git diff --check: sin errores.

Sumadas a las 15 pruebas complementarias de CA-6
ejecutadas por Codex, se obtuvieron 176 pruebas aprobadas.

La revisión humana confirmó el verde aislado.
La supervisión implementada corresponde a Windows.
La marca persistente es local a la copia del repositorio.
La comprobación efectiva con Chromium permanece pendiente.
