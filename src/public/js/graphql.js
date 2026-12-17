globalThis.consultar = async function consultar(operacion, variables = {}) {
  const respuesta = await fetch('/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ query: operacion, variables }),
  });
  const { data } = await respuesta.json();
  return data;
};
