(function () {
  'use strict';

  const consulta = 'query ConsultarSesion { yo { id usuario nombre rol } }';
  const iniciarSesion = `mutation IniciarSesion($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { id usuario nombre rol }
  }`;
  const receptores = new Set();
  let generacion = 0;
  let actual;
  let pendiente;

  function identidadValida(yo) {
    if (!yo || typeof yo.id !== 'string' || !yo.id.trim() ||
        typeof yo.usuario !== 'string' || !yo.usuario.trim() ||
        (yo.nombre !== null && typeof yo.nombre !== 'string') ||
        !['CLIENTE', 'MOZO', 'BARISTA', 'ADMIN'].includes(yo.rol)) {
      return null;
    }
    const { id, usuario, nombre, rol } = yo;
    return Object.freeze({ id, usuario, nombre, rol });
  }

  function publicar(estado, motivo, identidad = null, mensaje = '') {
    actual = Object.freeze({
      estado, identidad, generacion, motivo, mensaje,
      operacion: estado === 'verificando' ? 'verificar' : motivo === 'iniciando' ? 'iniciar' : null,
    });
    for (const receptor of receptores) receptor(actual);
  }

  async function recuperar(denegacion) {
    let datos;
    try {
      datos = await globalThis.consultar(consulta);
    } catch {
      publicar('no-verificada', 'error', null, 'No se pudo verificar la sesión.');
      return;
    }
    if (datos?.yo === null) {
      publicar('anonima', 'sin-sesion');
      return;
    }
    const identidad = identidadValida(datos?.yo);
    if (identidad) publicar('autenticada', denegacion ? 'FORBIDDEN' : 'recuperada', identidad, denegacion);
    else publicar('no-verificada', 'identidad-invalida', null, 'No se pudo verificar la sesión.');
  }

  function comprobar(denegacion = '') {
    if (pendiente) return pendiente;
    // Un receptor puede volver a verificar durante el aviso síncrono.
    const { promise, resolve, reject } = Promise.withResolvers();
    pendiente = promise.finally(() => { pendiente = null; });
    generacion++;
    try {
      if (denegacion) publicar('verificando', 'FORBIDDEN', actual.identidad, denegacion);
      else publicar('verificando', 'consulta');
      resolve(recuperar(denegacion));
    } catch (error) {
      reject(error);
    }
    return pendiente;
  }

  function verificar() {
    return comprobar();
  }

  function informarError(origen, error) {
    if (origen !== generacion || actual?.estado !== 'autenticada') return;
    if (error?.extensions?.code !== 'FORBIDDEN') return;
    return comprobar(error.message);
  }

  async function iniciar(usuario, contrasena) {
    if (actual?.estado !== 'anonima' || actual.operacion) return;
    if (!usuario || !contrasena) {
      publicar('anonima', 'incompleto', null, 'Completá el usuario y la contraseña.');
      return;
    }
    generacion++;
    publicar('anonima', 'iniciando');
    let datos;
    try {
      datos = await globalThis.consultar(iniciarSesion, { usuario, contrasena });
    } catch (error) {
      const codigo = error.extensions?.code;
      if (['UNAUTHENTICATED', 'BAD_USER_INPUT', 'TOO_MANY_REQUESTS'].includes(codigo)) {
        publicar('anonima', codigo, null, error.message);
      } else {
        publicar('no-verificada', 'error', null, error.message);
      }
      return;
    }
    const identidad = identidadValida(datos?.login);
    if (identidad) publicar('autenticada', 'inicio', identidad);
    else publicar('no-verificada', 'identidad-invalida', null, 'No se pudo verificar la sesión.');
  }

  function suscribir(receptor) {
    receptores.add(receptor);
    if (actual) receptor(actual);
    else verificar();
    return () => receptores.delete(receptor);
  }

  globalThis.sesion = Object.freeze({ suscribir, verificar, iniciar, informarError });
})();
