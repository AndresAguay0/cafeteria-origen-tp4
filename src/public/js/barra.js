(function () {
  'use strict';

  const formulario = document.getElementById('barra-login');
  const usuario = document.getElementById('barra-usuario');
  const contrasena = document.getElementById('barra-contrasena');
  const boton = formulario.querySelector('button[type="submit"]');
  const cola = document.getElementById('barra-cola');
  const mensaje = document.getElementById('barra-estado-sesion');
  const botonVerificar = document.getElementById('barra-verificar-sesion');

  let sesionActual = null;

  function recibirSesion(aviso) {
    const puedeVerificar =
    aviso.estado === 'no-verificada' && !aviso.operacion;

    botonVerificar.hidden = !puedeVerificar;
    botonVerificar.disabled = !puedeVerificar;
    sesionActual = aviso;

    const puedeIniciar =
      aviso.estado === 'anonima' && !aviso.operacion;

    usuario.disabled = !puedeIniciar;
    contrasena.disabled = !puedeIniciar;
    boton.disabled = !puedeIniciar;

    cola.hidden = true;
    const accesoRestringido =
        aviso.estado === 'autenticada' &&
        !['MOZO', 'BARISTA', 'ADMIN'].includes(aviso.identidad?.rol);

    mensaje.textContent = accesoRestringido
        ? 'Acceso restringido: solo personal autorizado.'
        : aviso.mensaje || '';
  }

  formulario.addEventListener('submit', function (evento) {
    evento.preventDefault();

    if (
      sesionActual?.estado !== 'anonima' ||
      sesionActual.operacion
    ) {
      return;
    }

    const clave = contrasena.value;
    contrasena.value = '';

    globalThis.sesion.iniciar(usuario.value, clave);
  });

  botonVerificar.addEventListener('click', function () {
    if (
        sesionActual?.estado !== 'no-verificada' ||
        sesionActual.operacion
    ) {
        return;
    }

    globalThis.sesion.verificar();
    });

  globalThis.sesion.suscribir(recibirSesion);
})();