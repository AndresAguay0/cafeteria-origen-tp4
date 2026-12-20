/* =============================================================================
   Cafetería Origen — lógica del panel de administración
   ============================================================================= */
(function () {
  'use strict';

  var API = '/api';
  var usuario = null;
  var generacion = 0;
  var productosCache = {};
  var avisoSesion = null;
  var vistaActual = 'resumen';
  var ultimaConsulta = 0;
  var sesionPanel = null;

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

  function mostrarSesion(aviso) {
    avisoSesion = aviso;
    generacion = aviso.generacion;
    usuario = aviso.identidad;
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

    sesionPanel = null;
    ultimaConsulta++;

    const panel = $('#vista-panel');
    panel.hidden = true;
    $('#admin-user').textContent = '';
    $('#panel-bienvenida').textContent = 'Panel';
    productosCache = {};
    panel.querySelectorAll('form').forEach(function (form) { form.reset(); });
    $('#producto-id').value = '';
    $('#reporte-variedad').value = '';
    panel.querySelectorAll(
      'table, .kpi-grid, .output, .form-feedback, .estado-consulta'
    ).forEach(function (nodo) {
      nodo.replaceChildren();
    });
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
    }
  }

  async function consultarVista(vista, documento, variables, aplicar) {
    if (!puedeAdministrar() || vistaActual !== vista) return;

    const solicitud = ++ultimaConsulta;
    const inicio = generacion;
    const id = usuario.id;

    function vigente() {
      return (
        puedeAdministrar() &&
        generacion === inicio &&
        usuario.id === id &&
        vistaActual === vista &&
        solicitud === ultimaConsulta
      );
    }

    const panel = document.querySelector(
      '[data-panel="' + vista + '"]'
    );

    let mensaje = panel.querySelector('.estado-consulta');

    if (!mensaje) {
      mensaje = document.createElement('p');
      mensaje.className = 'estado-consulta';
      mensaje.setAttribute('role', 'status');
      panel.prepend(mensaje);
    }

    mensaje.textContent = 'Cargando…';

    try {
      const datos = await globalThis.consultar(
        documento,
        variables
      );

      if (!vigente()) return;

      if (!datos || typeof datos !== 'object') {
        throw new Error('Respuesta inválida.');
      }

      aplicar(datos);
      mensaje.textContent = '';
    } catch (error) {
      if (!vigente()) return;

      mensaje.textContent = 'No se pudieron cargar los datos.';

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
      `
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
      `,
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
        var tdAcciones = agregarCelda('');
        var select = document.createElement('select');
        select.className = 'sel-estado';
        select.setAttribute('data-pedido', String(p.id));

        ['abierto', 'preparando', 'listo', 'entregado'].forEach(function (estado) {
          var opcion = document.createElement('option');
          opcion.value = estado;
          opcion.textContent = estado;
          opcion.selected = estado === p.estado;
          select.appendChild(opcion);
        });

        tdAcciones.appendChild(select);
      }

      tbody.appendChild(tr);
    });

    fragmento.appendChild(tbody);
    return fragmento;
  }

  function cargarPedidos() {
    if (!puedeAdministrar()) return;
    alResponder(api('/pedidos'), function (resp) {
      var pedidos = resp.data.pedidos || [];
      $('#tabla-pedidos').replaceChildren(tablaPedidos(pedidos, true));
    });
  }

  function cambiarEstado(evento) {
    if (!puedeAdministrar()) return;
    var select = evento.target.closest('.sel-estado');
    if (!select) return;
    var id = select.getAttribute('data-pedido');
    alResponder(patchJSON('/pedidos/' + id + '/estado', { estado: select.value }), function (resp) {
      if (!resp.ok) {
        alert('No se pudo cambiar el estado: ' + (resp.data.error || 'error'));
      }
      cargarPedidos();
    });
  }

  /* ------------------------------------------------------------- productos */
  // reemplacé innerHTML por createElement y textContent
  // para evitar la ejecución de código HTML o JavaScript malicioso.
  // mantuve la estructura de la tabla y el botón Borrar.
  function cargarProductos() {
    consultarVista(
      'productos',
      `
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
    `,
      { limit: 50 },
      function (datos) {
        if (
          !Array.isArray(datos.productos) ||
          !Array.isArray(datos.variedades)
        ) {
          throw new Error('Catálogo inválido.');
        }

        var productos = datos.productos;
        productosCache = {};

        var tabla = $('#tabla-productos');
        tabla.replaceChildren();

        // Encabezado de la tabla
        var thead = document.createElement('thead');
        var filaEncabezado = document.createElement('tr');

        ['#', 'Nombre', 'Tipo', 'Origen', 'Precio', 'Acciones'].forEach(function (titulo) {
          var th = document.createElement('th');
          th.textContent = titulo;

          if (titulo === 'Precio') {
            th.className = 'num';
          }

          filaEncabezado.appendChild(th);
        });

        thead.appendChild(filaEncabezado);
        tabla.appendChild(thead);

        // Cuerpo de la tabla
        var tbody = document.createElement('tbody');

        productos.forEach(function (p) {
          productosCache[p.id] = p;

          var fila = document.createElement('tr');

          function agregarCelda(valor, clase) {
            var td = document.createElement('td');
            td.textContent = valor == null ? '' : String(valor);

            if (clase) {
              td.className = clase;
            }

            fila.appendChild(td);
          }

          agregarCelda(p.id);
          agregarCelda(p.nombre);
          agregarCelda(p.tipo);
          agregarCelda(p.variedad?.nombre || '—');
          agregarCelda(money(p.precio), 'num');

          // Botón Borrar
          var tdAcciones = document.createElement('td');
          var boton = document.createElement('button');

          boton.className = 'link-danger';
          boton.textContent = 'Borrar';
          boton.setAttribute('data-borrar', String(p.id));

          tdAcciones.appendChild(boton);
          fila.appendChild(tdAcciones);

          tbody.appendChild(fila);
        });

        tabla.appendChild(tbody);
      });
  }


  function guardarProducto(evento) {
    evento.preventDefault();
    if (!puedeAdministrar()) return;

    var caja = $('#producto-feedback');
    var id = $('#producto-id').value;

    var cuerpo = {
      nombre: $('#p-nombre').value,
      tipo: $('#p-tipo').value,
      variedad: $('#p-variedad').value || null,
      tamano: $('#p-tamano').value || null,
      gramos: $('#p-gramos').value ? Number($('#p-gramos').value) : null,
      precio_base: Number($('#p-precio-base').value || 0),
      precio_por_gramo: Number($('#p-precio-gramo').value || 0),
      descripcion: $('#p-descripcion').value,
    };

    var peticion = id ? putJSON('/admin/productos/' + id, cuerpo) : postJSON('/admin/productos', cuerpo);

    alResponder(peticion, function (resp) {
      if (!resp.ok) {
        feedback(caja, 'No se pudo guardar: ' + (resp.data.error || 'error desconocido'), false);
        return;
      }
      feedback(caja, 'Producto guardado correctamente.', true);
      $('#form-producto').reset();
      $('#producto-id').value = '';
      cargarProductos();
    });
  }

  function borrarProducto(evento) {
    if (!puedeAdministrar()) return;
    var btn = evento.target.closest('[data-borrar]');
    if (!btn) return;
    var id = btn.getAttribute('data-borrar');
    if (!confirm('¿Borrar el producto #' + id + '?')) return;

    alResponder(api('/admin/productos/' + id, { method: 'DELETE' }), function (resp) {
      if (!resp.ok) alert('No se pudo borrar: ' + (resp.data.error || 'error'));
      cargarProductos();
    });
  }

  function limpiarFormularioProducto() {
    $('#form-producto').reset();
    $('#producto-id').value = '';
  }

  /* ---------------------------------------------------------------- upload */
  function subirArchivo(evento) {
    evento.preventDefault();
    if (!puedeAdministrar()) return;

    var caja = $('#upload-feedback');
    var input = $('#archivo-subida');
    if (!input.files || !input.files[0]) {
      feedback(caja, 'Elegí un archivo primero.', false);
      return;
    }

    var archivo = input.files[0];
    var lector = new FileReader();

    lector.onload = siSigueVigente(function () {
      var base64 = String(lector.result).split(',')[1] || '';
      alResponder(postJSON('/admin/subir-archivo', {
        nombre: archivo.name,
        contenidoBase64: base64,
      }), function (resp) {
        if (!resp.ok) {
          feedback(caja, 'No se pudo subir: ' + (resp.data.error || 'error desconocido'), false);
          return;
        }
        feedback(caja, 'Archivo subido a ' + resp.data.url, true);
      });
    });

    lector.readAsDataURL(archivo);
  }

  /* -------------------------------------------------------------- reportes */
  function cargarReportes() {
    if (!puedeAdministrar()) return;
    alResponder(api('/reportes/facturacion'), function (f) {
      alResponder(api('/reportes/ticket-promedio'), function (t) {
        alResponder(api('/reportes/mas-vendido'), function (m) {
          var mas = m.data.producto;
          var kpis = [
            { label: 'Facturación', value: money(f.data.facturado) },
            { label: 'Pedidos', value: f.data.pedidos },
            { label: 'Ticket promedio', value: money(t.data.promedio) },
            { label: 'Más vendido', value: mas ? mas.nombre + ' (' + mas.unidades + ')' : '—' },
          ];

          var contenedor = $('#kpis-reportes');
          contenedor.replaceChildren();

          kpis.forEach(function (k) {
            var tarjeta = document.createElement('div');
            tarjeta.className = 'kpi';

            var etiqueta = document.createElement('div');
            etiqueta.className = 'kpi-label';
            etiqueta.textContent = k.label;

            var valor = document.createElement('div');
            valor.className = 'kpi-value';
            valor.textContent = k.value;

            tarjeta.appendChild(etiqueta);
            tarjeta.appendChild(valor);
            contenedor.appendChild(tarjeta);
          });
        });
      });
    });
  }

  function consultarVentas() {
    if (!puedeAdministrar()) return;
    var caja = $('#reporte-feedback');
    var variedad = $('#reporte-variedad').value;

    alResponder(api('/reportes/ventas-por-variedad?variedad=' + encodeURIComponent(variedad)), function (resp) {
      var tabla = $('#tabla-ventas');

      if (!resp.ok) {
        feedback(caja, 'Error: ' + (resp.data.error || 'desconocido'), false);
        tabla.replaceChildren();
        return;
      }

      var ventas = resp.data.ventas || [];
      tabla.replaceChildren();

      var thead = document.createElement('thead');
      var encabezado = document.createElement('tr');

      ['Origen', 'Producto', 'Unidades', 'Total'].forEach(function (titulo) {
        var th = document.createElement('th');
        th.textContent = titulo;

        if (titulo === 'Unidades' || titulo === 'Total') {
          th.className = 'num';
        }

        encabezado.appendChild(th);
      });

      thead.appendChild(encabezado);
      tabla.appendChild(thead);

      var tbody = document.createElement('tbody');

      ventas.forEach(function (v) {
        var fila = document.createElement('tr');

        function agregarCelda(valor, clase) {
          var td = document.createElement('td');
          td.textContent = valor == null ? '' : String(valor);

          if (clase) td.className = clase;

          fila.appendChild(td);
        }

        agregarCelda(v.variedad);
        agregarCelda(v.nombre);
        agregarCelda(v.unidades, 'num');
        agregarCelda(money(v.total), 'num');

        tbody.appendChild(fila);
      });

      tabla.appendChild(tbody);
      feedback(caja, 'Consulta realizada.', true);
    });
  }

  /* -------------------------------------------------------------- usuarios */

  function cargarUsuarios() {
    consultarVista(
      'usuarios',
      `
        query ConsultarUsuariosAdmin {
          usuarios {
            id
            usuario
            nombre
            rol
          }
        }
      `,
      {},
      function (datos) {
        if (!Array.isArray(datos.usuarios)) {
          throw new Error('Listado inválido.');
        }

        var usuarios = datos.usuarios.map(function (u) {
          return {
            ...u,
            username: u.usuario,
            rol: u.rol.toLowerCase(),
          };
        });
        var tabla = $('#tabla-usuarios');

        tabla.replaceChildren();

        var thead = document.createElement('thead');
        var encabezado = document.createElement('tr');

        ['#', 'Usuario', 'Nombre', 'Rol', 'Acciones'].forEach(function (titulo) {
          var th = document.createElement('th');
          th.textContent = titulo;
          encabezado.appendChild(th);
        });

        thead.appendChild(encabezado);
        tabla.appendChild(thead);

        var tbody = document.createElement('tbody');

        usuarios.forEach(function (u) {
          var fila = document.createElement('tr');

          function agregarCelda(valor) {
            var td = document.createElement('td');
            td.textContent = valor == null ? '' : String(valor);
            fila.appendChild(td);
            return td;
          }

          agregarCelda(u.id);
          agregarCelda(u.username);
          agregarCelda(u.nombre);

          var tdRol = agregarCelda('');
          var badge = document.createElement('span');
          badge.className = 'badge';

          if (u.rol === 'admin') {
            badge.classList.add('badge-admin');
          }

          badge.textContent = u.rol;
          tdRol.appendChild(badge);

          var tdAcciones = agregarCelda('');
          var select = document.createElement('select');

          select.className = 'sel-rol';
          select.setAttribute('data-usuario', String(u.id));

          ['cliente', 'mozo', 'barista', 'admin'].forEach(function (rol) {
            var opcion = document.createElement('option');
            opcion.value = rol;
            opcion.textContent = rol;
            opcion.selected = rol === u.rol;
            select.appendChild(opcion);
          });

          tdAcciones.appendChild(select);
          tbody.appendChild(fila);
        });

        tabla.appendChild(tbody);
      });
  }


  function cambiarRol(evento) {
    if (!puedeAdministrar()) return;
    var select = evento.target.closest('.sel-rol');
    if (!select) return;
    var id = select.getAttribute('data-usuario');

    alResponder(putJSON('/admin/usuarios/' + id, { rol: select.value }), function (resp) {
      if (!resp.ok) alert('No se pudo actualizar: ' + (resp.data.error || 'error'));
      cargarUsuarios();
    });
  }

  function cambiarPassword(evento) {
    evento.preventDefault();
    if (!puedeAdministrar()) return;

    var caja = $('#password-feedback');
    alResponder(postJSON('/admin/cambiar-contrasena', { nueva: $('#nueva-password').value }), function (resp) {
      if (!resp.ok) {
        feedback(caja, 'No se pudo cambiar: ' + (resp.data.error || 'error desconocido'), false);
        return;
      }
      feedback(caja, 'Contraseña actualizada.', true);
      $('#nueva-password').value = '';
    });
  }

  /* ----------------------------------------------------------- herramientas */
  function probarConexion(evento) {
    evento.preventDefault();
    if (!puedeAdministrar()) return;

    var salida = $('#salida-conexion');
    salida.textContent = 'Probando…';

    alResponder(postJSON('/admin/probar-conexion', { host: $('#conexion-host').value }), function (resp) {
      if (!resp.ok) {
        salida.textContent = 'Error: ' + (resp.data.error || 'desconocido');
        return;
      }
      salida.textContent =
        '$ ' + resp.data.comando + '\n\n' +
        (resp.data.salida || '') +
        (resp.data.error ? '\n[stderr]\n' + resp.data.error : '');
    });
  }

  function verDiagnostico() {
    if (!puedeAdministrar()) return;
    var salida = $('#salida-diagnostico');
    salida.textContent = 'Cargando…';
    alResponder(api('/_diagnostico'), function (resp) {
      salida.textContent = JSON.stringify(resp.data, null, 2);
    });
  }

  /* ------------------------------------------------------------------ tabs */
  function seleccionarVista(vista) {
    vistaActual = vista;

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
    $('#tabla-pedidos').addEventListener('change', cambiarEstado);
    $('#tabla-productos').addEventListener('click', borrarProducto);
    $('#form-producto').addEventListener('submit', guardarProducto);
    $('#btn-limpiar-producto').addEventListener('click', limpiarFormularioProducto);
    $('#form-upload').addEventListener('submit', subirArchivo);
    $('#form-password').addEventListener('submit', cambiarPassword);
    $('#btn-reporte-variedad').addEventListener('click', consultarVentas);
    $('#tabla-usuarios').addEventListener('change', cambiarRol);
    $('#form-conexion').addEventListener('submit', probarConexion);
    $('#btn-diagnostico').addEventListener('click', verDiagnostico);

    $('#reintentar-sesion').addEventListener('click', globalThis.sesion.verificar);
    globalThis.sesion.suscribir(mostrarSesion);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
