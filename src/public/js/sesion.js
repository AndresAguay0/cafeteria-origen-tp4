(function () {
  'use strict';

  const consulta = 'query ConsultarSesion { yo { id usuario nombre rol } }';
  const cerrarSesion = 'mutation CerrarSesion { logout }';
  const iniciarSesion = `mutation IniciarSesion($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { id usuario nombre rol }
  }`;
  const receptores = new Set();
  let generacion = 0;
  let actual;
  let pendiente;
  let cierreIncierto = false;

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
      operacion: motivo === 'cerrando' ? 'cerrar' : estado === 'verificando' ? 'verificar'
        : motivo === 'iniciando' ? 'iniciar' : null,
    });
    const aviso = actual;
    for (const receptor of receptores) {
      if (actual !== aviso) break;
      receptor(aviso);
    }
  }

  async function recuperar(denegacion, origen) {
    let datos;
    try {
      datos = await globalThis.consultar(consulta);
    } catch {
      if (origen !== generacion) return;
      publicar('no-verificada', 'error', null, 'No se pudo verificar la sesión.');
      return;
    }
    if (origen !== generacion) return;
    if (datos?.yo === null) {
      const motivo = cierreIncierto ? 'ausencia-tras-cierre' : 'sin-sesion';
      cierreIncierto = false;
      publicar('anonima', motivo);
      return;
    }
    const identidad = identidadValida(datos?.yo);
    if (!identidad) {
      publicar('no-verificada', 'identidad-invalida', null, 'No se pudo verificar la sesión.');
      return;
    }
    cierreIncierto = false;
    publicar('autenticada', denegacion ? 'FORBIDDEN' : 'recuperada', identidad, denegacion);
  }

  function comprobar(denegacion = '') {
    if (actual?.operacion === 'iniciar' || actual?.operacion === 'cerrar') return Promise.resolve();
    if (pendiente) return pendiente;
    // Un receptor puede volver a verificar durante el aviso síncrono.
    const { promise, resolve, reject } = Promise.withResolvers();
    const enCurso = promise.finally(() => {
      if (pendiente === enCurso) pendiente = null;
    });
    pendiente = enCurso;
    const origen = ++generacion;
    try {
      if (denegacion) publicar('verificando', 'FORBIDDEN', actual.identidad, denegacion);
      else publicar('verificando', 'consulta');
      resolve(recuperar(denegacion, origen));
    } catch (error) {
      reject(error);
    }
    return enCurso;
  }

  function verificar() {
    return comprobar();
  }

  function informarError(origen, error) {
    if (origen !== generacion || actual?.estado !== 'autenticada') return;
    if (error?.extensions?.code === 'UNAUTHENTICATED') {
      pendiente = null;
      generacion++;
      publicar('anonima', 'expirada', null, error.message);
      return;
    }
    if (error?.extensions?.code !== 'FORBIDDEN') return;
    return comprobar(error.message);
  }

  // El aviso reserva la operación antes de notificar a cualquier consumidor.
  function comenzarMutacion(estado, motivo, mensaje) {
    pendiente = null;
    const origen = ++generacion;
    publicar(estado, motivo, null, mensaje);
    return origen;
  }

  async function iniciar(usuario, contrasena) {
    if (actual?.estado !== 'anonima' || actual.operacion) return;
    if (!usuario || !contrasena) {
      publicar('anonima', 'incompleto', null, 'Completá el usuario y la contraseña.');
      return;
    }
    const origen = comenzarMutacion('anonima', 'iniciando', 'Iniciando sesión…');
    let datos;
    try {
      datos = await globalThis.consultar(iniciarSesion, { usuario, contrasena });
    } catch (error) {
      if (origen !== generacion) return;
      const codigo = error.extensions?.code;
      if (['UNAUTHENTICATED', 'BAD_USER_INPUT', 'TOO_MANY_REQUESTS'].includes(codigo)) {
        publicar('anonima', codigo, null, error.message);
      } else {
        publicar('no-verificada', 'error', null, error.message);
      }
      return;
    }
    if (origen !== generacion) return;
    const identidad = identidadValida(datos?.login);
    if (identidad) publicar('autenticada', 'inicio', identidad);
    else publicar('no-verificada', 'identidad-invalida', null, 'No se pudo verificar la sesión.');
  }

  async function cerrar() {
    if (actual?.estado !== 'autenticada' || actual.operacion) return;
    const origen = comenzarMutacion('verificando', 'cerrando', 'Cerrando sesión…');
    let datos;
    try {
      datos = await globalThis.consultar(cerrarSesion);
    } catch {
      // El servidor pudo completar la mutación aunque no llegara la respuesta.
    }
    if (origen !== generacion) return;
    if (datos?.logout === true) {
      publicar('anonima', 'cierre');
      return;
    }
    cierreIncierto = true;
    publicar('no-verificada', 'cierre-incierto', null, 'No se pudo confirmar el cierre. Volvé a verificar la sesión.');
  }

  function suscribir(receptor) {
    receptores.add(receptor);
    if (actual) receptor(actual);
    else verificar();
    return () => receptores.delete(receptor);
  }

  globalThis.sesion = Object.freeze({ suscribir, verificar, iniciar, cerrar, informarError });
})();
