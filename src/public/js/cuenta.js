(function () {
  'use strict';

  const CAMBIAR_MI_CONTRASENA = `
    mutation CambiarMiContrasena($nueva: String!) {
      cambiarMiContrasena(nueva: $nueva) {
        id
      }
    }
  `;

  function init() {
    const vista = document.querySelector('#vista-cuenta');

    if (!vista) return;

    const formulario = document.querySelector('#form-password');
    const entrada = document.querySelector('#nueva-password');
    const caja = document.querySelector('#password-feedback');

    const boton = formulario.querySelector(
      'button[type="submit"]'
    );

    let avisoActual = null;
    let pendiente = null;

    function autorizada() {
      return (
        avisoActual?.estado === 'autenticada' &&
        typeof avisoActual.identidad?.id === 'string' &&
        ['CLIENTE', 'MOZO', 'BARISTA', 'ADMIN'].includes(
          avisoActual.identidad.rol
        ) &&
        !avisoActual.operacion &&
        avisoActual.motivo !== 'FORBIDDEN'
      );
    }

    function actualizarControles() {
      const acceso = autorizada();

      vista.hidden = !acceso;
      entrada.disabled = !acceso || pendiente !== null;
      boton.disabled = !acceso || pendiente !== null;
    }

    function mostrarSesion(aviso) {
      const cambio =
        !avisoActual ||
        aviso.generacion !== avisoActual.generacion ||
        aviso.identidad?.id !== avisoActual.identidad?.id ||
        aviso.identidad?.rol !== avisoActual.identidad?.rol ||
        aviso.estado !== 'autenticada' ||
        aviso.operacion ||
        aviso.motivo === 'FORBIDDEN';

      avisoActual = aviso;

      if (cambio) {
        pendiente = null;
        entrada.value = '';
        caja.textContent = '';
      }

      actualizarControles();
    }

    formulario.addEventListener('submit', async function (evento) {
      evento.preventDefault();

      if (!autorizada() || pendiente) {
        entrada.value = '';
        return;
      }

      const nueva = entrada.value;

      entrada.value = '';
      caja.textContent = '';

      if (!nueva) {
        caja.textContent = 'Ingresá una contraseña nueva.';
        return;
      }

      const operacion = {
        generacion: avisoActual.generacion,
        id: avisoActual.identidad.id,
      };

      pendiente = operacion;
      actualizarControles();

      function vigente() {
        return (
          pendiente === operacion &&
          autorizada() &&
          avisoActual.generacion === operacion.generacion &&
          avisoActual.identidad.id === operacion.id
        );
      }

      try {
        const datos = await globalThis.consultar(
          CAMBIAR_MI_CONTRASENA,
          { nueva }
        );

        if (!vigente()) return;

        if (datos?.cambiarMiContrasena?.id !== operacion.id) {
          caja.textContent =
            'No se pudo confirmar el cambio de contraseña.';
          return;
        }

        caja.textContent =
          'Contraseña actualizada. Volvé a iniciar sesión.';

        await globalThis.sesion.verificar();

      } catch (error) {
        if (!vigente()) return;

        const codigo = error?.extensions?.code;

        if (
          codigo === 'UNAUTHENTICATED' ||
          codigo === 'FORBIDDEN'
        ) {
          await globalThis.sesion.verificar();
          return;
        }

        caja.textContent = codigo === 'BAD_USER_INPUT'
          ? 'La contraseña nueva no cumple los requisitos.'
          : 'No se pudo confirmar el cambio de contraseña.';

      } finally {
        if (pendiente === operacion) {
          pendiente = null;
          actualizarControles();
        }
      }
    });

    globalThis.sesion.suscribir(mostrarSesion);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();