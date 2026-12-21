# Playwright E2E — Preparación de CA-11 y CA-12

Fecha: 21/12/2026.

Se prepararon los recorridos de cliente y barista
según la especificación aprobada en el PR #145.

Se revisaron los contratos y localizadores reales.
Para carrito y seguimiento se consultó la rama
de integración de D en 58186bf, sin incorporarla.

Validaciones manuales:
- Typecheck estricto: salida 0.
- Descubrimiento de cliente.e2e.ts: salida 0.
- Descubrimiento de barra.e2e.ts: salida 0.
- git diff --check: sin errores.

La contraseña de la barista se limita al proceso
Node del recorrido correspondiente. Su protección
efectiva debe comprobarse durante la ejecución real.

No se ejecutaron mutaciones, PostgreSQL ni Chromium
durante esta etapa. La reserva continúa deshabilitada.

Pendientes: integración del frontend, autorización
del entorno, ejecución real y acreditación de los CA.
No se atribuye resultado rojo ni verde funcional.