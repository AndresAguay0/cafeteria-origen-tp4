globalThis.consultar = async function consultar(operacion, variables = {}) {
  const opciones = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ query: operacion, variables }),
  };
  let respuesta;
  try {
    respuesta = await fetch('/graphql', opciones);
  } catch {
    throw new Error('No se pudo conectar con el servidor.');
  }

  const respuestaInvalida = 'Respuesta inválida del servidor.';
  const esObjeto = valor => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
  let cuerpo;
  try {
    cuerpo = await respuesta.json();
  } catch {
    throw new Error(respuestaInvalida);
  }

  if (!esObjeto(cuerpo)) throw new Error(respuestaInvalida);
  const { data, errors = [] } = cuerpo;
  if (!Array.isArray(errors) || !errors.every(esObjeto)) {
    throw new Error(respuestaInvalida);
  }
  if (errors.length > 0) {
    const { extensions, message } = errors[0];
    const codigo = extensions?.code;
    const esperado = [
      'BAD_USER_INPUT',
      'UNAUTHENTICATED',
      'FORBIDDEN',
      'NOT_FOUND',
      'TOO_MANY_REQUESTS',
    ].includes(codigo);

    let mensaje = 'Error interno.';
    if (esperado) {
      mensaje = typeof message === 'string' && message.trim()
        ? message
        : 'No se pudo completar la operación.';
    }

    const error = new Error(mensaje);
    error.extensions = { code: esperado ? codigo : 'INTERNAL_SERVER_ERROR' };
    throw error;
  }
  if (!respuesta.ok || !esObjeto(data)) throw new Error(respuestaInvalida);
  return data;
};

globalThis.subirImagen = async function subirImagen(
  entrada,
  csrfToken
) {
  if (
    typeof csrfToken !== 'string' ||
    !csrfToken.trim() ||
    /[\u0000-\u001f\u007f-\u009f]/.test(csrfToken)
  ) {
    throw new Error('Token CSRF inválido o faltante.');
  }

  if (
    typeof entrada?.nombre !== 'string' ||
    typeof entrada?.contenidoBase64 !== 'string'
  ) {
    throw new Error('Datos de imagen inválidos.');
  }

  const opciones = {
    method: 'POST',
    credentials: 'same-origin',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify({
      nombre: entrada.nombre,
      contenidoBase64: entrada.contenidoBase64,
    }),
  };

  let respuesta;

  try {
    respuesta = await fetch(
      '/api/admin/imagenes',
      opciones
    );
  } catch {
    throw new Error('No se pudo conectar con el servidor.');
  }

  if (
    respuesta.status === 401 ||
    respuesta.status === 403
  ) {
    const error = new Error(
      respuesta.status === 401
        ? 'La sesión no está autenticada.'
        : 'No tenés permiso para completar la subida.'
    );

    error.extensions = {
      code: respuesta.status === 401
        ? 'UNAUTHENTICATED'
        : 'FORBIDDEN',
    };

    throw error;
  }

  if (respuesta.status !== 201) {
    throw new Error('No se pudo completar la subida.');
  }

  let cuerpo;

  try {
    cuerpo = await respuesta.json();
  } catch {
    throw new Error('Respuesta inválida del servidor.');
  }

  if (
    cuerpo === null ||
    typeof cuerpo !== 'object' ||
    Array.isArray(cuerpo)
  ) {
    throw new Error('Respuesta inválida del servidor.');
  }

  const { url, bytes } = cuerpo;

  const urlValida =
    typeof url === 'string' &&
    url === url.trim() &&
    /^\/uploads\/[0-9a-f]{32}\.(png|jpg|webp)$/.test(url);

  const bytesValidos =
    Number.isInteger(bytes) &&
    bytes >= 1 &&
    bytes <= 716800;

  if (!urlValida || !bytesValidos) {
    throw new Error('Respuesta inválida del servidor.');
  }

  return { url, bytes };
};