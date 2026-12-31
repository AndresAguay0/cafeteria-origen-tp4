# Diseño del rechazo por tamaño

## Context

En `src/app.ts`, el parser JSON de /graphql aplica `100kb` antes de expressMiddleware y del parser general de `1mb`. El exceso llega a `manejadorErrores` antes de Apollo. El diseño archivado de servidor-graphql dejó pendiente el contrato del 413. El último criterio consolidado es CA-17.

## Goals / Non-Goals

Conservar un único límite, normalizar el rechazo y demostrar que la operación no se ejecuta. Quedan fuera el JSON mal formado, GET, cambios de permisos, otros límites y modificaciones del SDL. El rechazo sucede en la capa HTTP.

## Decisions

- Conservar el orden y el parser existentes. `100kb` equivale a 100 KiB, con 102 400 bytes incluidos. Medir el JSON completo en UTF-8, incluida su envoltura. No agregar un segundo conteo en la aplicación.
- Acotar el manejo al error de tamaño del parser de POST /graphql (tipo `entity.too.large`, estado 413), inmediatamente después del parser y antes de Apollo. Delegar cualquier otro error al flujo vigente. Mantener intacto el manejador general.
- Reutilizar el formateo fijo de BAD_USER_INPUT de `seguridad.ts` mediante una función común, sin duplicar el literal ni enviar el error original. La decisión 30 fija el mensaje. Las decisiones 31 y 34 orientan la normalización y la conservación del estado HTTP. El 413 se formaliza en este delta.
- Usar Supertest local con la aplicación exportada para CA-18 a CA-22 y CA-24. Preparar una consulta válida de `yo` sin cookie y ajustar con espacios JSON permitidos. Serializar una sola vez, verificar la longitud UTF-8 del cuerpo final y enviar esos mismos bytes como application/json. Incluir una marca multibyte en un comentario GraphQL válido para CA-22.
- Para CA-23 observar las llamadas al resolver real `Query.yo` antes de crear la aplicación mediante `crearApp()` sin opciones. Conservar su ejecución original, comprobar una llamada de control, comparar el contador después del rechazo y restaurar la instrumentación al terminar. Sin esquema alternativo, base de datos ni servicios externos.
- Para CA-24 comparar dos POST JSON a una ruta inexistente bajo /api, uno pequeño y otro de 102 401 bytes. Ambos deben alcanzar el mismo 404 de Express. Verificar también la respuesta habitual de GET /api/salud.

## Risks / Trade-offs

Una segunda serialización cambiaría la frontera medida. La comparación del cuerpo completo del 413 detecta campos inesperados. El control positivo de CA-23 evita aceptar un contador desconectado. El ajuste del formato 413 afecta a quienes lean el antiguo campo `error`. No requiere migración de datos.
