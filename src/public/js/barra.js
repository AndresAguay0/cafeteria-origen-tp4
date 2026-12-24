(function () {
  'use strict';

  const $ = id => document.getElementById(id);

  const formulario = $('barra-login');
  const usuario = $('barra-usuario');
  const contrasena = $('barra-contrasena');
  const boton = formulario.querySelector('button[type="submit"]');
  const cola = $('barra-cola');
  const mensajeSesion = $('barra-estado-sesion');
  const botonVerificar = $('barra-verificar-sesion');
  const botonActualizar = $('barra-actualizar');
  const botonCerrar = $('barra-cerrar-sesion');
  const mensaje = $('barra-mensaje');
  const hora = $('barra-ultima-actualizacion');

  const consultaBarra = `
    query ConsultarBarra(
      $estadoPendientes: EstadoPedido!
      $estadoPreparacion: EstadoPedido!
      $limit: Int!
    ) {
      pendientes: pedidos(
        estado: $estadoPendientes
        limit: $limit
        orden: ASC
      ) {
        id
        estado
        mesa { numero }
        items { cantidad producto { nombre } }
      }

      enPreparacion: pedidos(
        estado: $estadoPreparacion
        limit: $limit
        orden: ASC
      ) {
        id
        estado
        mesa { numero }
        items { cantidad producto { nombre } }
      }
    }
  `;

  const mutacionBarra = `
    mutation CambiarEstadoBarra(
      $id: ID!
      $estado: EstadoPedido!
    ) {
      cambiarEstadoPedido(id: $id, estado: $estado) {
        id
        estado
      }
    }
  `;

  let sesionActual = null;
  let generacionVista = 0;
  let temporizador = null;
  let transporte = null;
  let inicialPendiente = false;
  let lecturaValida = false;
  let pausaPorTasa = false;
  let vista = null;
  let accesoBloqueado = false;
  let paginaActiva = true;
  let avisoMutacion = '';

  const inciertos = new Set();

  function puedeLeer() {
    return paginaActiva &&
      !accesoBloqueado &&
      sesionActual?.estado === 'autenticada' &&
      !sesionActual.operacion &&
      ['MOZO', 'BARISTA', 'ADMIN'].includes(
        sesionActual.identidad?.rol
      ) &&
      typeof globalThis.consultar === 'function';
  }

  function puedeEscribir() {
    return puedeLeer() &&
      ['BARISTA', 'ADMIN'].includes(sesionActual.identidad.rol);
  }

  function vigente(operacion) {
    return transporte === operacion &&
      operacion.generacion === generacionVista &&
      puedeLeer();
  }

  function elemento(etiqueta, texto) {
    const nodo = document.createElement(etiqueta);

    nodo.textContent = texto;

    return nodo;
  }

  function mostrarMensaje(texto = '') {
    const advertencia = inciertos.size
      ? Array.from(inciertos)
          .map(id => `No se pudo confirmar el cambio del pedido #${id}.`)
          .join(' ')
      : '';

    mensaje.textContent = [
      avisoMutacion,
      texto,
      advertencia
    ].filter(Boolean).join(' ');
  }

  function detenerReloj() {
    if (temporizador !== null) {
      clearInterval(temporizador);
      temporizador = null;
    }
  }

  function iniciarReloj() {
    detenerReloj();

    if (puedeLeer() && !pausaPorTasa) {
      temporizador = setInterval(function () {
        consultarCola();
      }, 10000);
    }
  }

  function actualizarControles() {
    botonActualizar.disabled =
      !puedeLeer() || transporte !== null;

    botonCerrar.disabled = !puedeLeer();

    cola.querySelectorAll('.barra-avance').forEach(control => {
      control.disabled =
        !puedeEscribir() ||
        !lecturaValida ||
        transporte !== null ||
        inciertos.has(control.dataset.id);
    });
  }

  function retirarVista() {
    detenerReloj();

    vista = null;
    lecturaValida = false;
    pausaPorTasa = false;
    inicialPendiente = false;
    avisoMutacion = '';

    inciertos.clear();

    $('barra-pendientes').replaceChildren();
    $('barra-preparacion').replaceChildren();

    $('barra-total-pendientes').textContent = '';
    $('barra-total-preparacion').textContent = '';

    mensaje.textContent = '';
    hora.textContent = '';

    cola.hidden = true;

    actualizarControles();
  }

  function validarCola(datos) {
    const ids = new Set();

    function validarLista(lista, estado) {
      if (!Array.isArray(lista) || lista.length > 50) {
        return false;
      }

      return lista.every(pedido => {
        if (!pedido || typeof pedido !== 'object') {
          return false;
        }

        if (
          typeof pedido.id !== 'string' ||
          !/^[1-9]\d*$/.test(pedido.id) ||
          Number(pedido.id) > 2147483647 ||
          ids.has(pedido.id) ||
          pedido.estado !== estado
        ) {
          return false;
        }

        const mesaValida = pedido.mesa === null ||
          (
            pedido.mesa &&
            Number.isInteger(pedido.mesa.numero) &&
            pedido.mesa.numero >= 1 &&
            pedido.mesa.numero <= 20
          );

        if (!mesaValida) return false;

        if (
          !Array.isArray(pedido.items) ||
          pedido.items.length === 0 ||
          !pedido.items.every(item =>
            item &&
            Number.isInteger(item.cantidad) &&
            item.cantidad > 0 &&
            typeof item.producto?.nombre === 'string' &&
            item.producto.nombre.trim().length > 0
          )
        ) {
          return false;
        }

        ids.add(pedido.id);

        return true;
      });
    }

    return validarLista(datos?.pendientes, 'PENDIENTE') &&
      validarLista(datos?.enPreparacion, 'EN_PREPARACION');
  }

  function ordenar(lista) {
    return [...lista].sort(
      (a, b) => Number(a.id) - Number(b.id)
    );
  }

  function tarjeta(pedido) {
    const articulo = document.createElement('article');

    const estadoLegible = pedido.estado === 'PENDIENTE'
      ? 'Pendiente'
      : 'En preparación';

    articulo.appendChild(
      elemento('h3', `Pedido #${pedido.id} — ${estadoLegible}`)
    );

    articulo.appendChild(
      elemento(
        'p',
        pedido.mesa === null
          ? 'Retiro por barra'
          : `Mesa ${pedido.mesa.numero}`
      )
    );

    const lista = document.createElement('ul');

    pedido.items.forEach(item => {
      lista.appendChild(
        elemento(
          'li',
          `${item.cantidad} × ${item.producto.nombre}`
        )
      );
    });

    articulo.appendChild(lista);

    if (puedeEscribir()) {
      const accion = elemento(
        'button',
        pedido.estado === 'PENDIENTE'
          ? 'Comenzar preparación'
          : 'Marcar como listo'
      );

      accion.type = 'button';
      accion.className = 'btn btn-primary barra-avance';
      accion.dataset.id = pedido.id;

      accion.addEventListener('click', function () {
        cambiarEstado(pedido, accion);
      });

      articulo.appendChild(accion);
    }

    return articulo;
  }

  function renderizarColumna(lista, contenedor, contador) {
    const fragmento = document.createDocumentFragment();

    ordenar(lista).forEach(pedido => {
      fragmento.appendChild(tarjeta(pedido));
    });

    if (lista.length === 0) {
      fragmento.appendChild(
        elemento('p', 'No hay pedidos en esta columna.')
      );
    }

    $(contenedor).replaceChildren(fragmento);

    $(contador).textContent =
      `${lista.length} pedidos visibles` +
      (
        lista.length >= 50
          ? '. Podrían existir pedidos adicionales.'
          : ''
      );
  }

  function renderizar() {
    if (!vista) return;

    renderizarColumna(
      vista.pendientes,
      'barra-pendientes',
      'barra-total-pendientes'
    );

    renderizarColumna(
      vista.enPreparacion,
      'barra-preparacion',
      'barra-total-preparacion'
    );

    actualizarControles();
  }

  function gestionarRechazoSesion(error) {
    const codigo = error?.extensions?.code;

    if (!['UNAUTHENTICATED', 'FORBIDDEN'].includes(codigo)) {
      return false;
    }

    const generacion = sesionActual.generacion;

    accesoBloqueado = true;
    generacionVista++;

    retirarVista();

    mensajeSesion.textContent = error.message;

    globalThis.sesion?.informarError?.(generacion, error);

    return true;
  }

  function coordinarInicial() {
    if (
      inicialPendiente &&
      puedeLeer() &&
      transporte === null
    ) {
      inicialPendiente = false;

      iniciarReloj();
      consultarCola();
    }
  }

  async function consultarCola() {
    if (!puedeLeer() || transporte !== null) return;

    const operacion = {
      generacion: generacionVista,
    };

    transporte = operacion;
    lecturaValida = false;

    actualizarControles();
    mostrarMensaje('Actualizando cola…');

    try {
      const datos = await globalThis.consultar(
        consultaBarra,
        {
          estadoPendientes: 'PENDIENTE',
          estadoPreparacion: 'EN_PREPARACION',
          limit: 50,
        }
      );

      if (!vigente(operacion)) return;

      if (!validarCola(datos)) {
        throw new Error('Cola inválida');
      }

      vista = {
        pendientes: [...datos.pendientes],
        enPreparacion: [...datos.enPreparacion],
      };

      for (const pedido of [
        ...vista.pendientes,
        ...vista.enPreparacion,
      ]) {
        inciertos.delete(pedido.id);
      }

      lecturaValida = true;

      if (pausaPorTasa) {
        pausaPorTasa = false;
        iniciarReloj();
      }

      hora.textContent =
        'Última actualización: ' +
        new Date().toLocaleTimeString('es-AR');

      renderizar();
      mostrarMensaje();
    } catch (error) {
      if (!vigente(operacion)) return;

      if (gestionarRechazoSesion(error)) return;

      if (error?.extensions?.code === 'TOO_MANY_REQUESTS') {
        pausaPorTasa = true;
        detenerReloj();
        mostrarMensaje(error.message);
      } else {
        mostrarMensaje(
          'No se pudo actualizar la cola. Los cambios están bloqueados.'
        );
      }
    } finally {
      if (transporte === operacion) {
        transporte = null;
        actualizarControles();
        coordinarInicial();
      }
    }
  }

  async function cambiarEstado(pedido, control) {
    if (
      !puedeEscribir() ||
      !lecturaValida ||
      transporte !== null ||
      inciertos.has(pedido.id) ||
      !cola.contains(control) ||
      !vista
    ) {
      return;
    }

    const pendientes = vista.pendientes.includes(pedido);
    const preparacion = vista.enPreparacion.includes(pedido);

    if (!pendientes && !preparacion) return;

    const destino = pendientes
      ? 'EN_PREPARACION'
      : 'LISTO';

    const operacion = {
      generacion: generacionVista,
    };

    let reconciliar = false;

    transporte = operacion;
    lecturaValida = false;

    actualizarControles();
    mostrarMensaje(`Actualizando pedido #${pedido.id}…`);

    try {
      const datos = await globalThis.consultar(
        mutacionBarra,
        {
          id: pedido.id,
          estado: destino,
        }
      );

      if (!vigente(operacion) || !puedeEscribir()) return;

      const confirmacion = datos?.cambiarEstadoPedido;

      if (
        confirmacion?.id !== pedido.id ||
        confirmacion.estado !== destino
      ) {
        throw new Error('Confirmación inválida');
      }

      if (pendientes) {
        vista.pendientes = vista.pendientes.filter(
          actual => actual.id !== pedido.id
        );

        vista.enPreparacion.push({
          ...pedido,
          estado: destino,
        });
      } else {
        vista.enPreparacion = vista.enPreparacion.filter(
          actual => actual.id !== pedido.id
        );
      }

      avisoMutacion = `Pedido #${pedido.id} actualizado.`;

      renderizar();

      reconciliar = true;
    } catch (error) {
      if (!vigente(operacion)) return;

      if (gestionarRechazoSesion(error)) return;

      const codigo = error?.extensions?.code;

      if (codigo === 'TOO_MANY_REQUESTS') {
        pausaPorTasa = true;
        detenerReloj();
        avisoMutacion = error.message;
      } else if (
        ['BAD_USER_INPUT', 'NOT_FOUND'].includes(codigo)
      ) {
        avisoMutacion = error.message;
        reconciliar = true;
      } else {
        inciertos.add(pedido.id);
        avisoMutacion = '';
        reconciliar = true;
      }
    } finally {
      if (transporte === operacion) {
        const correspondeReconciliar =
          reconciliar && vigente(operacion);

        transporte = null;

        if (correspondeReconciliar) {
          consultarCola();
        } else {
          actualizarControles();

          if (
            operacion.generacion === generacionVista &&
            puedeLeer()
          ) {
            mostrarMensaje();
          }

          coordinarInicial();
        }
      }
    }
  }

  function recibirSesion(aviso) {
    const cambio =
      sesionActual?.generacion !== aviso.generacion ||
      sesionActual?.identidad?.id !== aviso.identidad?.id ||
      sesionActual?.identidad?.rol !== aviso.identidad?.rol ||
      sesionActual?.estado !== aviso.estado ||
      sesionActual?.operacion !== aviso.operacion;

    sesionActual = aviso;

    if (cambio) {
      accesoBloqueado = false;
      generacionVista++;
      retirarVista();
    }

    const puedeVerificar =
      aviso.estado === 'no-verificada' && !aviso.operacion;

    botonVerificar.hidden = !puedeVerificar;
    botonVerificar.disabled = !puedeVerificar;

    const puedeIniciar =
      aviso.estado === 'anonima' && !aviso.operacion;

    usuario.disabled = !puedeIniciar;
    contrasena.disabled = !puedeIniciar;
    boton.disabled = !puedeIniciar;

    const accesoRestringido =
      aviso.estado === 'autenticada' &&
      !['MOZO', 'BARISTA', 'ADMIN'].includes(
        aviso.identidad?.rol
      );

    mensajeSesion.textContent = accesoRestringido
      ? 'Acceso restringido: solo personal autorizado.'
      : aviso.mensaje || '';

    if (puedeLeer()) {
      cola.hidden = false;

      if (cambio) inicialPendiente = true;

      actualizarControles();
      coordinarInicial();
    } else {
      retirarVista();
    }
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

    globalThis.sesion?.iniciar?.(usuario.value, clave);
  });

  botonVerificar.addEventListener('click', function () {
    if (
      sesionActual?.estado === 'no-verificada' &&
      !sesionActual.operacion
    ) {
      globalThis.sesion?.verificar?.();
    }
  });

  botonActualizar.addEventListener('click', function () {
    if (!puedeLeer() || transporte !== null) return;

    iniciarReloj();
    consultarCola();
  });

  botonCerrar.addEventListener('click', function () {
    if (puedeLeer()) {
      globalThis.sesion?.cerrar?.();
    }
  });

  globalThis.addEventListener?.('pagehide', function () {
    paginaActiva = false;
    generacionVista++;
    retirarVista();
  });

  globalThis.sesion?.suscribir?.(recibirSesion);
})();