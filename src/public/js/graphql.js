globalThis.consultar = async function consultar(operacion, variables = {}) {
  const respuesta = await fetch('/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ query: operacion, variables }),
  });
  const { data, errors } = await respuesta.json();
  if (Array.isArray(errors) && errors.length > 0) {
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
  return data;
};
