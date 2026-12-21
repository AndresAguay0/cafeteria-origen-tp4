/* =============================================================================
   Cafetería Origen — lógica del panel de administración
   ============================================================================= */
(function () {
  'use strict';

  const CONSULTAR_RESUMEN_ADMIN = `
        query ConsultarResumenAdmin($limit: Int!) {
          facturacion {
            facturado
            pedidos
          }
          masVendido {
            nombre
          }
          cantidadVendidaPorTipo {
            tipo
            unidades
          }
          pedidos(limit: $limit) {
            id
            mesa { numero }
            cliente
            estado
            total
            creadoEn
          }
        }
      `;

  const CONSULTAR_PEDIDOS_ADMIN = `
        query ConsultarPedidosAdmin($limit: Int!) {
          pedidos(limit: $limit) {
            id
            mesa { numero }
            cliente
            estado
            total
            creadoEn
          }
        }
      `;

  const CAMBIAR_ESTADO_ADMIN = `
          mutation CambiarEstadoAdmin(
            $id: ID!,
            $estado: EstadoPedido!
          ) {
            cambiarEstadoPedido(
              id: $id,
              estado: $estado
            ) {
              id
              estado
            }
          }
        `;

  const CONSULTAR_PRODUCTOS_ADMIN = `
        query ConsultarProductosAdmin($limit: Int!) {
          productos(limit: $limit) {
            id
            nombre
            tipo
            variedad { nombre }
            precio
          }
          variedades {
            nombre
          }
        }
      `;

  const CONSULTAR_PRODUCTO_EDICION = `
          query ConsultarProductoEdicion($id: ID!) {
            producto(id: $id) {
              id
              nombre
              tipo
              variedad { nombre }
              tamanio
              gramosCafe
              precioBase
              precioPorGramo
              descripcion
            }
          }
        `;

  const CREAR_PRODUCTO_ADMIN = `
          mutation CrearProductoAdmin(
            $input: NuevoProductoInput!
          ) {
            crearProducto(input: $input) {
              id
            }
          }
        `;

  const ACTUALIZAR_PRODUCTO_ADMIN = `
        mutation ActualizarProductoAdmin(
          $id: ID!,
          $input: ActualizarProductoInput!
        ) {
          actualizarProducto(id: $id, input: $input) {
            id
          }
        }
      `;

  const ELIMINAR_PRODUCTO_ADMIN = `
        mutation EliminarProductoAdmin($id: ID!) {
          eliminarProducto(id: $id)
        }
      `;

  const CONSULTAR_REPORTES_ADMIN = `
        query ConsultarReportesAdmin(
          $desde: String
          $hasta: String
        ) {
          facturacion(desde: $desde, hasta: $hasta) {
            facturado
            pedidos
          }

          ticketPromedio(desde: $desde, hasta: $hasta)

          masVendido(desde: $desde, hasta: $hasta) {
            nombre
            unidades
          }

          cantidadVendidaPorTipo(
            desde: $desde
            hasta: $hasta
          ) {
            tipo
            unidades
          }
        }
      `;

  const CONSULTAR_VENTAS_POR_ORIGEN = `
        query ConsultarVentasPorOrigen(
          $origen: String
          $desde: String
          $hasta: String
        ) {
          reportePorOrigen(
            origen: $origen
            desde: $desde
            hasta: $hasta
          ) {
            variedad
            producto
            unidades
            facturado
          }
        }
      `;

  const CONSULTAR_USUARIOS_ADMIN = `
        query ConsultarUsuariosAdmin {
          usuarios {
            id
            usuario
            nombre
            rol
          }
        }
      `;

  const CAMBIAR_ROL_ADMIN = `
          mutation CambiarRolAdmin(
            $usuarioId: ID!
            $rol: Rol!
          ) {
            cambiarRol(
              usuarioId: $usuarioId
              rol: $rol
            ) {
              id
              rol
            }
          }
        `;

  const PROBAR_CONEXION_ADMIN = `
          mutation ProbarConexionAdmin($host: String!) {
            probarConexion(host: $host) {
              comando
              salida
              error
            }
          }
        `;

  var API = '/api';
  var usuario = null;
  var generacion = 0;
  var productosCache = {};
  var avisoSesion = null;
  var vistaActual = 'resumen';
  var ultimaConsulta = 0;
  var sesionPanel = null;
  var consultasPorCanal = {};
  let resenasCache = new Map();
  let resenasVigentes = false;
  let escrituraResena = null;
  let recargaResenasPendiente = false;

  function puedeAdministrar() {
    return (
      avisoSesion?.estado === 'autenticada' &&
      avisoSesion.identidad?.rol === 'ADMIN' &&
      !avisoSesion.operacion &&
      !$('#vista-panel').hidden
    );
  }

  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  function money(valor) {
    return Number(valor || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
  }

  function raw(valor) {
    // FALLA: no escapa nada. Usar escaparHtml() / textContent.
    return escaparHtml(valor);
  }

  function escaparHtml(texto) {
    return String(texto == null ? '' : texto)
      // esto permite escapar caracteres HTML sin usar innerHTML
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function api(url, opciones) {
    return fetch(API + url, opciones).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function postJSON(url, cuerpo) {
    return api(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo || {}),
    });
  }

  function putJSON(url, cuerpo) {
    return api(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo || {}),
    });
  }

  function patchJSON(url, cuerpo) {
    return api(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo || {}),
    });
  }

  function feedback(el, mensaje, ok) {
    el.className = 'form-feedback ' + (ok ? 'is-ok' : 'is-error');
    el.textContent = mensaje;
  }

  /* ------------------------------------------------------------------ login */
  function iniciarSesion(evento) {
    evento.preventDefault();
    globalThis.sesion.iniciar($('#login-usuario').value, $('#login-password').value);
  }

  function limpiarDatosPrivadosAdmin() {
    invalidarSubidaImagen();
    sesionPanel = null;
    ultimaConsulta++;

    limpiarUsuarios();

    resenasCache.clear();
    resenasVigentes = false;
    escrituraResena = null;
    recargaResenasPendiente = false;

    productosCache = {};

    pedidosCache.clear();
    pedidosVigentes = false;
    identidadLecturaPedidos = null;
    recargaPedidosPendiente = false;

    edicionOriginalProducto = null;
    detalleProductoPendiente = null;
    ultimaEdicionProducto++;
    recargaProductosPendiente = false;

    conexionPendiente = null;

    const panel = $('#vista-panel');

    panel.querySelectorAll('form')
      .forEach(function (form) {
        form.reset();
      });

    $('#producto-id').value = '';
    $('#reporte-variedad').value = '';
    $('#reporte-desde').value = '';
    $('#reporte-hasta').value = '';

    $('#reportes-periodo').textContent = '';
    $('#ventas-periodo').textContent = '';

    $('#conexion-host').value = '';
    $('#conexion-host').disabled = false;

    $('#form-conexion button[type="submit"]')
      .disabled = false;

    consultasPorCanal = {};

    panel.querySelectorAll(
      'table, .kpi-grid, .output, .form-feedback, .estado-consulta'
    ).forEach(function (nodo) {
      nodo.replaceChildren();
    });
  }

  function mostrarSesion(aviso) {
    if (
      !avisoSesion ||
      aviso.generacion !== generacion ||
      String(aviso.identidad?.id) !== String(usuario?.id) ||
      aviso.estado !== 'autenticada' ||
      aviso.identidad?.rol !== 'ADMIN' ||
      aviso.operacion ||
      aviso.motivo === 'FORBIDDEN'
    ) {
      limpiarDatosPrivadosAdmin();
    }

    avisoSesion = aviso;
    generacion = aviso.generacion;
    usuario = aviso.identidad;
    actualizarControlesSubida();

    const fallo = aviso.estado === 'no-verificada';
    const denegado = aviso.motivo === 'FORBIDDEN';
    const mutando = aviso.operacion === 'iniciar' || aviso.operacion === 'cerrar';
    $('#btn-logout').disabled = aviso.estado !== 'autenticada' || mutando;
    $('#verificacion-sesion').hidden = !fallo && !denegado && !mutando && aviso.estado !== 'verificando';
    $('#estado-sesion').textContent = fallo || denegado || mutando
      ? aviso.mensaje : 'Verificando sesión…';
    $('#reintentar-sesion').hidden = !fallo;
    $('#vista-login').hidden = aviso.estado !== 'anonima';
    for (const control of $('#form-login').elements) {
      control.disabled = aviso.estado !== 'anonima' || aviso.operacion === 'iniciar';
    }
    if (aviso.operacion === 'iniciar') $('#login-password').value = '';
    const mensaje = aviso.motivo === 'UNAUTHENTICATED'
      ? 'No pudimos iniciar sesión: ' + aviso.mensaje
      : aviso.mensaje;
    feedback($('#login-feedback'), aviso.estado === 'anonima' && !mutando ? mensaje : '', false);
    if (aviso.estado === 'autenticada') {
      $('#form-login').reset();
      mostrarPanel();
      // Después de FORBIDDEN la actualización debe ser explícita.
      if (puedeAdministrar() && !denegado) {
        const clave = generacion + ':' + usuario.id;

        if (sesionPanel !== clave) {
          sesionPanel = clave;
          seleccionarVista('resumen');
          cargarVistaActual();
        }
      }
      return;
    }

    $('#vista-panel').hidden = true;
    $('#admin-user').textContent = '';
    $('#panel-bienvenida').textContent = 'Panel';
  }

  function mostrarPanel() {
    const nombre = usuario.nombre?.trim() || usuario.usuario;
    $('#vista-login').hidden = true;
    $('#admin-user').textContent =
      'Sesión de ' + nombre + ' · rol: ' + usuario.rol;
    const esAdmin = usuario.rol === 'ADMIN';
    $('#vista-panel').hidden = !esAdmin;
    if (!esAdmin) {
      const salir = document.createElement('button');
      salir.type = 'button';
      salir.textContent = 'Cerrar sesión';
      salir.addEventListener('click', globalThis.sesion.cerrar);
      $('#admin-user').append(salir);
      return;
    }
    $('#panel-bienvenida').textContent = 'Hola, ' + nombre;
  }

  // La misma cuenta puede volver a verificarse mientras hay respuestas en vuelo.
  function siSigueVigente(aplicar) {
    const inicio = generacion;
    const identidad = usuario;
    return function (resultado) {
      if (inicio !== generacion || identidad?.rol !== 'ADMIN' || usuario !== identidad || $('#vista-panel').hidden) return;
      aplicar(resultado);
    };
  }

  function alResponder(peticion, aplicar) {
    return peticion.then(siSigueVigente(aplicar));
  }

  function cargarVistaActual() {
    if (!puedeAdministrar()) return;

    switch (vistaActual) {
      case 'resumen':
        cargarResumen();
        break;
      case 'pedidos':
        cargarPedidos();
        break;
      case 'productos':
        cargarProductos();
        break;
      case 'reportes':
        cargarReportes();
        break;
      case 'usuarios':
        cargarUsuarios();
        break;
      case 'resenas':
        cargarResenas();
        break;
    }
  }

  function estadoConsulta(vista, canal) {
    const panel = document.querySelector(
      '[data-panel="' + vista + '"]'
    );

    let mensaje = panel.querySelector(
      '[data-consulta="' + canal + '"]'
    );

    if (!mensaje) {
      mensaje = document.createElement('p');
      mensaje.className = 'estado-consulta';
      mensaje.setAttribute('data-consulta', canal);
      mensaje.setAttribute('role', 'status');
      panel.prepend(mensaje);
    }

    return mensaje;
  }

  async function consultarVista(
    vista,
    documento,
    variables,
    aplicar,
    canal = vista
  ) {
    if (!puedeAdministrar() || vistaActual !== vista) return;

    const navegacion = ultimaConsulta;

    const solicitud =
      (consultasPorCanal[canal] || 0) + 1;

    consultasPorCanal[canal] = solicitud;

    const inicio = generacion;
    const id = usuario.id;

    function vigente() {
      return (
        puedeAdministrar() &&
        generacion === inicio &&
        usuario.id === id &&
        vistaActual === vista &&
        navegacion === ultimaConsulta &&
        consultasPorCanal[canal] === solicitud
      );
    }

    const mensaje = estadoConsulta(vista, canal);

    mensaje.textContent = 'Cargando…';

    try {
      const datos = await globalThis.consultar(
        documento,
        variables
      );

      if (!vigente()) return;

      if (
        !datos ||
        typeof datos !== 'object' ||
        Array.isArray(datos)
      ) {
        throw new Error('Respuesta inválida.');
      }

      aplicar(datos);
      mensaje.textContent = '';
    } catch (error) {
      if (!vigente()) return;

      if (vista === 'productos') {
        mensaje.textContent =
          'No se pudieron cargar los datos. Catálogo desactualizado.';
      } else if (
        vista === 'pedidos' &&
        $('#tabla-pedidos tbody')
      ) {
        mensaje.textContent =
          'No se pudieron cargar los datos. Listado desactualizado.';
      } else {
        mensaje.textContent =
          'No se pudieron cargar los datos.';
      }

      const codigo = error?.extensions?.code;

      if (
        codigo === 'UNAUTHENTICATED' ||
        codigo === 'FORBIDDEN'
      ) {
        globalThis.sesion.informarError(inicio, error);
      }
    }
  }

  /* ---------------------------------------------------------------- resumen */
  function cargarResumen() {
    consultarVista(
      'resumen',
      CONSULTAR_RESUMEN_ADMIN,
      { limit: 5 },
      function (datos) {
        if (
          !datos.facturacion ||
          !Array.isArray(datos.cantidadVendidaPorTipo) ||
          !Array.isArray(datos.pedidos)
        ) {
          throw new Error('Resumen inválido.');
        }

        const kpis = [
          {
            label: 'Facturación total',
            value: money(datos.facturacion.facturado),
          },
          {
            label: 'Pedidos registrados',
            value: datos.facturacion.pedidos,
          },
          {
            label: 'Producto más vendido',
            value: datos.masVendido?.nombre || '—',
          },
          {
            label: 'Unidades por tipo',
            value: datos.cantidadVendidaPorTipo
              .map(c => c.tipo + ': ' + c.unidades)
              .join(' · ') || '—',
          },
        ];

        const contenedor = $('#kpis');
        contenedor.replaceChildren();

        kpis.forEach(function (k) {
          const tarjeta = document.createElement('div');
          tarjeta.className = 'kpi';

          const etiqueta = document.createElement('div');
          etiqueta.className = 'kpi-label';
          etiqueta.textContent = k.label;

          const valor = document.createElement('div');
          valor.className = 'kpi-value';
          valor.textContent = k.value;

          tarjeta.append(etiqueta, valor);
          contenedor.appendChild(tarjeta);
        });

        const pedidos = datos.pedidos.map(function (p) {
          return {
            ...p,
            mesa: p.mesa?.numero ?? 'Retiro por barra',
            creado_en: p.creadoEn,
          };
        });

        $('#tabla-ultimos').replaceChildren(
          tablaPedidos(pedidos, false)
        );
      }
    );
  }

  /* --------------------------------------------------------------- pedidos */

  const transicionesPedido = {
    PENDIENTE: ['EN_PREPARACION', 'CANCELADO'],
    EN_PREPARACION: ['LISTO'],
    LISTO: ['ENTREGADO'],
    ENTREGADO: [],
    CANCELADO: [],
  };

  const etiquetasAccionesPedido = {
    EN_PREPARACION: 'Comenzar preparación',
    CANCELADO: 'Cancelar',
    LISTO: 'Marcar como listo',
    ENTREGADO: 'Entregar',
  };

  let pedidosCache = new Map();
  let pedidosVigentes = false;
  let identidadLecturaPedidos = null;
  let escrituraPedido = null;
  let recargaPedidosPendiente = false;

  function accionesPermitidasPedido(estado) {
    return Object.prototype.hasOwnProperty.call(
      transicionesPedido,
      estado
    )
      ? transicionesPedido[estado]
      : [];
  }

  function actualizarControlesPedidos() {
    const bloqueado =
      !puedeAdministrar() ||
      !pedidosVigentes ||
      escrituraPedido !== null;

    document.querySelectorAll(
      '#tabla-pedidos button[data-estado]'
    ).forEach(function (boton) {
      boton.disabled = bloqueado;
    });
  }

  function tablaPedidos(filas, conAcciones) {
    var fragmento = document.createDocumentFragment();

    if (!filas || filas.length === 0) {
      var vacio = document.createElement('p');
      vacio.className = 'empty';
      vacio.textContent = 'No hay pedidos.';
      fragmento.appendChild(vacio);
      return fragmento;
    }

    var thead = document.createElement('thead');
    var encabezado = document.createElement('tr');

    ['#', 'Mesa', 'Cliente', 'Estado', 'Total', 'Fecha']
      .concat(conAcciones ? ['Acciones'] : [])
      .forEach(function (titulo) {
        var th = document.createElement('th');
        th.textContent = titulo;
        if (titulo === 'Total') th.className = 'num';
        encabezado.appendChild(th);
      });

    thead.appendChild(encabezado);
    fragmento.appendChild(thead);

    var tbody = document.createElement('tbody');

    filas.forEach(function (p) {
      var tr = document.createElement('tr');

      if (conAcciones) {
        tr.setAttribute('data-pedido-id', String(p.id));
      }

      function agregarCelda(valor, clase) {
        var td = document.createElement('td');
        td.textContent = valor == null ? '' : String(valor);
        if (clase) td.className = clase;
        tr.appendChild(td);
        return td;
      }

      agregarCelda(p.id);
      agregarCelda(p.mesa);
      agregarCelda(p.cliente);

      var tdEstado = agregarCelda('');
      var badge = document.createElement('span');
      badge.className = 'badge';
      badge.classList.add('badge-' + String(p.estado));
      badge.textContent = p.estado;
      tdEstado.appendChild(badge);

      agregarCelda(money(p.total), 'num');
      agregarCelda(new Date(p.creado_en).toLocaleString('es-AR'));

      if (conAcciones) {
        const tdAcciones = agregarCelda('');

        accionesPermitidasPedido(p.estado)
          .forEach(function (destino) {
            const boton = document.createElement('button');

            boton.type = 'button';
            boton.className = 'btn btn-ghost';

            boton.textContent =
              etiquetasAccionesPedido[destino];

            boton.setAttribute('data-pedido', String(p.id));
            boton.setAttribute('data-estado', destino);

            boton.disabled =
              !pedidosVigentes ||
              escrituraPedido !== null;

            tdAcciones.appendChild(boton);
          });
      }

      tbody.appendChild(tr);
    });

    fragmento.appendChild(tbody);
    return fragmento;
  }

  function advertirLimite(vista, cantidad) {
    const mensaje = estadoConsulta(
      vista,
      'limite-' + vista
    );

    mensaje.textContent = cantidad === 50
      ? 'Se muestran 50 registros. Puede haber más resultados.'
      : '';
  }

  function cargarPedidos() {
    if (
      !puedeAdministrar() ||
      vistaActual !== 'pedidos'
    ) {
      return;
    }

    if (escrituraPedido) {
      recargaPedidosPendiente = true;
      return;
    }

    pedidosVigentes = false;
    actualizarControlesPedidos();

    consultarVista(
      'pedidos',
      CONSULTAR_PEDIDOS_ADMIN,
      { limit: 50 },
      function (datos) {
        const pedidos = datos.pedidos;

        const validos =
          Array.isArray(pedidos) &&
          pedidos.length <= 50 &&
          new Set(pedidos.map(p => p?.id)).size === pedidos.length &&
          pedidos.every(p =>
            p &&
            idProductoValido(p.id) &&
            Object.prototype.hasOwnProperty.call(
              transicionesPedido,
              p.estado
            ) &&
            (
              p.mesa === null ||
              (
                Number.isInteger(p.mesa?.numero) &&
                p.mesa.numero > 0
              )
            ) &&
            (
              p.cliente === null ||
              typeof p.cliente === 'string'
            ) &&
            Number.isInteger(p.total) &&
            p.total >= 0 &&
            typeof p.creadoEn === 'string' &&
            !Number.isNaN(
              new Date(p.creadoEn).getTime()
            )
          );

        if (!validos) {
          throw new Error('Listado de pedidos inválido.');
        }

        advertirLimite('pedidos', pedidos.length);

        pedidosCache = new Map(
          pedidos.map(p => [p.id, p])
        );

        identidadLecturaPedidos =
          generacion + ':' + usuario.id;

        pedidosVigentes = true;

        const filas = pedidos.map(function (p) {
          return {
            ...p,
            mesa: p.mesa?.numero ?? 'Retiro por barra',
            creado_en: p.creadoEn,
          };
        });

        $('#tabla-pedidos').replaceChildren(
          tablaPedidos(filas, true)
        );

        actualizarControlesPedidos();
      }
    );
  }

  function invalidarResumenYReportes() {
    [
      ['resumen', 'resumen'],
      ['reportes', 'reportes'],
      ['reportes', 'ventas'],
    ].forEach(function ([vista, canal]) {
      consultasPorCanal[canal] =
        (consultasPorCanal[canal] || 0) + 1;

      estadoConsulta(vista, canal).textContent =
        'Datos desactualizados. Volvé a consultar.';
    });
  }

  async function cambiarEstado(evento) {
    if (
      !puedeAdministrar() ||
      vistaActual !== 'pedidos' ||
      !pedidosVigentes ||
      escrituraPedido ||
      identidadLecturaPedidos !==
      generacion + ':' + usuario.id
    ) {
      return;
    }

    const boton = evento.target.closest(
      '[data-pedido][data-estado]'
    );

    if (!boton || boton.disabled) return;

    const id = boton.getAttribute('data-pedido');
    const destino = boton.getAttribute('data-estado');
    const pedido = pedidosCache.get(id);

    if (
      !pedido ||
      !accionesPermitidasPedido(pedido.estado)
        .includes(destino)
    ) {
      return;
    }

    const inicio = generacion;
    const identidad = usuario.id;
    const navegacion = ultimaConsulta;

    if (destino === 'CANCELADO') {
      if (!confirm('¿Cancelar el pedido #' + id + '?')) {
        return;
      }
    }

    if (
      !puedeAdministrar() ||
      generacion !== inicio ||
      usuario.id !== identidad ||
      ultimaConsulta !== navegacion ||
      vistaActual !== 'pedidos' ||
      !pedidosVigentes ||
      escrituraPedido ||
      pedidosCache.get(id) !== pedido ||
      boton.getAttribute('data-estado') !== destino ||
      boton.getAttribute('data-pedido') !== id ||
      !accionesPermitidasPedido(pedido.estado)
        .includes(destino)
    ) {
      return;
    }

    const operacion = {};
    escrituraPedido = operacion;
    pedidosVigentes = false;

    const version = ++ultimaConsulta;

    actualizarControlesPedidos();

    const mensaje = estadoConsulta(
      'pedidos',
      'mutacion-pedidos'
    );

    mensaje.textContent = 'Actualizando pedido…';

    let recargar = false;

    function vigente() {
      return (
        puedeAdministrar() &&
        generacion === inicio &&
        usuario.id === identidad &&
        vistaActual === 'pedidos' &&
        ultimaConsulta === version &&
        escrituraPedido === operacion
      );
    }

    try {
      const datos = await globalThis.consultar(
        CAMBIAR_ESTADO_ADMIN,
        {
          id,
          estado: destino,
        }
      );

      if (!vigente()) return;

      const resultado = datos?.cambiarEstadoPedido;

      if (
        resultado?.id !== id ||
        resultado?.estado !== destino
      ) {
        mensaje.textContent =
          'No se pudo confirmar el cambio del pedido.';
      } else {
        mensaje.textContent =
          'Estado actualizado correctamente.';

        invalidarResumenYReportes();
      }

      recargar = true;
    } catch (error) {
      if (!vigente()) return;

      const codigo = error?.extensions?.code;

      if (
        codigo === 'UNAUTHENTICATED' ||
        codigo === 'FORBIDDEN'
      ) {
        globalThis.sesion.informarError(inicio, error);
        return;
      }

      if (
        codigo === 'BAD_USER_INPUT' ||
        codigo === 'NOT_FOUND'
      ) {
        mensaje.textContent =
          'El cambio fue rechazado. ' +
          'Se actualizará el estado del pedido.';
      } else {
        mensaje.textContent =
          'No se pudo confirmar el cambio del pedido.';
      }

      recargar = true;
    } finally {
      if (escrituraPedido === operacion) {
        escrituraPedido = null;

        actualizarControlesPedidos();

        const debeRecargar =
          recargar || recargaPedidosPendiente;

        recargaPedidosPendiente = false;

        if (
          debeRecargar &&
          puedeAdministrar() &&
          vistaActual === 'pedidos'
        ) {
          cargarPedidos();
        }
      }
    }
  }

  /* ------------------------------------------------------------- productos */
  const tiposProducto = {
    EXPRESO: { valor: 'espresso', etiqueta: 'Espresso' },
    FILTRADO: { valor: 'filtrado', etiqueta: 'Filtrado' },
    PASTELERIA: { valor: 'pasteleria', etiqueta: 'Pastelería' },
  };

  function tipoConocido(tipo) {
    return Object.prototype.hasOwnProperty.call(
      tiposProducto,
      tipo
    );
  }

  function idProductoValido(id) {
    return (
      typeof id === 'string' &&
      /^[1-9]\d*$/.test(id) &&
      Number(id) <= 2147483647
    );
  }

  let ultimaEdicionProducto = 0;
  let detalleProductoPendiente = null;
  let edicionOriginalProducto = null;
  let escrituraProducto = null;
  let recargaProductosPendiente = false;

  // reemplacé innerHTML por createElement y textContent
  // para evitar la ejecución de código HTML o JavaScript malicioso.
  // mantuve la estructura de la tabla y el botón Borrar.
  function cargarProductos() {
    if (escrituraProducto) {
      recargaProductosPendiente = true;
      return;
    }

    actualizarControlesProducto();

    consultarVista(
      'productos',
      CONSULTAR_PRODUCTOS_ADMIN,
      { limit: 50 },
      function (datos) {
        const validos =
          Array.isArray(datos.productos) &&
          datos.productos.length <= 50 &&
          Array.isArray(datos.variedades) &&
          new Set(
            datos.productos.map(p => p?.id)
          ).size === datos.productos.length &&
          datos.productos.every(p =>
            p &&
            idProductoValido(p.id) &&
            typeof p.nombre === 'string' &&
            tipoConocido(p.tipo) &&
            (
              p.variedad === null ||
              typeof p.variedad?.nombre === 'string'
            ) &&
            Number.isInteger(p.precio) &&
            p.precio >= 0 &&
            p.precio <= 2147483647
          ) &&
          datos.variedades.every(v =>
            v && typeof v.nombre === 'string'
          );

        if (!validos) {
          throw new Error('Catálogo inválido.');
        }

        advertirLimite(
          'productos',
          datos.productos.length
        );

        const selector = $('#p-variedad');
        const variedadAnterior = selector.value;

        selector.replaceChildren();

        const opcionVacia = document.createElement('option');
        opcionVacia.value = '';
        opcionVacia.textContent = '—';

        selector.appendChild(opcionVacia);

        datos.variedades.forEach(function (variedad) {
          const opcion = document.createElement('option');

          opcion.value = variedad.nombre;
          opcion.textContent = variedad.nombre;

          selector.appendChild(opcion);
        });

        selector.value = variedadAnterior;

        productosCache = {};

        const tabla = $('#tabla-productos');
        tabla.replaceChildren();

        const thead = document.createElement('thead');
        const encabezado = document.createElement('tr');

        ['#', 'Nombre', 'Tipo', 'Origen', 'Precio', 'Acciones']
          .forEach(function (titulo) {
            const th = document.createElement('th');
            th.textContent = titulo;

            if (titulo === 'Precio') {
              th.className = 'num';
            }

            encabezado.appendChild(th);
          });

        thead.appendChild(encabezado);
        tabla.appendChild(thead);

        const tbody = document.createElement('tbody');

        datos.productos.forEach(function (p) {
          productosCache[p.id] = p;

          const fila = document.createElement('tr');

          function agregarCelda(valor, clase) {
            const td = document.createElement('td');

            td.textContent = valor == null
              ? ''
              : String(valor);

            if (clase) td.className = clase;

            fila.appendChild(td);
          }

          agregarCelda(p.id);
          agregarCelda(p.nombre);

          agregarCelda(
            tipoConocido(p.tipo)
              ? tiposProducto[p.tipo].etiqueta
              : p.tipo
          );

          agregarCelda(p.variedad?.nombre ?? '—');
          agregarCelda(money(p.precio), 'num');

          const acciones = document.createElement('td');

          const editar = document.createElement('button');
          editar.type = 'button';
          editar.textContent = 'Editar';
          editar.className = 'btn btn-ghost';
          editar.setAttribute('data-editar', String(p.id));

          const borrar = document.createElement('button');
          borrar.type = 'button';
          borrar.className = 'link-danger';
          borrar.textContent = 'Borrar';
          borrar.setAttribute('data-borrar', String(p.id));

          acciones.appendChild(editar);
          acciones.appendChild(borrar);

          fila.appendChild(acciones);
          tbody.appendChild(fila);
        });

        tabla.appendChild(tbody);
        actualizarControlesProducto();
      }
    );
  }

  async function editarProducto(id) {
    if (
      !puedeAdministrar() ||
      vistaActual !== 'productos' ||
      !idProductoValido(id)
    ) {
      return;
    }

    const solicitud = ++ultimaEdicionProducto;
    const inicio = generacion;
    const identidad = usuario.id;
    const consultaVista = ultimaConsulta;
    const caja = $('#producto-feedback');

    function vigente() {
      return (
        puedeAdministrar() &&
        generacion === inicio &&
        usuario.id === identidad &&
        vistaActual === 'productos' &&
        consultaVista === ultimaConsulta &&
        solicitud === ultimaEdicionProducto
      );
    }

    const operacion = { vigente };
    detalleProductoPendiente = operacion;

    feedback(caja, 'Cargando producto…', true);

    try {
      const datos = await globalThis.consultar(
        CONSULTAR_PRODUCTO_EDICION,
        { id }
      );

      if (!vigente()) return;

      const p = datos?.producto;

      const enteroValido = valor =>
        Number.isInteger(valor) &&
        valor >= 0 &&
        valor <= 2147483647;

      const detalleValido =
        p &&
        p.id === id &&
        typeof p.nombre === 'string' &&
        p.nombre.trim() !== '' &&
        tipoConocido(p.tipo) &&
        (
          p.variedad === null ||
          typeof p.variedad?.nombre === 'string'
        ) &&
        (
          p.tamanio === null ||
          typeof p.tamanio === 'string'
        ) &&
        (
          p.gramosCafe === null ||
          enteroValido(p.gramosCafe)
        ) &&
        enteroValido(p.precioBase) &&
        enteroValido(p.precioPorGramo) &&
        (
          p.descripcion === null ||
          typeof p.descripcion === 'string'
        );

      if (!detalleValido) {
        throw new Error('Detalle inválido.');
      }

      $('#producto-id').value = p.id;
      $('#p-nombre').value = p.nombre;
      $('#p-tipo').value = tiposProducto[p.tipo].valor;
      $('#p-variedad').value = p.variedad?.nombre ?? '';
      $('#p-tamano').value = p.tamanio ?? '';
      $('#p-gramos').value = p.gramosCafe ?? '';
      $('#p-precio-base').value = p.precioBase;
      $('#p-precio-gramo').value = p.precioPorGramo;
      $('#p-descripcion').value = p.descripcion ?? '';

      edicionOriginalProducto = {
        id: p.id,
        generacion: inicio,
        identidad,
        input: obtenerInputProducto(),
      };

      feedback(caja, '', true);
    } catch (error) {
      if (!vigente()) return;

      feedback(
        caja,
        'No se pudo cargar el detalle del producto.',
        false
      );

      const codigo = error?.extensions?.code;

      if (
        codigo === 'UNAUTHENTICATED' ||
        codigo === 'FORBIDDEN'
      ) {
        globalThis.sesion.informarError(inicio, error);
      }
    } finally {
      if (detalleProductoPendiente === operacion) {
        detalleProductoPendiente = null;
      }
    }
  }

  function validarFormularioProducto() {
    const nombre = $('#p-nombre').value.trim();
    const tipo = $('#p-tipo').value;

    if (!nombre) {
      return 'Ingresá el nombre del producto.';
    }

    if (!['espresso', 'filtrado', 'pasteleria'].includes(tipo)) {
      return 'Seleccioná un tipo válido.';
    }

    const campos = [
      {
        selector: '#p-precio-base',
        etiqueta: 'Precio base',
        opcional: false,
        minimo: 1,
        maximo: 99999999,
      },
      {
        selector: '#p-precio-gramo',
        etiqueta: 'Precio por gramo',
        opcional: false,
        minimo: 0,
        maximo: 99999999,
      },
      {
        selector: '#p-gramos',
        etiqueta: 'Gramos',
        opcional: true,
        minimo: 0,
        maximo: 2147483647,
      },
    ];

    for (const campo of campos) {
      const valor = $(campo.selector).value;

      if (valor === '' && campo.opcional) {
        continue;
      }

      if (valor === '') {
        return campo.etiqueta + ': campo obligatorio.';
      }

      const numero = Number(valor);

      if (
        !Number.isInteger(numero) ||
        numero < campo.minimo ||
        numero > campo.maximo
      ) {
        return campo.etiqueta + ': valor inválido.';
      }
    }

    return null;
  }

  function obtenerInputProducto() {
    const tipos = {
      espresso: 'EXPRESO',
      filtrado: 'FILTRADO',
      pasteleria: 'PASTELERIA',
    };

    return {
      nombre: $('#p-nombre').value.trim(),
      tipo: tipos[$('#p-tipo').value],
      variedad: $('#p-variedad').value || null,
      tamanio: $('#p-tamano').value || null,
      gramosCafe: $('#p-gramos').value === ''
        ? null
        : Number($('#p-gramos').value),
      precioBase: Number($('#p-precio-base').value),
      precioPorGramo: Number($('#p-precio-gramo').value),
      descripcion: $('#p-descripcion').value || null,
    };
  }

  function actualizarControlesProducto() {
    const bloqueado =
      !puedeAdministrar() || escrituraProducto !== null;

    document.querySelectorAll(
      '#form-producto input, ' +
      '#form-producto select, ' +
      '#form-producto textarea, ' +
      '#form-producto button, ' +
      '#tabla-productos button'
    ).forEach(function (control) {
      control.disabled = bloqueado;
    });
  }

  async function ejecutarEscrituraProducto(
    documento,
    variables,
    confirmado,
    limpiarAlConfirmar
  ) {
    if (
      !puedeAdministrar() ||
      vistaActual !== 'productos' ||
      escrituraProducto
    ) {
      return;
    }

    const inicio = generacion;
    const identidad = usuario.id;
    const version = ++ultimaConsulta;

    const formularioEnviado = JSON.stringify({
      id: $('#producto-id').value,
      input: obtenerInputProducto(),
    });

    const operacion = {};
    escrituraProducto = operacion;

    let recargar = false;

    actualizarControlesProducto();

    const caja = $('#producto-feedback');

    feedback(caja, 'Guardando cambios…', true);

    function vigente() {
      return (
        puedeAdministrar() &&
        generacion === inicio &&
        usuario.id === identidad &&
        vistaActual === 'productos' &&
        ultimaConsulta === version &&
        escrituraProducto === operacion
      );
    }

    try {
      const datos = await globalThis.consultar(
        documento,
        variables
      );

      if (!vigente()) return;

      if (!confirmado(datos)) {
        feedback(
          caja,
          'No se pudo confirmar la operación.',
          false
        );

        return;
      }

      const formularioActual = JSON.stringify({
        id: $('#producto-id').value,
        input: obtenerInputProducto(),
      });

      if (
        limpiarAlConfirmar &&
        formularioActual === formularioEnviado
      ) {
        limpiarFormularioProducto();
      }

      feedback(
        caja,
        'Cambio guardado correctamente.',
        true
      );

      recargar = true;
    } catch (error) {
      if (!vigente()) return;

      const codigo = error?.extensions?.code;

      if (
        codigo === 'UNAUTHENTICATED' ||
        codigo === 'FORBIDDEN'
      ) {
        globalThis.sesion.informarError(inicio, error);

        return;
      }

      if (
        codigo === 'BAD_USER_INPUT' ||
        codigo === 'NOT_FOUND'
      ) {
        feedback(
          caja,
          'La operación fue rechazada.',
          false
        );
      } else {
        feedback(
          caja,
          'No se pudo confirmar la operación. ' +
          'Verificá el resultado antes de volver a enviarla.',
          false
        );
      }
    } finally {
      if (escrituraProducto === operacion) {
        escrituraProducto = null;

        actualizarControlesProducto();

        const debeRecargar =
          recargar || recargaProductosPendiente;

        recargaProductosPendiente = false;

        if (
          debeRecargar &&
          puedeAdministrar() &&
          vistaActual === 'productos'
        ) {
          cargarProductos();
        }
      }
    }
  }

  function guardarProducto(evento) {
    evento.preventDefault();

    if (
      !puedeAdministrar() ||
      vistaActual !== 'productos' ||
      escrituraProducto ||
      detalleProductoPendiente?.vigente()
    ) {
      return;
    }

    const caja = $('#producto-feedback');
    const errorValidacion = validarFormularioProducto();

    if (errorValidacion) {
      feedback(caja, errorValidacion, false);
      return;
    }

    const id = $('#producto-id').value;
    const datos = obtenerInputProducto();

    if (!id) {
      const input = Object.fromEntries(
        Object.entries(datos).filter(
          ([, valor]) => valor !== null
        )
      );

      ejecutarEscrituraProducto(
        CREAR_PRODUCTO_ADMIN,
        { input },
        resultado =>
          idProductoValido(resultado?.crearProducto?.id),
        true
      );

      return;
    }

    if (
      !idProductoValido(id) ||
      !edicionOriginalProducto ||
      edicionOriginalProducto.id !== id ||
      edicionOriginalProducto.generacion !== generacion ||
      edicionOriginalProducto.identidad !== usuario.id
    ) {
      feedback(
        caja,
        'Seleccioná nuevamente el producto para editar.',
        false
      );
      return;
    }

    const original = edicionOriginalProducto.input;
    const input = {};

    for (const [campo, valor] of Object.entries(datos)) {
      if (valor === original[campo]) continue;

      if (valor === null) {
        feedback(
          caja,
          'El borrado de campos opcionales aún no está habilitado.',
          false
        );
        return;
      }

      input[campo] = valor;
    }

    if (Object.keys(input).length === 0) {
      feedback(caja, 'No hay cambios para guardar.', false);
      return;
    }

    ejecutarEscrituraProducto(
      ACTUALIZAR_PRODUCTO_ADMIN,
      { id, input },
      resultado =>
        resultado?.actualizarProducto?.id === id,
      true
    );
  }

  function borrarProducto(evento) {
    if (
      !puedeAdministrar() ||
      vistaActual !== 'productos' ||
      escrituraProducto
    ) {
      return;
    }

    const editar = evento.target.closest('[data-editar]');

    if (editar) {
      editarProducto(
        editar.getAttribute('data-editar')
      );
      return;
    }

    if (detalleProductoPendiente?.vigente()) return;

    const boton = evento.target.closest('[data-borrar]');

    if (!boton) return;

    const id = boton.getAttribute('data-borrar');

    if (
      !idProductoValido(id) ||
      !Object.prototype.hasOwnProperty.call(
        productosCache,
        id
      )
    ) {
      return;
    }

    if (!confirm('¿Borrar el producto #' + id + '?')) {
      return;
    }

    ejecutarEscrituraProducto(
      ELIMINAR_PRODUCTO_ADMIN,
      { id },
      resultado => resultado?.eliminarProducto === true,
      false
    );
  }

  function limpiarFormularioProducto(evento) {
    if (evento && escrituraProducto) return;

    ultimaEdicionProducto++;
    detalleProductoPendiente = null;
    edicionOriginalProducto = null;

    $('#form-producto').reset();
    $('#producto-id').value = '';

    feedback($('#producto-feedback'), '', true);
  }
  /* ---------------------------------------------------------------- upload */

  let subidaImagenPendiente = null;

  function actualizarControlesSubida() {
    const boton = $('#form-upload button[type="submit"]');

    boton.disabled =
      !puedeAdministrar() ||
      vistaActual !== 'productos' ||
      subidaImagenPendiente !== null;
  }

  function finalizarSubidaImagen(operacion) {
    if (subidaImagenPendiente !== operacion) return;

    subidaImagenPendiente = null;

    actualizarControlesSubida();
  }

  function invalidarSubidaImagen() {
    const operacion = subidaImagenPendiente;

    if (!operacion) return;

    operacion.cancelada = true;

    // Un POST iniciado puede haber producido una escritura.
    // Conservamos su bloqueo hasta recibir la finalización.
    if (operacion.fase === 'envio') return;

    finalizarSubidaImagen(operacion);

    if (operacion.fase === 'lectura') {
      operacion.lector.abort();
    }
  }

  function cambiarArchivoImagen() {
    invalidarSubidaImagen();

    $('#upload-feedback').textContent = '';

    if (subidaImagenPendiente?.fase === 'envio') {
      feedback(
        $('#upload-feedback'),
        'La subida anterior está pendiente de confirmación.',
        false
      );
    }
  }

  const OBTENER_CSRF_TOKEN = `
    query ObtenerCsrfToken {
      csrfToken
    }
  `;

  function subirArchivo(evento) {
    evento.preventDefault();

    if (
      !puedeAdministrar() ||
      vistaActual !== 'productos' ||
      subidaImagenPendiente
    ) {
      return;
    }

    const caja = $('#upload-feedback');
    const input = $('#archivo-subida');

    caja.textContent = '';

    if (!input.files || !input.files[0]) {
      feedback(caja, 'Elegí un archivo primero.', false);
      return;
    }

    const archivo = input.files[0];

    if (!/\.(png|jpe?g|webp)$/i.test(archivo.name)) {
      feedback(
        caja,
        'Formato no permitido. Elegí PNG, JPG, JPEG o WEBP.',
        false
      );
      return;
    }

    if (
      !Number.isInteger(archivo.size) ||
      archivo.size < 1 ||
      archivo.size > 716800
    ) {
      feedback(
        caja,
        'El archivo está vacío o supera el tamaño permitido de 700 KiB.',
        false
      );
      return;
    }

    const inicio = generacion;
    const identidad = usuario.id;
    const lector = new FileReader();

    const operacion = {
      lector,
      fase: 'lectura',
      cancelada: false,
    };

    subidaImagenPendiente = operacion;

    actualizarControlesSubida();

    function vigente() {
      return (
        subidaImagenPendiente === operacion &&
        !operacion.cancelada &&
        puedeAdministrar() &&
        generacion === inicio &&
        usuario.id === identidad &&
        vistaActual === 'productos' &&
        input.files?.[0] === archivo
      );
    }

    lector.onload = async function () {
      if (operacion.fase !== 'lectura') return;

      try {
        if (!vigente()) return;

        const base64 = String(lector.result)
          .split(',')[1] || '';

        if (!base64) {
          feedback(
            caja,
            'No se pudo leer la imagen.',
            false
          );
          return;
        }

        operacion.fase = 'token';

        const datos = await globalThis.consultar(
          OBTENER_CSRF_TOKEN
        );

        if (!vigente()) return;

        const token = datos?.csrfToken;

        if (
          typeof token !== 'string' ||
          !token.trim() ||
          /[\u0000-\u001f\u007f-\u009f]/.test(token)
        ) {
          feedback(
            caja,
            'No se pudo obtener un token de seguridad válido.',
            false
          );
          return;
        }

        operacion.fase = 'envio';

        const resultado = await globalThis.subirImagen(
          {
            nombre: archivo.name,
            contenidoBase64: base64,
          },
          token
        );

        if (!vigente()) return;

        feedback(
          caja,
          'Archivo subido a ' + resultado.url,
          true
        );
      } catch (error) {
        if (!vigente()) return;

        const codigo = error?.extensions?.code;

        if (
          codigo === 'UNAUTHENTICATED' ||
          codigo === 'FORBIDDEN'
        ) {
          globalThis.sesion.informarError(inicio, error);
          return;
        }

        feedback(
          caja,
          operacion.fase === 'envio'
            ? 'No se pudo confirmar la subida de la imagen.'
            : 'No se pudo obtener el token de seguridad.',
          false
        );
      } finally {
        finalizarSubidaImagen(operacion);
      }
    };

    lector.onerror = function () {
      if (vigente()) {
        feedback(
          caja,
          'No se pudo leer la imagen.',
          false
        );
      }

      finalizarSubidaImagen(operacion);
    };

    lector.onabort = function () {
      finalizarSubidaImagen(operacion);
    };

    try {
      lector.readAsDataURL(archivo);
    } catch {
      if (vigente()) {
        feedback(
          caja,
          'No se pudo leer la imagen.',
          false
        );
      }

      finalizarSubidaImagen(operacion);
    }
  }

  /* -------------------------------------------------------------- reportes */

  function fechaValida(valor) {
    if (typeof valor !== 'string') return false;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
      return false;
    }

    if (valor.startsWith('0000-')) return false;

    const fecha = new Date(valor + 'T00:00:00Z');

    return (
      !Number.isNaN(fecha.getTime()) &&
      fecha.toISOString().slice(0, 10) === valor
    );
  }

  function obtenerPeriodo(canal) {
    const campoDesde = $('#reporte-desde');
    const campoHasta = $('#reporte-hasta');

    const desde = campoDesde.value;
    const hasta = campoHasta.value;

    const invalido =
      campoDesde.validity.badInput ||
      campoHasta.validity.badInput ||
      (desde !== '' && !fechaValida(desde)) ||
      (hasta !== '' && !fechaValida(hasta)) ||
      (desde !== '' && hasta !== '' && desde > hasta);

    if (invalido) {
      consultasPorCanal[canal] =
        (consultasPorCanal[canal] || 0) + 1;

      estadoConsulta('reportes', canal).textContent =
        'El intervalo de fechas no es válido.';

      return null;
    }

    const variables = {};

    if (desde !== '') variables.desde = desde;
    if (hasta !== '') variables.hasta = hasta;

    return variables;
  }

  function describirPeriodo(variables) {
    return (
      'Período: ' +
      (variables.desde || 'Sin fecha inicial') +
      ' — ' +
      (variables.hasta || 'Sin fecha final')
    );
  }

  function enteroNoNegativo(valor) {
    return Number.isInteger(valor) && valor >= 0;
  }

  function cargarReportes() {
    if (!puedeAdministrar()) return;

    const variables = obtenerPeriodo('reportes');

    if (!variables) return;

    consultarVista(
      'reportes',
      CONSULTAR_REPORTES_ADMIN,
      variables,
      function (datos) {
        const facturacion = datos.facturacion;
        const mas = datos.masVendido;
        const cantidades = datos.cantidadVendidaPorTipo;

        const valido =
          facturacion &&
          enteroNoNegativo(facturacion.facturado) &&
          enteroNoNegativo(facturacion.pedidos) &&
          enteroNoNegativo(datos.ticketPromedio) &&
          (
            mas === null ||
            (
              mas &&
              typeof mas.nombre === 'string' &&
              enteroNoNegativo(mas.unidades)
            )
          ) &&
          Array.isArray(cantidades) &&
          cantidades.every(c =>
            c &&
            typeof c.tipo === 'string' &&
            enteroNoNegativo(c.unidades)
          );

        if (!valido) {
          throw new Error('Reporte inválido.');
        }

        const kpis = [
          {
            label: 'Facturación',
            value: money(facturacion.facturado),
          },
          {
            label: 'Pedidos',
            value: facturacion.pedidos,
          },
          {
            label: 'Ticket promedio',
            value: money(datos.ticketPromedio),
          },
          {
            label: 'Más vendido',
            value: mas
              ? mas.nombre + ' (' + mas.unidades + ')'
              : 'Sin ventas',
          },
          {
            label: 'Unidades por tipo',
            value: cantidades
              .map(c => c.tipo + ': ' + c.unidades)
              .join(' · ') || 'Sin ventas',
          },
        ];

        const fragmento =
          document.createDocumentFragment();

        kpis.forEach(function (k) {
          const tarjeta = document.createElement('div');
          tarjeta.className = 'kpi';

          const etiqueta = document.createElement('div');
          etiqueta.className = 'kpi-label';
          etiqueta.textContent = k.label;

          const valor = document.createElement('div');
          valor.className = 'kpi-value';
          valor.textContent = k.value;

          tarjeta.append(etiqueta, valor);
          fragmento.appendChild(tarjeta);
        });

        $('#kpis-reportes').replaceChildren(fragmento);

        $('#reportes-periodo').textContent =
          describirPeriodo(variables);
      },
      'reportes'
    );
  }

  function consultarVentas() {
    if (!puedeAdministrar()) return;

    const variables = obtenerPeriodo('ventas');

    if (!variables) return;

    const origen = $('#reporte-variedad').value.trim();

    if (origen !== '') variables.origen = origen;

    consultarVista(
      'reportes',
      CONSULTAR_VENTAS_POR_ORIGEN,
      variables,
      function (datos) {
        const ventas = datos.reportePorOrigen;

        if (
          !Array.isArray(ventas) ||
          !ventas.every(v =>
            v &&
            typeof v.variedad === 'string' &&
            typeof v.producto === 'string' &&
            enteroNoNegativo(v.unidades) &&
            enteroNoNegativo(v.facturado)
          )
        ) {
          throw new Error('Reporte por origen inválido.');
        }

        const fragmento =
          document.createDocumentFragment();

        const thead = document.createElement('thead');
        const encabezado = document.createElement('tr');

        ['Origen', 'Producto', 'Unidades', 'Total']
          .forEach(function (titulo) {
            const th = document.createElement('th');
            th.textContent = titulo;
            encabezado.appendChild(th);
          });

        thead.appendChild(encabezado);
        fragmento.appendChild(thead);

        const tbody = document.createElement('tbody');

        if (ventas.length === 0) {
          const fila = document.createElement('tr');
          const celda = document.createElement('td');

          celda.colSpan = 4;
          celda.textContent = 'No hay ventas.';

          fila.appendChild(celda);
          tbody.appendChild(fila);
        }

        ventas.forEach(function (v) {
          const fila = document.createElement('tr');

          [
            v.variedad,
            v.producto,
            v.unidades,
            money(v.facturado),
          ].forEach(function (valor, posicion) {
            const td = document.createElement('td');

            td.textContent = String(valor);

            if (posicion >= 2) td.className = 'num';

            fila.appendChild(td);
          });

          tbody.appendChild(fila);
        });

        fragmento.appendChild(tbody);

        $('#tabla-ventas').replaceChildren(fragmento);

        $('#ventas-periodo').textContent =
          describirPeriodo(variables) +
          ' · Origen: ' +
          (variables.origen || 'Todos');
      },
      'ventas'
    );
  }

  /* -------------------------------------------------------------- usuarios */

  const rolesUsuarios = [
    'CLIENTE',
    'MOZO',
    'BARISTA',
    'ADMIN',
  ];

  let usuariosCache = new Map();
  let usuariosVigentes = false;
  let escrituraUsuario = null;
  let recargaUsuariosPendiente = false;

  function limpiarUsuarios() {
    usuariosCache.clear();
    usuariosVigentes = false;
    recargaUsuariosPendiente = false;

    $('#tabla-usuarios').replaceChildren();

    $$('[data-panel="usuarios"] .estado-consulta')
      .forEach(function (nodo) {
        nodo.textContent = '';
      });
  }

  function actualizarControlesUsuarios() {
    $$('#tabla-usuarios .sel-rol').forEach(function (select) {
      select.disabled = (
        !puedeAdministrar() ||
        !usuariosVigentes ||
        Boolean(escrituraUsuario) ||
        select.getAttribute('data-usuario') ===
        String(usuario?.id)
      );
    });
  }

  function presentarUsuarios() {
    const tabla = $('#tabla-usuarios');

    tabla.replaceChildren();

    const thead = document.createElement('thead');
    const encabezado = document.createElement('tr');

    ['#', 'Usuario', 'Nombre', 'Rol', 'Acciones']
      .forEach(function (titulo) {
        const th = document.createElement('th');
        th.textContent = titulo;
        encabezado.appendChild(th);
      });

    thead.appendChild(encabezado);
    tabla.appendChild(thead);

    const tbody = document.createElement('tbody');

    usuariosCache.forEach(function (u) {
      const fila = document.createElement('tr');

      function agregarCelda(valor) {
        const td = document.createElement('td');
        td.textContent = valor == null ? '' : String(valor);
        fila.appendChild(td);
        return td;
      }

      agregarCelda(u.id);
      agregarCelda(u.usuario);
      agregarCelda(u.nombre);

      const tdRol = agregarCelda('');
      const badge = document.createElement('span');

      badge.className = 'badge';
      badge.textContent = u.rol.toLowerCase();

      if (u.rol === 'ADMIN') {
        badge.classList.add('badge-admin');
      }

      tdRol.appendChild(badge);

      const tdAcciones = agregarCelda('');

      if (String(u.id) === String(usuario.id)) {
        tdAcciones.textContent = 'Tu cuenta';
      } else {
        const select = document.createElement('select');

        select.className = 'sel-rol';
        select.setAttribute('data-usuario', u.id);

        select.setAttribute(
          'aria-label',
          'Cambiar rol de ' + u.usuario
        );

        rolesUsuarios.forEach(function (rol) {
          const opcion = document.createElement('option');

          opcion.value = rol;
          opcion.textContent = rol.toLowerCase();
          opcion.selected = rol === u.rol;

          select.appendChild(opcion);
        });

        tdAcciones.appendChild(select);
      }

      tbody.appendChild(fila);
    });

    tabla.appendChild(tbody);

    actualizarControlesUsuarios();
  }

  function cargarUsuarios() {
    if (!puedeAdministrar() || vistaActual !== 'usuarios') {
      return;
    }

    if (escrituraUsuario) {
      recargaUsuariosPendiente = true;
      return;
    }

    usuariosVigentes = false;
    actualizarControlesUsuarios();

    consultarVista(
      'usuarios',
      CONSULTAR_USUARIOS_ADMIN,
      {},
      function (datos) {
        if (!Array.isArray(datos.usuarios)) {
          throw new Error('Listado inválido.');
        }

        const nuevos = new Map();

        for (const u of datos.usuarios) {
          if (
            !u ||
            !idProductoValido(u.id) ||
            typeof u.usuario !== 'string' ||
            typeof u.nombre !== 'string' ||
            !rolesUsuarios.includes(u.rol) ||
            nuevos.has(u.id)
          ) {
            throw new Error('Usuario inválido.');
          }

          nuevos.set(u.id, {
            id: u.id,
            usuario: u.usuario,
            nombre: u.nombre,
            rol: u.rol,
          });
        }

        usuariosCache = nuevos;
        usuariosVigentes = true;

        presentarUsuarios();
      }
    );
  }

  async function cambiarRol(evento) {
    const select = evento.target.closest('.sel-rol');

    if (!select) return;

    const id = select.getAttribute('data-usuario');
    const destino = select.value;
    const registro = usuariosCache.get(id);

    if (registro) {
      select.value = registro.rol;
    }

    if (
      !puedeAdministrar() ||
      vistaActual !== 'usuarios' ||
      !usuariosVigentes ||
      escrituraUsuario ||
      !registro ||
      !idProductoValido(id) ||
      String(id) === String(usuario.id) ||
      !rolesUsuarios.includes(destino) ||
      destino === registro.rol ||
      select.disabled ||
      !$('#tabla-usuarios').contains(select)
    ) {
      return;
    }

    const inicio = generacion;
    const identidad = String(usuario.id);
    const version = ++ultimaConsulta;

    const operacion = {};
    escrituraUsuario = operacion;

    actualizarControlesUsuarios();

    const mensaje = estadoConsulta(
      'usuarios',
      'escrituraUsuarios'
    );

    mensaje.textContent = 'Guardando cambio de rol…';

    function vigente() {
      return (
        puedeAdministrar() &&
        generacion === inicio &&
        String(usuario.id) === identidad &&
        vistaActual === 'usuarios' &&
        ultimaConsulta === version &&
        escrituraUsuario === operacion
      );
    }

    try {
      const datos = await globalThis.consultar(
        CAMBIAR_ROL_ADMIN,
        {
          usuarioId: id,
          rol: destino,
        }
      );

      if (!vigente()) return;

      const confirmado = datos?.cambiarRol;

      if (
        !confirmado ||
        confirmado.id !== id ||
        confirmado.rol !== destino
      ) {
        usuariosVigentes = false;

        mensaje.textContent =
          'No se pudo confirmar el cambio. Actualizá el listado.';

        return;
      }

      registro.rol = confirmado.rol;

      presentarUsuarios();

      mensaje.textContent = 'Rol actualizado correctamente.';
    } catch (error) {
      if (!vigente()) return;

      const codigo = error?.extensions?.code;

      usuariosVigentes = false;

      if (
        codigo === 'UNAUTHENTICATED' ||
        codigo === 'FORBIDDEN'
      ) {
        limpiarUsuarios();
        globalThis.sesion.informarError(inicio, error);
      } else if (
        codigo === 'BAD_USER_INPUT' ||
        codigo === 'NOT_FOUND'
      ) {
        mensaje.textContent =
          'Cambio rechazado. Actualizá el listado.';
      } else {
        mensaje.textContent =
          'No se pudo confirmar el cambio. Actualizá el listado.';
      }
    } finally {
      if (escrituraUsuario === operacion) {
        escrituraUsuario = null;

        actualizarControlesUsuarios();

        if (
          recargaUsuariosPendiente &&
          puedeAdministrar() &&
          vistaActual === 'usuarios'
        ) {
          recargaUsuariosPendiente = false;
          cargarUsuarios();
        }
      }
    }
  }

  /* ----------------------------------------------------------- reseñas */

  const CONSULTAR_RESENAS_ADMIN = `
    query ConsultarResenasAdmin($limit: Int!) {
      resenas(limit: $limit) {
        id
        autor
        texto
        puntaje
      }
    }
  `;

  const ELIMINAR_RESENA_ADMIN = `
    mutation EliminarResenaAdmin($id: ID!) {
      eliminarResena(id: $id)
    }
  `;

  function actualizarControlesResenas() {
    const habilitado =
      puedeAdministrar() &&
      vistaActual === 'resenas' &&
      resenasVigentes &&
      !escrituraResena;

    $('#tabla-resenas')
      .querySelectorAll('button[data-resena]')
      .forEach(function (boton) {
        boton.disabled = !habilitado;
      });
  }

  function cargarResenas() {
    if (!puedeAdministrar() || vistaActual !== 'resenas') {
      return;
    }

    if (escrituraResena) {
      recargaResenasPendiente = true;
      return;
    }

    resenasVigentes = false;
    actualizarControlesResenas();

    consultarVista(
      'resenas',
      CONSULTAR_RESENAS_ADMIN,
      { limit: 50 },
      function (datos) {
        const resenas = datos.resenas;

        const validas =
          Array.isArray(resenas) &&
          resenas.length <= 50 &&
          new Set(resenas.map(r => r?.id)).size === resenas.length &&
          resenas.every(r =>
            r &&
            typeof r.id === 'string' &&
            /^[1-9]\d*$/.test(r.id) &&
            typeof r.autor === 'string' &&
            typeof r.texto === 'string' &&
            Number.isInteger(r.puntaje) &&
            r.puntaje >= 1 &&
            r.puntaje <= 5
          );

        if (!validas) {
          throw new Error('Listado de reseñas inválido.');
        }

        const thead = document.createElement('thead');
        const encabezado = document.createElement('tr');

        ['Autor', 'Texto', 'Puntaje', 'Acciones']
          .forEach(function (titulo) {
            const th = document.createElement('th');
            th.textContent = titulo;
            encabezado.appendChild(th);
          });

        thead.appendChild(encabezado);

        const tbody = document.createElement('tbody');

        resenas.forEach(function (resena) {
          const fila = document.createElement('tr');

          [resena.autor, resena.texto, resena.puntaje]
            .forEach(function (valor) {
              const celda = document.createElement('td');
              celda.textContent = String(valor);
              fila.appendChild(celda);
            });

          const acciones = document.createElement('td');
          const boton = document.createElement('button');

          boton.type = 'button';
          boton.className = 'btn btn-ghost';
          boton.textContent = 'Eliminar';
          boton.dataset.resena = resena.id;

          acciones.appendChild(boton);
          fila.appendChild(acciones);
          tbody.appendChild(fila);
        });

        $('#tabla-resenas').replaceChildren(thead, tbody);

        resenasCache = new Map(
          resenas.map(r => [r.id, r])
        );

        $('#resenas-limite').textContent =
          resenas.length === 50
            ? 'Límite de 50 reseñas alcanzado. Puede haber más reseñas.'
            : '';

        resenasVigentes = true;
        actualizarControlesResenas();
      }
    );
  }

  async function eliminarResena(evento) {
    const boton = evento.target.closest(
      'button[data-resena]'
    );

    if (
      !boton ||
      boton.disabled ||
      !puedeAdministrar() ||
      vistaActual !== 'resenas' ||
      !resenasVigentes ||
      escrituraResena
    ) {
      return;
    }

    const id = boton.dataset.resena;

    if (!resenasCache.has(id)) return;

    if (!confirm('¿Confirmás eliminar esta reseña?')) {
      return;
    }

    if (
      !puedeAdministrar() ||
      vistaActual !== 'resenas' ||
      escrituraResena ||
      !resenasVigentes ||
      !resenasCache.has(id)
    ) {
      return;
    }

    const operacion = {
      generacion,
      usuarioId: usuario.id,
      navegacion: ultimaConsulta,
    };

    escrituraResena = operacion;
    resenasVigentes = false;

    consultasPorCanal.resenas =
      (consultasPorCanal.resenas || 0) + 1;

    actualizarControlesResenas();

    const caja = $('#resenas-feedback');

    caja.textContent = 'Eliminando reseña…';

    let confirmada = false;

    function sesionVigente() {
      return (
        escrituraResena === operacion &&
        puedeAdministrar() &&
        generacion === operacion.generacion &&
        usuario.id === operacion.usuarioId
      );
    }

    function vistaVigente() {
      return (
        sesionVigente() &&
        vistaActual === 'resenas' &&
        ultimaConsulta === operacion.navegacion
      );
    }

    try {
      const datos = await globalThis.consultar(
        ELIMINAR_RESENA_ADMIN,
        { id }
      );

      if (!sesionVigente()) return;

      if (datos?.eliminarResena !== true) {
        if (vistaVigente()) {
          caja.textContent =
            'No se pudo confirmar la eliminación. Actualizá el listado antes de volver a operar.';
        }

        return;
      }

      confirmada = true;

      if (vistaVigente()) {
        caja.textContent = 'Reseña eliminada.';
      }

    } catch (error) {
      if (!sesionVigente()) return;

      const codigo = error?.extensions?.code;

      if (vistaVigente()) {
        caja.textContent =
          'No se pudo confirmar la eliminación. Actualizá el listado antes de volver a operar.';
      }

      if (
        codigo === 'UNAUTHENTICATED' ||
        codigo === 'FORBIDDEN'
      ) {
        globalThis.sesion.informarError(
          operacion.generacion,
          error
        );
      }

    } finally {
      if (escrituraResena === operacion) {
        escrituraResena = null;

        const recargar =
          confirmada || recargaResenasPendiente;

        recargaResenasPendiente = false;

        actualizarControlesResenas();

        if (
          recargar &&
          puedeAdministrar() &&
          vistaActual === 'resenas'
        ) {
          cargarResenas();
        }
      }
    }
  }

  /* ----------------------------------------------------------- herramientas */
  let conexionPendiente = null;

  async function probarConexion(evento) {
    evento.preventDefault();

    const formulario = $('#form-conexion');

    const panel = formulario.closest('[data-panel]');
    const vista = panel.getAttribute('data-panel');

    if (
      !puedeAdministrar() ||
      vistaActual !== vista ||
      conexionPendiente
    ) {
      return;
    }

    const entrada = $('#conexion-host');
    const salida = $('#salida-conexion');
    const boton = formulario.querySelector(
      'button[type="submit"]'
    );

    const host = entrada.value.trim();

    if (!host) {
      salida.textContent =
        'Ingresá el servidor del proveedor.';
      return;
    }

    const inicio = generacion;
    const identidad = String(usuario.id);
    const navegacion = ultimaConsulta;

    const operacion = {};
    conexionPendiente = operacion;

    boton.disabled = true;
    entrada.disabled = true;

    salida.textContent = 'Probando…';

    function vigente() {
      return (
        puedeAdministrar() &&
        generacion === inicio &&
        String(usuario.id) === identidad &&
        vistaActual === vista &&
        ultimaConsulta === navegacion &&
        conexionPendiente === operacion
      );
    }

    try {
      const datos = await globalThis.consultar(
        PROBAR_CONEXION_ADMIN,
        { host }
      );

      if (!vigente()) return;

      const resultado = datos?.probarConexion;

      if (
        !resultado ||
        typeof resultado.comando !== 'string' ||
        (
          resultado.salida !== null &&
          typeof resultado.salida !== 'string'
        ) ||
        (
          resultado.error !== null &&
          typeof resultado.error !== 'string'
        )
      ) {
        salida.textContent =
          'No se pudo validar el resultado de conexión.';
        return;
      }

      salida.textContent =
        '$ ' + resultado.comando + '\n\n' +
        (resultado.salida ?? '') +
        (
          resultado.error
            ? '\n[stderr]\n' + resultado.error
            : ''
        );
    } catch (error) {
      if (!vigente()) return;

      salida.textContent =
        'No se pudo realizar la prueba de conexión.';

      const codigo = error?.extensions?.code;

      if (
        codigo === 'UNAUTHENTICATED' ||
        codigo === 'FORBIDDEN'
      ) {
        globalThis.sesion.informarError(inicio, error);
      }
    } finally {
      if (conexionPendiente === operacion) {
        conexionPendiente = null;
        boton.disabled = false;
        entrada.disabled = false;
      }
    }
  }

  /* ------------------------------------------------------------------ tabs */
  function seleccionarVista(vista) {
    if (
      vistaActual === 'productos' &&
      vista !== 'productos'
    ) {
      invalidarSubidaImagen();
    }

    vistaActual = vista;

    actualizarControlesSubida();

    $$('.tab').forEach(function (tab) {
      tab.classList.toggle(
        'is-active',
        tab.getAttribute('data-vista') === vista
      );
    });

    $$('.tab-panel').forEach(function (panel) {
      panel.classList.toggle(
        'is-active',
        panel.getAttribute('data-panel') === vista
      );
    });
  }

  function activarTab(evento) {
    if (!puedeAdministrar()) return;

    const tab = evento.target.closest('.tab');

    if (!tab) return;

    ultimaConsulta++;

    seleccionarVista(tab.getAttribute('data-vista'));
    cargarVistaActual();
  }

  /* ------------------------------------------------------------------ init */
  function init() {
    // FALLA (XSS de DOM): se lee un parámetro de la URL y se inyecta con
    // innerHTML. Al abrir admin.html?vista=<script>...</script> se ejecuta
    // código en el navegador del admin.
    var params = new URLSearchParams(window.location.search);
    var objetivo = params.get('vista');
    if (objetivo) {
      $('#panel-bienvenida').textContent = 'Panel ' + objetivo;
    }

    $('#form-login').addEventListener('submit', iniciarSesion);
    $('#btn-logout').addEventListener('click', globalThis.sesion.cerrar);
    $('#btn-refrescar').addEventListener(
      'click',
      cargarVistaActual
    );
    $('#tabs').addEventListener('click', activarTab);
    $('#tabla-pedidos').addEventListener('click', cambiarEstado);
    $('#tabla-productos').addEventListener('click', borrarProducto);
    $('#tabla-resenas').addEventListener('click', eliminarResena);
    $('#form-producto').addEventListener('submit', guardarProducto);
    $('#btn-limpiar-producto').addEventListener('click', limpiarFormularioProducto);
    $('#form-upload').addEventListener(
      'submit',
      subirArchivo
    );

    $('#archivo-subida').addEventListener(
      'change',
      cambiarArchivoImagen
    );
    $('#btn-reporte-variedad').addEventListener('click', consultarVentas);
    $('#tabla-usuarios').addEventListener('change', cambiarRol);
    $('#form-conexion').addEventListener('submit', probarConexion);

    $('#reintentar-sesion').addEventListener('click', globalThis.sesion.verificar);
    globalThis.sesion.suscribir(mostrarSesion);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
