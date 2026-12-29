import fs from 'fs';
import path from 'path';
import express from 'express';
import type { ErrorRequestHandler, Express, RequestHandler } from 'express';
import helmet from 'helmet';
import { expressMiddleware } from '@apollo/server/express4';

import config from './config';
import { rutaNoEncontrada, manejadorErrores } from './middleware/errores';
import authRoutes from './routes/auth.routes';
import productosRoutes from './routes/productos.routes';
import pedidosRoutes from './routes/pedidos.routes';
import reportesRoutes from './routes/reportes.routes';
import comentariosRoutes from './routes/comentarios.routes';
import adminRoutes from './routes/admin.routes';
import debugRoutes from './routes/debug.routes';
import { crearContexto } from './graphql/contexto';
import { resolvers } from './graphql/resolvers';
import { errorConMensajeFijo } from './graphql/seguridad';
import { iniciarApolloParaExpress } from './graphql/servidor';
import type { ResolversGraphQL } from './graphql/servidor';

/**
 * Esquema y resolvers de /graphql (design, sección 2). Sin opciones se usa el
 * esquema real; los tests pasan un esquema chico propio.
 */
export interface OpcionesGraphQL {
  typeDefs?: string;
  resolvers?: ResolversGraphQL;
}

interface AppConApollo extends Express {
  detenerApollo(): Promise<void>;
}

/** Esquema real. La ruta es relativa a este archivo, no al directorio de trabajo. */
const RUTA_ESQUEMA = path.join(__dirname, 'graphql', 'schema.graphql');
const TIPOS_RESPUESTA_GRAPHQL = [
  'application/json; charset=utf-8',
  'application/graphql-response+json; charset=utf-8',
  'application/json; callbackSpec=1.0; charset=utf-8',
];

// Montado en /graphql, donde la ruta relativa del endpoint es "/".
const manejarExcesoGraphQL: ErrorRequestHandler = (err: unknown, req, res, next) => {
  if (
    req.method === 'POST' && req.path === '/' &&
    typeof err === 'object' && err !== null &&
    'type' in err && err.type === 'entity.too.large' &&
    'status' in err && err.status === 413
  ) {
    res.status(413).json({ errors: [errorConMensajeFijo('BAD_USER_INPUT')] });
    return;
  }
  next(err);
};

/**
 * Crea la app de Express con /graphql y las rutas REST (design, sección 1).
 * Es síncrona: el middleware espera el arranque de Apollo al recibir peticiones.
 */
export function crearApp(opciones: OpcionesGraphQL = {}): AppConApollo {
  const typeDefs = opciones.typeDefs ?? fs.readFileSync(RUTA_ESQUEMA, 'utf8');
  const { servidor, arranque } = iniciarApolloParaExpress({ typeDefs, resolvers: opciones.resolvers ?? resolvers });
  const middlewareGraphQL = arranque.then(() => expressMiddleware(servidor, { context: crearContexto }));
  void middlewareGraphQL.catch((error: unknown) => {
    const detalle = error instanceof Error ? error.message : String(error);
    servidor.logger.error(`No se pudo iniciar Apollo para Express. ${detalle}`);
  });

  const atenderGraphQL: RequestHandler = (req, res, next) => {
    void middlewareGraphQL.then(
      middleware => middleware(req, res, next),
      () => {
        const tipo = req.accepts(TIPOS_RESPUESTA_GRAPHQL) || TIPOS_RESPUESTA_GRAPHQL[0];
        res.status(500).type(tipo).json({ errors: [errorConMensajeFijo('INTERNAL_SERVER_ERROR')] });
      },
    ).catch(next);
  };

  const app = express();
  let cierre: Promise<void> | undefined;

  /**
   * FALLA — Ajustes de configuración (OWASP A05:2021)
   *
   * Faltan:
   *  - helmet (cabeceras de seguridad: CSP, X-Content-Type-Options, HSTS...)
   *  - límite de tamaño del cuerpo más estricto por ruta
   *  - rate limiting global
   *  - política de CORS restringida al propio origen
   *  - helmet CSP además sirve como capa extra frente al XSS
   */
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
          formAction: ["'self'"],
        },
      },
    })
  );

  // /graphql va antes del parser global: body-parser no vuelve a leer un cuerpo
  // ya leído, así que el límite que vale es el del primer parser.
  app.use(
    '/graphql',
    express.json({ limit: '100kb' }),
    manejarExcesoGraphQL,
    atenderGraphQL
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Archivos subidos por el panel de administración.
  app.use('/uploads', express.static(config.uploadsDir));

  // Sitio web estático
  app.use(express.static(path.join(__dirname, 'public')));

  // --- API --------------------------------------------------------------------
  app.get('/api/salud', (req, res) => {
    res.json({ ok: true, servicio: 'cafeteria-origen', hora: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/productos', productosRoutes);
  app.use('/api/pedidos', pedidosRoutes);
  app.use('/api/reportes', reportesRoutes);
  app.use('/api/comentarios', comentariosRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/_diagnostico', debugRoutes);

  app.use('/api', rutaNoEncontrada);

  app.use(manejadorErrores);

  return Object.assign(app, {
    detenerApollo() {
      return cierre ??= arranque.then(() => servidor.stop());
    },
  });
}

/** La app real: la usan src/server.ts y los tests. */
export default crearApp();
