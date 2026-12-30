# Diseño del cierre de Apollo

## Contexto

`crearApp` construye Express de forma síncrona y monta `expressMiddleware` con el Apollo que inicia `crearServidor` en segundo plano. El export por defecto se crea por esa misma vía. Apollo 4.13.0 rechaza `stop()` si todavía se está iniciando y su método actual de arranque en segundo plano devuelve `void`.

## Objetivo y alcance

El cierre pertenece a la instancia Apollo montada en cada Express. Supertest recibe directamente esa aplicación y administra su servidor HTTP transitorio. El cierre de Apollo no administra el listener de `src/server.ts`, PostgreSQL, sesiones ni procesos de los runners.

## Decisiones

- Incorporar `detenerApollo(): Promise<void>` al tipo Express devuelto por `crearApp`, con una función ligada a su instancia Apollo. El export por defecto recibe el método por la misma vía. Devolver un objeto contenedor obligaría a adaptar los consumidores de Express.
- Conservar una promesa del arranque en la ruta usada por `crearApp` mediante la API pública `start()` de Apollo. Construir el servidor de forma síncrona con la configuración compartida de `crearServidor`. Mantener para sus consumidores directos la firma, el retorno Apollo y el arranque en segundo plano de hoy. La ruta de Express conserva el arranque asíncrono y desactiva los manejadores automáticos de señales que `start()` podría registrar.
- Montar el adaptador Express en su posición actual y delegar en `expressMiddleware` una vez listo, con el mismo `crearContexto`. Las peticiones iniciales esperan el arranque. Un fallo del constructor se propaga al crear la app. Un fallo asíncrono se registra en el servidor y conserva el rechazo HTTP 500 con el error fijo de GraphQL para las peticiones que llegan a Apollo.
- Reutilizar la promesa de cierre por app. Esa promesa espera el arranque y luego el `stop()` del mismo Apollo. Si falla el arranque o el cierre, la promesa rechaza para que el teardown reporte el fallo. El mecanismo usa APIs públicas y funciona al importar la app sin tener que enviar una petición de preparación.

## Riesgos y verificación

- Una ruta bloqueada también podría impedir la ejecución de una consulta. La prueba de regresión debe comprobar la respuesta exitosa antes del cierre, el rechazo de Apollo tras el cierre y una llamada real a `stop()` que complete. La prueba puede observar el método dejando que se ejecute su implementación.
- Registrar el cierre de todas las apps que cree o importe cada prueba, incluida la instancia por defecto, antes de las aserciones. Esperar todos los cierres aunque falle una aserción o uno de los cierres. Usar consultas sin acceso a PostgreSQL y conservar las protecciones y guardas vigentes.
