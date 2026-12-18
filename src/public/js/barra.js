(function () {
  'use strict';

  const formulario = document.getElementById('barra-login');
  const usuario = document.getElementById('barra-usuario');
  const contrasena = document.getElementById('barra-contrasena');
  const boton = formulario.querySelector('button[type="submit"]');
  const cola = document.getElementById('barra-cola');
  const mensaje = document.getElementById('barra-estado-sesion');

  let sesionActual = null;

  function recibirSesion(aviso) {
    sesionActual = aviso;

    const puedeIniciar =
      aviso.estado === 'anonima' && !aviso.operacion;

    usuario.disabled = !puedeIniciar;
    contrasena.disabled = !puedeIniciar;
    boton.disabled = !puedeIniciar;

    cola.hidden = true;
    mensaje.textContent = aviso.mensaje || '';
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

  globalThis.sesion.suscribir(recibirSesion);
})();