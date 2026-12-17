(function () {
  'use strict';

  const consulta = 'query ConsultarSesion { yo { id usuario nombre rol } }';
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
      operacion: estado === 'verificando' ? 'verificar' : null,
    });
    for (const receptor of receptores) receptor(actual);
  }

  async function recuperar() {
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
    if (identidad) publicar('autenticada', 'recuperada', identidad);
    else publicar('no-verificada', 'identidad-invalida', null, 'No se pudo verificar la sesión.');
  }

  function verificar() {
    if (pendiente) return pendiente;
    // Un receptor puede volver a verificar durante el aviso síncrono.
    const { promise, resolve, reject } = Promise.withResolvers();
    pendiente = promise.finally(() => { pendiente = null; });
    generacion++;
    try {
      publicar('verificando', 'consulta');
      resolve(recuperar());
    } catch (error) {
      reject(error);
    }
    return pendiente;
  }

  function suscribir(receptor) {
    receptores.add(receptor);
    if (actual) receptor(actual);
    else verificar();
    return () => receptores.delete(receptor);
  }

  globalThis.sesion = Object.freeze({ suscribir, verificar });
})();
