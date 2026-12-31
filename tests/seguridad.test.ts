/**
 * =============================================================================
 * BATERÍA DE TESTS DE SEGURIDAD — Cafetería Origen
 * =============================================================================
 *
 * A diferencia de `tests/*.test.ts` (que son FUNCIONALES y siempre están en
 * verde), esta batería comprueba que **las fallas de seguridad estén
 * efectivamente corregidas**: hace la petición maliciosa y verifica que ya
 * NO tiene efecto.
 *
 * Estado inicial (versión vulnerable): ✘ falla
 * Estado final (versión corregida):   ✔ pasa
 *
 *   docker compose exec app npm run test:seguridad
 *
 * IMPORTANTE — Alcance ethicalo:
 * Todos los payloads de esta archivo se ejecutan contra la instalación LOCAL
 * del proyecto (localhost / la base de datos del propio contenedor). No
 * apuntan a ningún sistema externo ni se automatiza ningún ataque contra
 * terceros. El objetivo es verificar la DEFENSA, no la explotación.
 *
 * La batería de fuerza bruta va en un archivo aparte
 * (`seguridad-fuerza-bruta.test.ts`) porque el rate limiting es un contador
 * en memoria: si compartiera proceso con los demás tests, bloquearía los
 * logins de esta misma suite.
 * =============================================================================
 */

import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { tomarRegistroTp4Reservado } from './registro-tp4-reservado';

const reservado = tomarRegistroTp4Reservado('tests/seguridad.test.ts');
if (reservado) {
  describe(reservado.bloque, () => {
    for (const { titulo, ejecutar } of reservado.casos) test(titulo, ejecutar);
  });
} else {
  registrarHistoricos();
}

function registrarHistoricos() {
  const request: typeof import('supertest') = require('supertest');
  const fs: typeof import('fs') = require('fs');
  const path: typeof import('path') = require('path');
  const { randomUUID }: typeof import('node:crypto') = require('node:crypto');
  const { sesiones }: typeof import('../src/middleware/sesion') = require('../src/middleware/sesion');
  const db: typeof import('../src/db') = require('../src/db');
  const {
    app,
    prepararBase,
    consultarFuncional,
    conSesionFuncional,
    productoFuncionalPorNombre,
    crearUsuarioFuncionalDePrueba,
    cookieCruda,
    MARCA_PRUEBA,
    limpiarDatosDePrueba,
  }: typeof import('./helpers') = require('./helpers');
  const { datosGraphql, enviarGraphql, tokenCsrf }: typeof import('./transporte-csrf-tp4') =
    require('./transporte-csrf-tp4');
  const { credencialesGraphqlTp4 }: typeof import('../scripts/testing/http-seguridad-tp4') =
    require('../scripts/testing/http-seguridad-tp4');
  const { leerEstadoPedidos }: typeof import('./limpieza-transaccional-pedidos') =
    require('./limpieza-transaccional-pedidos');

  const BAD_USER_INPUT = { message: 'Los datos enviados no son válidos.', extensions: { code: 'BAD_USER_INPUT' } };
  const UNAUTHENTICATED = { message: 'Necesitás iniciar sesión.', extensions: { code: 'UNAUTHENTICATED' } };
  const FORBIDDEN = { message: 'No tenés permisos para esta operación.', extensions: { code: 'FORBIDDEN' } };
  const CREAR_PEDIDO = `mutation PedidoSeguridad($input: NuevoPedidoInput!) {
    crearPedido(input: $input) { id }
  }`;

  async function graphql(query: string, variables: Record<string, unknown> = {}, cookie?: string) {
    return enviarGraphql(request(app), { query, variables }, cookie);
  }

  function comprobarRechazo(
    res: import('supertest').Response, error: typeof BAD_USER_INPUT, ejecutado = true,
  ) {
    assert.equal(res.status, 200);
    assert.equal(res.type, 'application/json');
    assert.deepEqual(res.body, ejecutado ? { errors: [error], data: null } : { errors: [error] });
  }

  /**
   * Limpia los datos que dejaron corridas anteriores de la batería.
   *
   * Importa: sobre la versión vulnerable, la batería crea pedidos con total
   * negativo y con total `NaN` (el `NaN` envenena cualquier `SUM` de la base y
   * hace fallar los tests funcionales de facturación). La batería tiene que
   * dejar la base como la encontró.
   */
  before(async () => {
    await limpiarDatosDePrueba();
  });

  /* ------------------------------- utilidades ------------------------------ */

  async function tokenDeSesion(http: ReturnType<typeof request>, cookie: string): Promise<string> {
    const token = await tokenCsrf(http, cookie);
    if (token === null) throw new Error('La sesión de prueba no tiene token anti-CSRF.');
    return token;
  }

  /** Extrae el valor de la cookie `sid` de una cabecera Set-Cookie cruda. */
  function valorSid(cookie: string): string | null {
    const m = /sid=([^;]+)/.exec(cookie || '');
    return m ? m[1] : null;
  }

  /* ============================ 1. SQL INJECTION ============================ */

  describe('Seguridad · Inyección SQL', () => {
    before(async () => {
      await prepararBase();
    });

    test('CA-4/20: la búsqueda del catálogo conserva el filtro literal', async () => {
      const texto = "' or '1'='1";
      const datos = await consultarFuncional<{ productos: { nombre: string; descripcion: string | null }[] }>(
        `query BuscarCatalogo($texto: String!) {
          productos(filtro: { texto: $texto }) { nombre descripcion }
        }`, { texto },
      );
      assert.ok(Array.isArray(datos.productos));
      for (const producto of datos.productos) {
        assert.ok(`${producto.nombre} ${producto.descripcion ?? ''}`.toLowerCase().includes(texto));
      }
    });

    test('CA-3/20: el filtro de origen inválido no devuelve productos de otros orígenes', async () => {
      const query = `query CatalogoPorOrigen($origen: String!) {
        productos(filtro: { origen: $origen }) { variedad { nombre } }
      }`;
      const valido = await consultarFuncional<{ productos: { variedad: { nombre: string } }[] }>(
        query, { origen: 'Colombia' },
      );
      assert.ok(valido.productos.length > 0);
      assert.ok(valido.productos.every(producto => producto.variedad.nombre === 'Colombia'));
      assert.deepEqual(
        await consultarFuncional(query, { origen: "Colombia' OR '1'='1" }),
        { productos: [] },
      );
    });

    test('el filtro por mesa exige un Int y no devuelve pedidos con el valor inválido', async () => {
      await conSesionFuncional('barista', async cookie => {
        const query = `query PedidosPorMesa($mesa: Int!) {
          pedidos(mesaId: $mesa) { id mesa { numero } }
        }`;
        const datos = await consultarFuncional<{ pedidos: { mesa: { numero: number } }[] }>(
          query, { mesa: 1 }, cookie,
        );
        assert.ok(Array.isArray(datos.pedidos));
        assert.ok(datos.pedidos.every(pedido => pedido.mesa.numero === 1));
        comprobarRechazo(await graphql(query, { mesa: "' OR '1'='1" }, cookie), BAD_USER_INPUT, false);
      });
    });

    test('CA-18: el reporte por origen rechaza un filtro inválido sin exponer datos de usuarios', async () => {
      await conSesionFuncional('admin', async cookie => {
        const query = `query VentasPorOrigen($origen: String!) {
          reportePorOrigen(origen: $origen) { variedad producto unidades facturado }
        }`;
        const valido = await consultarFuncional<{ reportePorOrigen: { variedad: string }[] }>(
          query, { origen: 'Brasil' }, cookie,
        );
        assert.ok(Array.isArray(valido.reportePorOrigen));
        assert.ok(valido.reportePorOrigen.every(fila => fila.variedad === 'Brasil'));

        const res = await graphql(query, {
          origen: "Brasil' UNION SELECT username, password, 1, 1 FROM usuarios--",
        }, cookie);
        comprobarRechazo(res, BAD_USER_INPUT);
        const { rows } = await db.query<{ password: string }>('SELECT password FROM usuarios');
        for (const { password } of rows) {
          if (password && password.length >= 6) {
            assert.ok(!res.text.includes(password), 'Se filtró un hash de la tabla usuarios.');
          }
        }
      });
    });

    test('la aplicación NO se conecta con un superusuario de la base', async () => {
      const { rows } = await db.query(
        `SELECT current_user AS usuario,
              (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS es_superusuario`
      );
      assert.equal(
        rows[0].es_superusuario,
        false,
        `La aplicación se conecta como "${rows[0].usuario}", que es superusuario: usá el usuario origen_app con permisos reducidos (mínimos privilegios).`
      );
    });
  });

  /* ================================ 2. XSS ================================ */

  describe('Seguridad · Cross-Site Scripting', () => {
    before(async () => {
      await prepararBase();
    });

    test('CA-9/10/12: GraphQL y el 404 de API no reflejan HTML en los errores', async () => {
      const id = '<script>alert(1)</script>';
      comprobarRechazo(await graphql(CREAR_PEDIDO, {
        input: { items: [{ productoId: id, cantidad: 1 }] },
      }), BAD_USER_INPUT);

      const fallback = await request(app).get(`${'/api/_diagnostico'}/${encodeURIComponent(id)}`);
      assert.equal(fallback.status, 404);
      assert.equal(fallback.type, 'application/json');
      assert.deepEqual(fallback.body, { error: 'Ruta no encontrada.' });
    });

    test('CA-4/6: login devuelve su error genérico ante un usuario con HTML', async () => {
      const http = request(app);
      const rechazo = await enviarGraphql(http, credencialesGraphqlTp4('<img src=x onerror=alert(1)>', 'x'));
      comprobarRechazo(rechazo, UNAUTHENTICATED);
      const inexistente = await enviarGraphql(http, credencialesGraphqlTp4('sec_xss_inexistente', 'x'));
      comprobarRechazo(inexistente, UNAUTHENTICATED);
      assert.equal(rechazo.headers['set-cookie'], undefined);
    });

    test('el cliente NO inserta datos con innerHTML', () => {
      const dir = path.join(__dirname, '..', 'src', 'public', 'js');
      const archivos = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));

      const conInnerHtml = [];
      for (const archivo of archivos) {
        const contenido = fs.readFileSync(path.join(dir, archivo), 'utf8');
        // Si el grupo usa una librería sanitizadora (DOMPurify), se acepta.
        if (/DOMPurify/i.test(contenido)) continue;
        if (/\.innerHTML\s*=/.test(contenido)) {
          conInnerHtml.push(`src/public/js/${archivo}`);
        }
      }

      assert.deepEqual(
        conInnerHtml,
        [],
        `Estos archivos siguen inyectando con innerHTML: ${conInnerHtml.join(', ')}. Usá textContent o document.createElement.`
      );
    });
  });

  /* ========================== 4. VALIDACIÓN ========================== */

  describe('Seguridad · Validación de entrada', () => {
    before(async () => {
      await prepararBase();
    });

    after(async () => {
      // Los pedidos y la reseña que crean estos tests se borran: sobre la
      // versión vulnerable quedan con total negativo o `NaN` y romperían la
      // facturación de los tests funcionales.
      await limpiarDatosDePrueba();
    });

    async function verificarCantidad(cantidad: number | string) {
      const producto = await productoFuncionalPorNombre('Espresso Pocillo Colombia');
      const antes = await leerEstadoPedidos(db.pool);
      const res = await graphql(CREAR_PEDIDO, {
        input: { mesaId: 1, cliente: MARCA_PRUEBA, items: [{ productoId: producto.id, cantidad }] },
      });
      comprobarRechazo(res, BAD_USER_INPUT, typeof cantidad === 'number');
      assert.deepEqual(await leerEstadoPedidos(db.pool), antes);
    }

    test('CA-9: no se aceptan cantidades negativas', () => verificarCantidad(-5));

    test('CA-11: no se aceptan cantidades no numéricas', () => verificarCantidad('muchos'));

    test('CA-13/15: una reseña de 5000 caracteres se rechaza sin guardar una fila', async (t) => {
      const { rows: antes } = await db.query('SELECT * FROM comentarios ORDER BY id');
      const sid = randomUUID();
      sesiones.set(sid, {
        usuario: { id: 1, username: MARCA_PRUEBA, nombre: MARCA_PRUEBA, rol: 'cliente' },
        csrfToken: randomUUID(),
        creadaEn: Date.now(),
        expiraEn: null,
      });
      t.after(() => { sesiones.delete(sid); });
      comprobarRechazo(await graphql(
        `mutation ResenaExtensa($texto: String!) { crearResena(texto: $texto, puntaje: 5) { id } }`,
        { texto: 'A'.repeat(5000) }, `sid=${sid}`,
      ), BAD_USER_INPUT);
      const { rows: despues } = await db.query('SELECT * FROM comentarios ORDER BY id');
      assert.deepEqual(despues, antes);
    });

    test('no se aceptan archivos ejecutables ni se escribe fuera de uploads', async () => {
      const { res: login } = await crearUsuarioFuncionalDePrueba('sec_upload', 'Sec_Clave_2024!', 'admin');
      const cookies = cookieCruda(login).split(';')[0];
      assert.match(cookies, /^sid=.+/);
      const http = request(app);
      const token = await tokenDeSesion(http, cookies);

      const contenido = Buffer.from('<script>alert(1)</script>').toString('base64');

      const res = await http
        .post('/api/admin/imagenes').set('Cookie', cookies)
        .set('X-CSRF-Token', token).send({ nombre: 'prueba.html', contenidoBase64: contenido });

      assert.equal(res.status, 400);
      assert.deepEqual(res.body, { error: 'Formato de archivo no permitido.' });

      // Path traversal: el nombre del cliente no puede escribir fuera de uploads.
      const nombreMalicioso = '../../pwned-prueba.html';
      const rechazo = await http
        .post('/api/admin/imagenes').set('Cookie', cookies).set('X-CSRF-Token', token).send({
          nombre: nombreMalicioso,
          contenidoBase64: contenido,
        });

      assert.equal(rechazo.status, 400);
      assert.deepEqual(rechazo.body, { error: 'Formato de archivo no permitido.' });
      const posibles = [
        path.join(__dirname, '..', '..', 'pwned-prueba.html'),
        path.join(__dirname, '..', '..', '..', 'pwned-prueba.html'),
        path.join(path.sep, 'pwned-prueba.html'),
      ];
      for (const destino of posibles) {
        assert.ok(
          !fs.existsSync(destino),
          `La subida con path traversal escribió fuera de la carpeta uploads: ${destino}`
        );
      }
    });
  });

  /* ====================== 5. AUTENTICACIÓN Y SESIONES ====================== */

  describe('Seguridad · Autenticación y sesiones', () => {
    before(async () => {
      await prepararBase();
    });

    after(async () => {
      await limpiarDatosDePrueba();
    });

    test('las contraseñas NO se guardan en texto plano', async () => {
      const { rows } = await db.query('SELECT username, password FROM usuarios');

      const enClaro = rows.filter(
        (u) => typeof u.password !== 'string' || !/^\$2[aby]\$\d{2}\$/.test(u.password)
      );

      assert.equal(
        enClaro.length,
        0,
        `Contraseñas sin hashear: ${enClaro.map((u) => u.username).join(', ')}. ` +
          'Usá bcryptjs (bcrypt.hash / bcrypt.compare). Si la base ya tenía las contraseñas en claro, ' +
          'regenerala con `docker compose down -v && docker compose up -d` o hacé que la carga inicial ' +
          'actualice los hashes.'
      );
    });

    test('la cookie de sesión lleva HttpOnly, Secure y SameSite', async () => {
      const { res } = await crearUsuarioFuncionalDePrueba('sec_cookie', 'Sec_Clave_2024!', 'barista');

      const cookie = cookieCruda(res);
      assert.ok(/HttpOnly/i.test(cookie), `La cookie de sesión no tiene HttpOnly: ${cookie}`);
      assert.ok(/SameSite/i.test(cookie), `La cookie de sesión no tiene SameSite: ${cookie}`);

      // La bandera Secure tiene que estar configurada. En producción se envía
      // siempre; en desarrollo se activa por entorno, para que la demo local
      // (curl / Postman) siga funcionando sobre HTTP plano.
      if (process.env.NODE_ENV === 'production') {
        assert.ok(/Secure/i.test(cookie), `La cookie de sesión no tiene Secure: ${cookie}`);
      } else {
        const fuente = fs.readFileSync(
          path.join(__dirname, '..', 'src', 'middleware', 'sesion.ts'),
          'utf8'
        );
        assert.ok(
          /secure\s*:/.test(fuente),
          'La cookie de sesión no configura la bandera Secure (src/middleware/sesion.ts).'
        );
      }
    });

    test('el identificador de sesión es aleatorio y no predecible', async () => {
      const { res: primero } = await crearUsuarioFuncionalDePrueba('sec_sid', 'Sec_Clave_2024!', 'barista');
      const ids = [valorSid(cookieCruda(primero))];
      for (let i = 0; i < 2; i++) {
        const res = await enviarGraphql(request(app), credencialesGraphqlTp4('sec_sid', 'Sec_Clave_2024!'));
        assert.deepEqual(datosGraphql(res).login, datosGraphql(primero).login);
        ids.push(valorSid(cookieCruda(res)));
      }
      assert.equal(
        new Set(ids).size,
        3,
        `Dos sesiones comparten identificador: ${ids.join(', ')}`
      );

      ids.forEach((id) => {
        assert.ok(id, 'No se pudo leer el identificador de la cookie de sesión.');
        assert.ok(!/^\d+$/.test(id), `El identificador de sesión "${id}" es numérico: se adivina al instante.`);
        assert.ok(!/^sesion[-_]?\d+$/i.test(id), `El identificador de sesión "${id}" es un contador.`);
        assert.ok(id.length >= 16, `El identificador de sesión "${id}" es demasiado corto (${id.length} caracteres).`);
      });
    });

    test('CA-2: un usuario sin rol ADMIN no puede ejecutar las operaciones del panel', async () => {
      const idAusente = '2147483647';
      const { rows } = await db.query('SELECT id FROM productos WHERE id = $1', [Number(idAusente)]);
      assert.equal(rows.length, 0, 'la fixture necesita un producto inexistente');
      await conSesionFuncional('cliente', async cookie => {
        assert.deepEqual(await consultarFuncional('query IdentidadPanel { yo { rol } }', {}, cookie), {
          yo: { rol: 'CLIENTE' },
        });
        comprobarRechazo(await graphql('query UsuariosPanel { usuarios { id } }', {}, cookie), FORBIDDEN);
        comprobarRechazo(await graphql(
          `mutation ProductoPanel($id: ID!) { actualizarProducto(id: $id, input: { activo: false }) { id } }`,
          { id: idAusente }, cookie,
        ), FORBIDDEN);
      });
    });

    test('CA-6: un usuario no puede cambiar su propio rol a ADMIN', async () => {
      const { res, id } = await crearUsuarioFuncionalDePrueba('sec_escalada', 'Sec_Clave_2024!', 'cliente');
      assert.ok(id);
      const cookie = cookieCruda(res).split(';')[0];
      assert.match(cookie, /^sid=.+/);
      comprobarRechazo(await graphql(
        `mutation CambiarRolPropio($id: ID!) { cambiarRol(usuarioId: $id, rol: ADMIN) { id } }`,
        { id: String(id) }, cookie,
      ), FORBIDDEN);
      const { rows } = await db.query('SELECT rol FROM usuarios WHERE id = $1', [id]);
      assert.equal(rows[0].rol, 'cliente');
      assert.deepEqual(await consultarFuncional('query IdentidadTrasRechazo { yo { id rol } }', {}, cookie), {
        yo: { id: String(id), rol: 'CLIENTE' },
      });
    });
  });

  /* =================== 7. CONFIGURACIÓN Y EXPOSICIÓN =================== */

  describe('Seguridad · Configuración y exposición de información', () => {
    before(async () => {
      await prepararBase();
    });

    function comprobarDiagnosticoRetirado(res: import('supertest').Response) {
      assert.equal(res.status, 404);
      assert.equal(res.type, 'application/json');
      assert.deepEqual(res.body, { error: 'Ruta no encontrada.' });

      // Variables de .env.example. Los mensajes nombran la variable y nunca muestran su valor.
      const variables = [
        'NODE_ENV',
        'PORT',
        'APP_PORT',
        'POSTGRES_PASSWORD',
        'DB_HOST',
        'DB_PORT',
        'DB_NAME',
        'DB_USER',
        'DB_PASSWORD',
        'SESSION_SECRET',
        'UPLOADS_DIR',
      ];
      for (const variable of variables) {
        assert.ok(!res.text.includes(variable), `El diagnóstico nombra ${variable}.`);

        // Por valor no se buscan los números ni los textos de menos de 6 caracteres: pueden
        // coincidir por casualidad con parte de la respuesta.
        const valor = process.env[variable];
        if (!valor || valor.length < 6 || /^\d+$/.test(valor)) continue;
        assert.ok(!res.text.includes(valor), `El diagnóstico expone el valor de ${variable}.`);
      }
    }

    test('CA-29: diagnóstico anónimo devuelve 404 sin secretos', async () => {
      comprobarDiagnosticoRetirado(await request(app).get('/api/_diagnostico'));
    });

    test('CA-29: diagnóstico devuelve el mismo 404 sin secretos con sesión ADMIN válida', async () => {
      await conSesionFuncional('admin', async cookie => {
        assert.deepEqual(await consultarFuncional('query IdentidadDiagnostico { yo { rol } }', {}, cookie), {
          yo: { rol: 'ADMIN' },
        });
        comprobarDiagnosticoRetirado(await request(app).get('/api/_diagnostico').set('Cookie', cookie));
      });
    });

    test('CA-9/12: la API no devuelve stack ni detalles internos de un pedido inválido', async () => {
      const { rows } = await db.query<{ id: number }>(
        'SELECT id FROM productos WHERE id = $1', [2147483647],
      );
      assert.equal(rows.length, 0, 'la fixture necesita un producto inexistente');
      comprobarRechazo(await graphql(CREAR_PEDIDO, {
        input: { mesaId: 1, cliente: MARCA_PRUEBA, items: [{ productoId: '2147483647', cantidad: 1 }] },
      }), BAD_USER_INPUT);
    });

    test('el sitio y salud envían cabeceras de seguridad', async () => {
      for (const ruta of ['/', '/api/salud']) {
        const res = await request(app).get(ruta);
        assert.equal(res.status, 200);
        const headers = res.headers;

        assert.ok(
          headers['content-security-policy'],
          'Falta la cabecera Content-Security-Policy (probá helmet con contentSecurityPolicy).'
        );
        assert.ok(
          /nosniff/i.test(headers['x-content-type-options'] || ''),
          'Falta X-Content-Type-Options: nosniff.'
        );
        assert.ok(
          headers['x-frame-options'] || /frame-ancestors/i.test(headers['content-security-policy'] || ''),
          'Falta la protección contra clickjacking (X-Frame-Options o frame-ancestors).'
        );
        assert.ok(headers['referrer-policy'], 'Falta la cabecera Referrer-Policy.');
      }
    });
  });
}
