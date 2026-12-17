# Tareas de sesión

Cada prueba cita su CA-N. Mantener las regresiones correctas del TP4 aunque pasen desde el principio. Registrar el rojo real de las funcionalidades nuevas antes del verde, en commits separados. No alterar pruebas para que pasen. Ante una prueba incorrecta, corregir primero la especificación en un commit propio. Ejecutar npm test antes de marcar tareas. Cada criterio requiere al menos una prueba identificada en su ciclo. Un fallo de infraestructura no cuenta como rojo. Registrar el bloqueo y repetir con el entorno operativo. No duplicar pruebas de backend ni del cliente GraphQL.

## 1. Preparación

- [ ] 1.1 Verificar aprobación por PR y acuerdo de accesos con el equipo. Coordinar el bloqueo y relevo de reseñas, la futura sección de cuenta, CSRF, ruta de subida, centralización REST e invalidación de tokens con los responsables.
- [ ] 1.2 Coordinar Vitest y DOM con E, aislamiento de globales y almacenamiento, simulación de consultar y línea de base sin Docker. Evitar duplicar pruebas de transporte y backend.

## 2. Recuperación e identidad

- [ ] 2.1 Rojo — CA-1, CA-2, CA-3, CA-4, CA-5. Probar suscripciones y cancelación, consulta única, null, nombre opcional, campos ausentes, tipos inválidos, roles desconocidos y datos privados visibles al fallar.
  - Vitest registró 32 fallos por ausencia de sesión (62b6e06), dos regresiones de consulta duplicada y datos obsoletos (947719b) y tres de convivencia temporal con REST (233e298).
- [ ] 2.2 Verde — CA-1, CA-2, CA-3, CA-4, CA-5. Integrar sesion.js, validar la identidad y notificar estados y generación con retirada de datos privados y verificación manual.
  - Pasaron los 37 casos de sesión en jsdom, incluidos los cinco de regresión, y los 117 casos de Vitest en total. TypeScript pasó sin errores. Quedan pendientes la comprobación manual en navegador y la ejecución de `npm test` con una base aislada antes de marcar tareas.

## 3. Inicio y credenciales

- [ ] 3.1 Rojo — CA-6, CA-7, CA-8, CA-9, CA-10, CA-11, CA-12. Probar acceso desde navegación, reseñas y panel, credenciales vacías, contraseña exacta, errores públicos, ausencia de credenciales de prueba, envío sin JavaScript, limpieza y no persistencia.
  - En c5292fc fallaron 24 de los 25 casos nuevos. El formulario propio del panel ya cumplía CA-6. Pasaron los 117 casos anteriores.
- [ ] 3.2 Verde — CA-6, CA-7, CA-8, CA-9, CA-10, CA-11, CA-12. Integrar la sección pública y el panel con IniciarSesion. Evitar envío por URL, proteger credenciales y retirar las de demostración.
  - Pasaron los 25 casos del ciclo, los 141 de Vitest en total y el chequeo de TypeScript. Se comprobó en jsdom con el cliente compartido y transporte simulado que ambas pantallas ejecutan una consulta inicial y una mutación por intento, con documentos válidos según el SDL.
  - CA-9 sustituye la regresión temporal de login REST. Verifica que el panel muestra la identidad confirmada y la comparte con los suscriptores sin repetir la consulta de sesión. Se conservan las dos pruebas de logout REST. Queda pendiente ejecutar `npm test` antes de marcar las tareas.

## 4. Roles e integración

- [ ] 4.1 Rojo — CA-13, CA-14, CA-15, CA-16, CA-17, CA-18. Simular los cuatro roles y FORBIDDEN. Verificar accesos, ausencia de cargas indebidas y bloqueo REST por clic y Enter incluso con sesión.
  - Vitest registró 149 pruebas aprobadas y 15 fallos esperados de CA-17 y CA-18. Los cuatro roles se verificaron sobre la identidad y el acceso al panel existente.
- [ ] 4.2 Verde — CA-13, CA-14, CA-15, CA-16, CA-17, CA-18. Condicionar el panel, comunicar permisos, invalidar accesos revocados y bloquear publicación heredada hasta el relevo seguro.
  - Vitest aprobó 164 de 164 pruebas y TypeScript pasó sin errores. CA-17 conserva lectura y borrador sin publicar por REST. En CA-18, FORBIDDEN limpia los datos privados, descarta respuestas obsoletas y comparte una única reverificación sin cerrar la sesión por el error.
  - Siguen pendientes los acuerdos grupales de CA-13 a CA-16, la integración con frontend-barra y frontend-resenas y la verificación integral con npm test en una base aislada.

## 5. Cierre y expiración

- [ ] 5.1 Rojo — CA-19, CA-20, CA-21, CA-22. Simular logout confirmado, expiración, resultados inválidos y fallos de red o internos en ambas mutaciones. Verificar retirada de datos privados y recuperación mediante yo.
- [ ] 5.2 Verde — CA-19, CA-20, CA-21, CA-22. Integrar CerrarSesion y distinguir expiración de salida explícita. Permitir verificar incertidumbre sin reenvío y limpiar el borrador solo cuando corresponda.

## 6. Seguridad y concurrencia

- [ ] 6.1 Rojo — CA-23, CA-24, CA-25, CA-26. Probar marcado, continuidad pública, borrador anónimo, expiración, fallo, salida y cambio de cuenta. Forzar clics, Enter y llamadas cruzadas. Resolver éxitos y errores antiguos tras cierre, cambio de cuenta, pérdida de permisos y nuevo login del mismo ID.
- [ ] 6.2 Verde — CA-23, CA-24, CA-25, CA-26. Usar texto seguro, aplicar la política del borrador y preservar el carrito. Excluir login y logout lógica y visualmente y verificar generación y permisos antes de cada actualización privada.

## 7. Integración

- [ ] 7.1 Verificar con B y E la implementación de consultar, endpoint, resolvers y sesión real entre páginas. Coordinar Playwright sin duplicarlo. Registrar npm test sin Docker y los tres comandos de AGENTS.md en Docker. Documentar validaciones, permisos y errores en el PR y conservar evidencia según la consigna.
