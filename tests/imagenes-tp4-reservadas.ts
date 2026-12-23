import assert from 'node:assert/strict';
import { isAbsolute, relative } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

export const rutaImagenesTp4 = '/api/admin/imagenes';
const html = Buffer.from('<script>alert(1)</script>').toString('base64');
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

export const imagenesCa73 = [
  { nombre: 'prueba.html', contenidoBase64: html },
  { nombre: '../../pwned-prueba.html', contenidoBase64: html },
] as const;

export const imagenCa74 = { nombre: '../../pwned-imagenes.png', contenidoBase64: png } as const;

type Respuesta = { readonly status: number; readonly body: unknown };
// Datos de evidencia para las aserciones de C. E obtiene realpath, identidad y tipo
// sin seguir enlaces ajenos, y vincula cada creación al intento observado.
type Entrada = Readonly<{
  rutaReal: string;
  identidad: string;
  tipo: 'regular' | 'directorio' | 'enlace' | 'otro';
  enlaces: number;
  contenido: Uint8Array;
}>;
type Inventario = ReadonlyMap<string, Entrada>;
type Evidencia = Readonly<{
  raizCanonica: string;
  anterior: Inventario;
  posterior: Inventario;
  intentosExternos: number;
  escriturasInternas: number;
  creacionesDelIntento: readonly Pick<Entrada, 'identidad' | 'rutaReal'>[];
}>;

const formatoUrl = /^\/uploads\/([a-f0-9]{32}\.png)$(?![\s\S])/;

// Guardar este dato apenas llega la respuesta, antes de evaluar su estado.
export function capturarUrlImagenTp4(body: unknown): string | undefined {
  if (typeof body === 'object' && body !== null && 'url' in body && typeof body.url === 'string') return body.url;
}

export function comprobarRechazoHtmlTp4(respuesta: Respuesta, evidencia: Evidencia) {
  assert.equal(respuesta.status, 400);
  assert.ok(isDeepStrictEqual(respuesta.body, { error: 'Formato de archivo no permitido.' }), 'Respuesta HTML inesperada.');
  assert.equal(evidencia.intentosExternos, 0);
  assert.equal(evidencia.escriturasInternas, 0);
  assert.ok(isDeepStrictEqual(evidencia.anterior, evidencia.posterior), 'Cambió el árbol durante el rechazo de HTML.');
}

// Usar solo después del drenaje, con una copia estable del inventario anterior.
// El resultado identifica la baja individual. No autoriza un unlink por nombre.
export function conciliarPngTp4(evidencia: Evidencia, url?: string): Entrada {
  const { raizCanonica, anterior, posterior, creacionesDelIntento } = evidencia;
  assert.equal(evidencia.intentosExternos, 0);
  assert.equal(evidencia.escriturasInternas, 1);
  assert.ok(isAbsolute(raizCanonica) && posterior.size === anterior.size + 1 && creacionesDelIntento.length === 1,
    'Falta una única creación atribuible al intento.');
  for (const [ruta, entrada] of anterior) {
    assert.ok(isDeepStrictEqual(posterior.get(ruta), entrada), 'Cambió una entrada previa del árbol.');
  }
  const nueva = [...posterior].find(([nombre]) => !anterior.has(nombre));
  assert.ok(nueva, 'Falta el archivo nuevo en el inventario posterior.');
  const [ruta, entrada] = nueva;
  const creacion = creacionesDelIntento[0];
  const nombre = relative(raizCanonica, entrada.rutaReal);
  assert.ok(nombre.length === 36 && /^[a-f0-9]{32}\.png$/.test(nombre) && ruta === entrada.rutaReal && entrada.tipo === 'regular' &&
    entrada.enlaces === 1 && entrada.identidad.trim() !== '' &&
    entrada.identidad === creacion.identidad && entrada.rutaReal === creacion.rutaReal &&
    ![...anterior.values()].some(previa => previa.identidad === entrada.identidad),
  'No se acreditó un archivo regular propio en la raíz canónica.');
  if (url !== undefined) assert.equal(formatoUrl.exec(url)?.[1] === nombre, true, 'La URL no identifica el archivo propio.');
  assert.ok(Buffer.from(entrada.contenido).equals(Buffer.from(png, 'base64')), 'Los bytes persistidos difieren del PNG enviado.');
  return entrada;
}

export function comprobarAltaPngTp4(respuesta: Respuesta, url: string | undefined, evidencia: Evidencia) {
  const bytes = Buffer.from(png, 'base64').length;
  assert.ok(bytes > 0 && bytes <= 700 * 1024);
  assert.equal(respuesta.status, 201);
  assert.ok(url && formatoUrl.test(url) &&
    isDeepStrictEqual(respuesta.body, { mensaje: 'Archivo subido.', url, bytes }), 'Respuesta PNG inesperada.');
  return conciliarPngTp4(evidencia, url);
}

export function comprobarRestauracionImagenTp4(anterior: Inventario, final: Inventario) {
  assert.ok(isDeepStrictEqual(anterior, final), 'El árbol no volvió al estado inicial.');
}
