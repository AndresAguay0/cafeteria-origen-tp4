# Tareas de reseñas

Cada criterio exige al menos una prueba cuyo nombre cite su CA-N. Mantener regresiones correctas del TP4, incluida XSS, sin provocar fallos artificiales. Registrar el rojo funcional real antes del verde en commits separados. Los fallos de infraestructura no cuentan como rojo. Resolver el entorno y repetir. No modificar pruebas para que pasen. Si una prueba es incorrecta, corregir primero la especificación en su propio commit. Ejecutar npm test antes de marcar tareas.

## 1. Preparación

- [x] 1.1 Verificar aprobación por PR, responsables de backend y acuerdos sobre orden, autor, texto, espacios, Unicode y datos históricos. Contrastar los motivos de sesión y el relevo de CA-17 con la versión aprobada de frontend-sesion. Confirmar alcance de frontend-admin.
  - Cierre documental del 22/12/2026: B confirmó autoría desde sesión, orden descendente, límite 50/100, texto de 1–500, conservación exacta, espacios, Unicode, rechazo de solo espacios y U+0000, puntaje entero 1–5 e historial completo. Coinciden con decisiones 21, 24 y 42 y con la especificación aprobada de reseñas. El relevo de `frontend-sesion` CA-17 conserva lectura pública y bloquea el POST heredado hasta `frontend-resenas`; el alcance de moderación queda como extra permitido, con `eliminarResena` solo para ADMIN según la spec de administración. Aprobación e integración históricas: PR #36 y PR #110 (`63fd2da`); se cierra el acuerdo, no la integración REST ni tareas de implementación. Las confirmaciones son actuales del 22/12, posteriores a los RED, y no se presentan como acuerdos previos.
- [x] 1.2 Coordinar con E Vitest, DOM aislado y ejecución sin Docker. Simular consultar, notificaciones de sesión y promesas controlables sin duplicar pruebas de transporte, autenticación ni autorización del backend.
  - Revisión documental del 22/12/2026: Cierre documental de preparación. E confirma Vitest, DOM aislado y ejecución sin Docker. `tests/vitest/frontend-resenas-formulario.dom.vitest.test.ts` acredita dobles de `consultar`, suscripciones de sesión y promesas controlables para respuestas tardías; `frontend-resenas-consulta.dom.vitest.test.ts` aísla el DOM y las consultas. Se prueba el contrato visual sin repetir la implementación de transporte, autenticación o autorización del backend. El informe de 1473 Vitest acredita ejecución aislada, no el recorrido con API real ni Playwright de 7.1. Confirmación de Ailén Villalba (E) a las 01:28; ampliación a las 03:44, comunicadas por Valentina en esta revisión. Es una confirmación posterior a los ciclos RED, no una coordinación previa. Véanse las fuentes y los límites en [Preparación y coordinación](../../../docs/cierre-frontend-integrante-d.md#preparación-y-coordinación).

## 2. Consulta y presentación pública

- [x] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4, CA-5. Verificar operación, selección, 50 y 51 elementos, historial largo, orden, estrellas, vacío, elementos inválidos y consulta manual sin mutar tras fallos iniciales y posteriores.
- [x] 2.2 Verde — CA-1, CA-2, CA-3, CA-4, CA-5. Sustituir GET, integrar actualización manual y validar toda la colección antes de reemplazar tarjetas.

## 3. Formulario y acceso

- [x] 3.1 Rojo — CA-6, CA-7, CA-8, CA-9, CA-10. Cubrir ausencia de autor, estados de sesión, los cuatro roles, textos simples de 0, 1, 2, 280, 281, 500 y 501 caracteres, preservación exacta y puntajes manipulados.
  - Cubrir límites en puntos de código Unicode, textos de solo espacios, U+0000 y conteo de espacios exteriores según la decisión 42.
- [x] 3.2 Verde — CA-6, CA-7, CA-8, CA-9, CA-10. Retirar autor editable, consumir la suscripción y validar texto y selector. Mantener bloqueada la publicación hasta el relevo seguro.

## 4. Publicación y actualización

- [x] 4.1 Rojo — CA-11, CA-12, CA-13, CA-14, CA-15. Verificar variables, ausencia de REST y envío por URL, dependencias faltantes, doble clic, Enter, manejador directo y edición pendiente. Simular confirmación y recarga fallida con recuperación manual.
- [x] 4.2 Verde — CA-11, CA-12, CA-13, CA-14, CA-15. Retirar el POST heredado y habilitar exclusivamente la mutación autenticada con bloqueo lógico y visual. Separar confirmación, limpieza del envío y actualización pública.

## 5. Errores y borradores

- [x] 5.1 Rojo — CA-16, CA-17, CA-18, CA-19, CA-20. Simular códigos públicos, red, respuesta parcial e ID inválido. Consultar manualmente con coincidencias sin perder el aviso. Cubrir primer login, expiración, misma y distinta cuenta, salida confirmada y salida incierta seguida de yo nulo.
- [x] 5.2 Verde — CA-16, CA-17, CA-18, CA-19, CA-20. Distinguir rechazo de incertidumbre, comunicar errores vigentes y gestionar en memoria texto, puntaje y advertencia según identidad.

## 6. Seguridad y concurrencia

- [x] 6.1 Rojo — CA-21, CA-22, CA-23, CA-24. Verificar marcado literal y continuidad pública. Resolver consultas y mutaciones en distinto orden, cambiar generación durante el envío, intentar otro envío y comprobar bloqueo, aviso protegido, descarte de UNAUTHENTICATED obsoleto y liberación exclusiva del bloqueo propio. Comprobar sin interacción adicional que, al liberarse el bloqueo, se habilita el envío para otra cuenta autenticada y para la misma cuenta nuevamente autenticada con permiso vigente y sin otra publicación activa. Verificar que permanece bloqueado con sesión anónima, en verificación, no verificada, permisos restringidos u otra mutación activa. Comprobar que una finalización antigua no libera un bloqueo ajeno ni restaura mensajes, borradores o datos anteriores.
- [x] 6.2 Verde — CA-21, CA-22, CA-23, CA-24. Renderizar texto seguro, separar identificadores públicos y privados, verificar generación, identidad y permiso y mantener la exclusión de transporte entre cuentas sin efectos tardíos. Comprobar la titularidad antes de liberar el bloqueo. Al liberarlo, reevaluar de inmediato el formulario desde la sesión actual, sus permisos y la ausencia de otra publicación activa, sin intervención del usuario ni reutilización de datos anteriores.

### Evidencia histórica del cierre documental

El cierre de la tarea 4.4 de `compatibilidad-seguridad-frontend` en `1c43d39` documenta el resultado funcional de `npm test` sobre `a9b4b5e`, posterior a `9e990c6`. Aprobaron 308/308 pruebas Node y 1157/1157 Vitest.

- **2.1 y 2.2** — `911bf94` → `f912823`, `07d2c81` → `9704c0a` y regresión `5f10540`. Consulta, tarjetas históricas, límite de 50, rechazo de 51 y recuperación manual sin perder la vista válida.
- **3.1 y 3.2** — `9865dfb` → `75b6939` y `486018d` → `9517948`. El formulario sin autor editable conservó el bloqueo hasta el relevo. Los casos de roles, texto Unicode, límites y puntajes verifican la validación.
- **4.2** — `68dd0f9` → `9517948` y `5560faa` → `21477d2`. Publicación autenticada con bloqueo lógico y visual, protección ante dependencias ausentes y confirmación independiente de la recarga.
- **5.2** — `b1bad1b`, `da287bf` → `6814d7c`. Los casos de rechazo, incertidumbre y cambio de cuenta verifican la protección del borrador y del aviso por identidad.
- **6.2** — `f188e51` → `1e62e92` y regresiones `6db24b0`, `706bc23`. En `app.js`, `publicacionVigente` comprueba titular, identidad, generación y permiso. Solo el titular libera el envío y actualiza los controles de inmediato. Las pruebas cubren texto literal, consultas obsoletas y reingreso con la misma u otra cuenta.

El [balance del 23/12](../../../docs/cierre-frontend-integrante-d.md#balance-del-23122026) actualiza los faltantes de 4.1, 5.1 y 6.1 tras los PR #184, #186 y #192. Ya hay casos de invocación directa, rechazo parcial y bloqueo de sesión. Las tres tareas siguen abiertas.

## 7. Integración

- [x] 7.1 Verificar con endpoint, resolvers, consultar y sesion.js reales la convivencia con catálogo, carrito y pedidos. Coordinar con E el recorrido Playwright sin duplicarlo. Registrar el funcional sin Docker, el funcional en Docker privado, la seguridad desde WSL y el checklist ✔ en Compose conforme a la matriz acreditada. Documentar validación, permisos, errores y evidencia de IA en la revisión.
  - Conciliación para revisión. Se propone acreditar 7.1 con la validación manual del 29/12 en `aa398b6`, con entradas equivalentes a `8b43357`, y los dos Playwright aprobados. La publicación, autoría y recarga constan en el registro manual. CA-11 y CA-12 aportan la continuidad de los recorridos públicos y de barra. Queda abierta hasta registrar la conformidad de E. [Evidencia y alcance](../../../docs/cierre-frontend-integrante-d.md#propuesta-de-acreditación-de-sesión-y-reseñas).

### Validación de integración — 2026-12-21

- Merge con dev: `9318db1`.
- Vinculación de documentos reales CA-19:
  - RED: `2baa498`.
  - GREEN: `9e990c6`.
- Vitest local: 1144/1144.
- Docker aislado: 308/308 pruebas Node y 1144/1144 Vitest.
- Seguridad: 213/213 pruebas aprobadas.
- Checklist: 37/37 controles críticos.
- Typecheck, Codegen y OpenSpec estricto aprobados.
- Se adaptó exclusivamente el doble de seguimiento para reconocer ConsultarResenas, conservando las aserciones.
- Se conservaron las protecciones del extractor GraphQL.
- Persisten los controles recomendados AUTH-13, AUTH-15 y CFG-05, fuera del alcance de frontend-resenas.
- Playwright específico de esta integración pendiente de coordinación con la integrante E.

## Actualización del 24/12/2026

Validación funcional integral sin Docker acreditada por E
en PR #236, registro 91398fc, sobre b774ed2:
304/304 Node y 2025/2025 Vitest, salida 0.
Validación Docker anterior: PR #231, registro 1fe71a5,
sobre d7829a6: 304/304 Node y 2016/2016 Vitest.

- 4.1 cerrada: cobertura automatizada, Enter nativo
  verificado el 23/12 y validación integral posterior.
  Se conserva la distinción entre RED históricos
  y regresiones con verde inicial autorizado.

## Acreditacion de regresiones del 24/12/2026

Revision integrada: fd80828.
Validacion focalizada: 193/193 Vitest.
TypeScript y git diff --check aprobados.

- 5.1: PR #245, commit aa0f7f3. CA-20 verifica
  el cierre incierto seguido de yo nulo mediante
  el modulo real de sesion y un transporte simulado.
  El borrador y la advertencia anterior no se recuperan
  al iniciar sesion nuevamente.
- 6.1: CA-23 acredita exclusion de publicaciones,
  cambio de generacion, misma y distinta cuenta,
  descarte de respuestas antiguas y recuperacion
  automatica de controles.
  Se verifica en app.js que finally libera el bloqueo
  exclusivamente cuando publicacionResena === envio.

Limites del contrato:
CA-8 permite publicar a los cuatro roles autenticados.
La perdida de autorizacion se verifica mediante los
estados de sesion anonima, verificando y no verificada.
No existe un rol autenticado restringido para publicar.
La exclusion de transporte impide publicaciones
simultaneas; la titularidad del bloqueo se acredita
mediante revision estatica y pruebas de exclusion.

No se introducen permisos ni estados artificiales.
En ese corte quedaban pendientes la validación integral sobre la revisión
compartida y la integración 7.1.

Las tareas **5.1 y 6.1** quedan acreditadas con esa cobertura focalizada y
el `npm test` de `43b1733` (304/304 Node y 2172/2172 Vitest, salida `0`).
La integración real de **7.1** sigue abierta. [Cierre de D](../../../docs/cierre-frontend-integrante-d.md#cierre-documental-de-cinco-regresiones-con-la-revisión-común).

**Cierre tecnico 31/12/2026:** 7.1: regresion focalizada aprobada e integracion documentada. Pendiente conformidad de E.
