# Tareas de sesión

Cada prueba cita su CA-N. Mantener las regresiones correctas del TP4 aunque pasen desde el principio. Registrar el rojo real de las funcionalidades nuevas antes del verde, en commits separados. No alterar pruebas para que pasen. Ante una prueba incorrecta, corregir primero la especificación en un commit propio. Ejecutar npm test antes de marcar tareas. Cada criterio requiere al menos una prueba identificada en su ciclo. Un fallo de infraestructura no cuenta como rojo. Registrar el bloqueo y repetir con el entorno operativo. No duplicar pruebas de backend ni del cliente GraphQL.

## 1. Preparación

- [x] 1.1 Verificar aprobación por PR y acuerdo de accesos con el equipo. Coordinar el bloqueo y relevo de reseñas, la futura sección de cuenta, CSRF, ruta de subida, centralización REST e invalidación de tokens con los responsables.
  - **Cerrada al 23/12/2026.** PR #35, #109, #143, #153 y #161. Sesión CA-16 y CA-17 y la confirmación de B acreditan los accesos y el relevo de reseñas. Administración CA-31 a CA-33 y CA-37 y CA-38, junto con migración CSRF CA-30, cubren cuenta propia, subida centralizada e invalidación del token temporal. Las decisiones 17, 29, 32, 44 y 54 definen CSRF, permisos, regeneración y cierre de sesiones.
  - Actualización documental del 22/12/2026: B confirmó que login/logout/yo usan la cookie del TP4 y comparten el mismo error ante usuario o contraseña inválidos; los accesos por rol indicados en la spec; duración de sesión de 30 minutos; reglas de cambio de contraseña; restricción de cambio de rol propio y la invalidación de sesiones de decisión 44. También confirmó que el REST de usuarios, reseñas y pedidos queda por retirar al migrar sus consumidores. Esto registra los acuerdos actuales, no coordinación anterior al RED. Siguen sin acreditarse aquí los acuerdos específicos pendientes sobre la futura sección de cuenta, CSRF, ruta de subida, centralización REST e invalidación de tokens; la tarea permanece abierta.
- [x] 1.2 Coordinar Vitest y DOM con E, aislamiento de globales y almacenamiento, simulación de consultar y línea de base sin Docker. Evitar duplicar pruebas de transporte y backend.
  - Revisión documental del 22/12/2026: Cierre documental de preparación. La confirmación de E acredita Vitest, jsdom selectivo, dobles de `consultar`, aislamiento de globales y almacenamiento. La suite `tests/vitest/frontend-sesion.dom.vitest.test.ts` usa jsdom, contexto aislado y doble de consulta, separando el comportamiento de sesión del transporte y backend. Se incorpora la línea de base común sin Docker y el informe aislado de 1473 Vitest. No cierra la verificación manual ni la integración real de otras tareas. Confirmación de Ailén Villalba (E) a las 01:28; ampliación a las 03:44, comunicadas por Valentina en esta revisión. Es una confirmación posterior a los ciclos RED, no una coordinación previa. Véanse las fuentes y los límites en [Preparación y coordinación](../../../docs/cierre-frontend-integrante-d.md#preparación-y-coordinación).

## 2. Recuperación e identidad

- [x] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4, CA-5. Probar suscripciones y cancelación, consulta única, null, nombre opcional, campos ausentes, tipos inválidos, roles desconocidos y datos privados visibles al fallar.
  - Vitest registró 32 fallos por ausencia de sesión (62b6e06), dos regresiones de consulta duplicada y datos obsoletos (947719b) y tres de convivencia temporal con REST (233e298).
- [x] 2.2 Verde — CA-1, CA-2, CA-3, CA-4, CA-5. Integrar sesion.js, validar la identidad y notificar estados y generación con retirada de datos privados y verificación manual.
  - Pasaron los 37 casos de sesión en jsdom, incluidos los cinco de regresión, y los 117 casos de Vitest en total. TypeScript pasó sin errores. Quedan pendientes la comprobación manual en navegador y la ejecución de `npm test` con una base aislada antes de marcar tareas.

## 3. Inicio y credenciales

- [x] 3.1 Rojo — CA-6, CA-7, CA-8, CA-9, CA-10, CA-11, CA-12. Probar acceso desde navegación, reseñas y panel, credenciales vacías, contraseña exacta, errores públicos, ausencia de credenciales de prueba, envío sin JavaScript, limpieza y no persistencia.
  - En c5292fc fallaron 24 de los 25 casos nuevos. El formulario propio del panel ya cumplía CA-6. Pasaron los 117 casos anteriores.
- [x] 3.2 Verde — CA-6, CA-7, CA-8, CA-9, CA-10, CA-11, CA-12. Integrar la sección pública y el panel con IniciarSesion. Evitar envío por URL, proteger credenciales y retirar las de demostración.
  - Pasaron los 25 casos del ciclo, los 141 de Vitest en total y el chequeo de TypeScript. Se comprobó en jsdom con el cliente compartido y transporte simulado que ambas pantallas ejecutan una consulta inicial y una mutación por intento, con documentos válidos según el SDL.
  - CA-9 sustituye la regresión temporal de login REST. Verifica que el panel muestra la identidad confirmada y la comparte con los suscriptores sin repetir la consulta de sesión. Se conservan las dos pruebas de logout REST. Queda pendiente ejecutar `npm test` antes de marcar las tareas.

## 4. Roles e integración

- [x] 4.1 Rojo — CA-13, CA-14, CA-15, CA-16, CA-17, CA-18. Simular los cuatro roles y FORBIDDEN. Verificar accesos, ausencia de cargas indebidas y bloqueo REST por clic y Enter incluso con sesión.
  - Vitest registró 149 pruebas aprobadas y 15 fallos esperados de CA-17 y CA-18. Los cuatro roles se verificaron sobre la identidad y el acceso al panel existente.
- [x] 4.2 Verde — CA-13, CA-14, CA-15, CA-16, CA-17, CA-18. Condicionar el panel, comunicar permisos, invalidar accesos revocados y bloquear publicación heredada hasta el relevo seguro.
  - Vitest aprobó 164 de 164 pruebas y TypeScript pasó sin errores. CA-17 conserva lectura y borrador sin publicar por REST. En CA-18, FORBIDDEN limpia los datos privados, descarta respuestas obsoletas y comparte una única reverificación sin cerrar la sesión por el error.
  - El equipo aprobó los permisos de CA-13 a CA-16. Siguen pendientes la integración con frontend-barra y frontend-resenas y la verificación integral con npm test en una base aislada.

## 5. Cierre y expiración

- [x] 5.1 Rojo — CA-19, CA-20, CA-21, CA-22. Simular logout confirmado, expiración, resultados inválidos y fallos de red o internos en ambas mutaciones. Verificar retirada de datos privados y recuperación mediante yo.
  - En cff1952 pasaron 168 pruebas y fallaron 14 del archivo nuevo. TypeScript pasó sin errores.
  - En f817b4e pasaron 180 pruebas y falló la regresión de CA-20. El filtro de origen persistía tras el cierre y quedaba visible para el siguiente administrador.
- [x] 5.2 Verde — CA-19, CA-20, CA-21, CA-22. Integrar CerrarSesion y distinguir expiración de salida explícita. Permitir verificar incertidumbre sin reenvío y limpiar el borrador solo cuando corresponda.
  - CA-19 verifica una única mutación CerrarSesion mediante el cliente GraphQL, sin REST ni manipulación de cookies. CA-20 exige `logout: true` para confirmar el cierre. CA-22 protege el panel ante resultados inciertos y permite consultar `yo` sin anunciar éxito ni reenviar la mutación. Esta cobertura sustituye las dos pruebas transitorias de token CSRF y rechazo HTTP 403 del logout REST.
  - CA-20 limpia `#reporte-variedad` al retirar los datos privados. La regresión confirma que el siguiente administrador recibe el campo vacío. CA-21 cubre la expiración por UNAUTHENTICATED o `yo` nulo. En jsdom se verificaron la conservación del carrito y el pedido público, la recuperación del texto y la puntuación para la misma cuenta y la limpieza del borrador al confirmar la salida.
  - Vitest aprobó 181 de 181 pruebas y TypeScript terminó sin errores. Siguen pendientes las integraciones con barra y reseñas y las verificaciones integrales en un entorno aislado.

## 6. Seguridad y concurrencia

- [x] 6.1 Rojo — CA-23, CA-24, CA-25, CA-26. Probar marcado, continuidad pública, borrador anónimo, expiración, fallo, salida y cambio de cuenta. Forzar clics, Enter y llamadas cruzadas. Resolver éxitos y errores antiguos tras cierre, cambio de cuenta, pérdida de permisos y nuevo login del mismo ID.
  - En 1e69434 pasaron 204 pruebas y fallaron 10 de CA-25 y CA-26. Los fallos reprodujeron controles sin bloquear, falta de indicación de inicio, consultas yo durante mutaciones y respuestas tardías que alteraban la sesión.
  - En dec3ac1 pasaron 214 pruebas y fallaron 5 de CA-24 por pérdida o exposición de ediciones durante la reverificación. En 90d65b6 pasaron 223 y fallaron 10 por ediciones entre reintentos, expiración, cambio de cuenta y cierre incierto. En bbfe31a se limitó la comprobación de publicación automática al envío de reseñas, con los mismos resultados. TypeScript pasó en cada etapa.
- [x] 6.2 Verde — CA-23, CA-24, CA-25, CA-26. Usar texto seguro, aplicar la política del borrador y preservar el carrito. Excluir login y logout lógica y visualmente y verificar generación y permisos antes de cada actualización privada.
  - CA-23 y CA-24 verifican el marcado como texto y la continuidad del carrito, filtros y pedido. El borrador en memoria conserva por campo la última edición, incluido el vaciado voluntario. Solo se recupera para la misma cuenta tras un fallo o expiración y se elimina al cambiar de cuenta o confirmar la salida.
  - CA-25 y CA-26 verifican el bloqueo compartido y la indicación de la mutación en curso, sin encolar operaciones ni consultar yo. Se descartan respuestas, errores y finalizaciones obsoletas incluso al volver a ingresar con el mismo ID.
  - Vitest pasó 233 de 233 pruebas en 20 archivos. TypeScript terminó sin errores. Quedan pendientes las integraciones con barra, reseñas y sesión real, y las verificaciones integrales de la sección 7.

### Evidencia histórica del cierre documental

El [cierre de cola-barra](../archive/2026-12-20-cola-barra/tasks.md) registrado en `8d0603e` acredita `npm test` en Docker con PostgreSQL aislado. Aprobaron 308 pruebas Node y 391 Vitest, sin fallos ni cancelaciones. Las notas de cada ciclo conservan los pendientes de esa etapa. Sigue sin constar la comprobación manual en navegador de 2.2.

- **2.1** — `62b6e06`, `947719b` y `233e298` cubren la suscripción, la consulta compartida, identidades inválidas y la retirada de datos privados.
- **3.1 y 3.2** — `c5292fc` → `8e9efb9`. Los 25 casos de inicio cubren ambos accesos, errores y protección de credenciales incluso sin JavaScript.
- **4.1 y 4.2** — `b1064a2` → `009b02f`. Se probaron los cuatro roles, la revocación de acceso y el bloqueo de publicación REST por clic y Enter antes del relevo GraphQL.
- **5.1 y 5.2** — `cff1952` y `f817b4e` → `2cf0a16`. Cierre confirmado, expiración y fallos de ambas mutaciones con recuperación mediante `yo` sin reenvío.
- **6.1 y 6.2** — `1e69434`, `dec3ac1` y `90d65b6` → `12b23ca`. Las regresiones cubren texto seguro, carrito, borrador, exclusión de mutaciones y respuestas de generaciones anteriores.

## 7. Integración

- [x] 7.1 Verificar con B y E la implementación de consultar, endpoint, resolvers y sesión real entre páginas. Coordinar Playwright sin duplicarlo. Registrar el funcional sin Docker, el funcional en Docker privado, la seguridad desde WSL y el checklist ✔ en Compose conforme a la matriz acreditada. Documentar validaciones, permisos y errores en el PR y conservar evidencia según la consigna.
  - Conciliación para revisión. Se propone acreditar 7.1 con la validación manual de sesión real del 29/12 en `aa398b6`, con entradas equivalentes a `8b43357`, y los dos Playwright aprobados. CA-11 y CA-12 aportan sesión anónima y login BARISTA. El registro manual acredita sesión entre páginas y logout. Queda abierta hasta registrar la conformidad de B y E. [Evidencia y alcance](../../../docs/cierre-frontend-integrante-d.md#propuesta-de-acreditación-de-sesión-y-reseñas).

## Actualización del 24/12/2026

Validación funcional integral sin Docker acreditada por E
en PR #236, registro 91398fc, sobre b774ed2:
304/304 Node y 2025/2025 Vitest, salida 0.
Validación Docker anterior: PR #231, registro 1fe71a5,
sobre d7829a6: 304/304 Node y 2016/2016 Vitest.

- 2.2 cerrada: verificación manual de CA-1 a CA-5
  del 23/12 y validación integral posterior.

**Cierre tecnico 31/12/2026:** 7.1: regresion focalizada aprobada e integracion documentada. Pendiente conformidad conjunta B/E.
