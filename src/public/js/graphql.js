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
