/* =============================================================================
   Cafetería Origen — lógica del sitio público
   ============================================================================= */
(function () {
  'use strict';

  var API = '/api';
  var CARRITO_KEY = 'origen.carrito';
  const maxUnidades = 20;
  const maxLineas = 20;
  let ilegible = false;
  let sinLectura = false;
  let avisoGuardado = '';
  let enviandoPedido = false;

  var estado = {
    tipo: '',
    variedad: '',
    q: '',
    carrito: cargarCarrito(),
  };

  /* ---------------------------------------------------------------- utils */
  function $(sel) { return document.querySelector(sel); }

  function money(valor) {
    var n = Number(valor || 0);
    return n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
  }

  function crearElemento(etiqueta, clase, texto) {
    var elemento = document.createElement(etiqueta);

    if (clase) elemento.className = clase;
    if (texto != null) elemento.textContent = String(texto);

    return elemento;
  }

  function raw(valor) {
    // FALLA: esta función NO escapa nada, devuelve el valor tal cual.
    // La forma correcta de renderizar texto del servidor es escaparHtml()
    // (o textContent en vez de innerHTML).
    return escaparHtml(valor);
  }

  function api(url, opciones) {
    return fetch(API + url, opciones).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function lineaParaGuardar(item) {
    // Mantener la línea para que se pueda quitar, sin copiar estructuras anidadas.
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const { id, nombre, precio, cantidad } = item;
    return {
      id: idProducto(id) !== null ? id : null,
      nombre: typeof nombre === 'string' ? nombre : null,
      precio: Number.isFinite(precio) ? precio : null,
      cantidad: Number.isFinite(cantidad) ? cantidad : null,
    };
  }

  function guardarCarrito() {
    if (ilegible) return;
    try {
      // No sobrescribir datos que no pudimos leer al iniciar.
      if (sinLectura && localStorage.getItem(CARRITO_KEY) !== null) return;
      const contenido = JSON.stringify(estado.carrito.map(lineaParaGuardar));
      localStorage.setItem(CARRITO_KEY, contenido);
      sinLectura = false;
      avisoGuardado = '';
    } catch {
      avisoGuardado = 'No se pudo guardar el carrito. Los cambios siguen en memoria.';
    }
  }

  function cargarCarrito() {
    let contenido;
    try {
      contenido = localStorage.getItem(CARRITO_KEY);
    } catch {
      sinLectura = true;
      avisoGuardado = 'No se pudo leer el carrito guardado. Usaremos la memoria de esta página.';
      return [];
    }
    if (contenido === null) return [];
    try {
      const lineas = JSON.parse(contenido);
      if (Array.isArray(lineas)) return lineas;
    } catch {
      // El JSON ilegible y una raíz incorrecta requieren el mismo descarte explícito.
    }
    ilegible = true;
    avisoGuardado = 'No se pudo recuperar el carrito. Descartá los datos ilegibles para comenzar otro.';
    return [];
  }

  function escaparHtml(texto) {
  return String(texto == null ? '' : texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

  /* ------------------------------------------------------------- catálogo */
  const obtenerCatalogo = `query ObtenerCatalogo($filtro: FiltroProductos) {
    productos(filtro: $filtro) {
      id nombre tipo tamanio variedad { nombre } descripcion precio
    }
  }`;
  const tiposCatalogo = { espresso: 'EXPRESO', filtrado: 'FILTRADO', pasteleria: 'PASTELERIA' };
  let versionCatalogo = 0;
  let temporizadorCatalogo;

  function actualizarCatalogo(diferir = false) {
    // Invalidar la consulta anterior también durante la espera de escritura.
    versionCatalogo++;
    clearTimeout(temporizadorCatalogo);
    if (diferir) temporizadorCatalogo = setTimeout(cargarProductos, 250);
    else cargarProductos();
  }

  async function cargarProductos() {
    const version = versionCatalogo;
    const filtro = {};
    if (estado.tipo) filtro.tipo = tiposCatalogo[estado.tipo];
    if (estado.variedad) filtro.origen = estado.variedad;
    if (estado.q) filtro.texto = estado.q;
    const variables = Object.keys(filtro).length ? { filtro } : {};
    let datos;
    try {
      datos = await globalThis.consultar(obtenerCatalogo, variables);
    } catch (error) {
      if (version !== versionCatalogo) return;
      renderErrorProductos(error.message);
      return;
    }
    if (version !== versionCatalogo) return;
    if (!Array.isArray(datos?.productos)) {
      renderErrorProductos('Respuesta inválida del servidor.');
      return;
    }
    // Adaptar el resultado al formato que consume la grilla actual.
    renderProductos(datos.productos.map(p => ({
      ...p,
      tipo: Object.keys(tiposCatalogo).find(tipo => tiposCatalogo[tipo] === p.tipo),
      tamano: p.tamanio,
      variedad: p.variedad?.nombre,
    })));
    renderResultado({ q: filtro.texto }, datos.productos.length);
  }

  function renderProductos(productos) {
    const aviso = $('#aviso-catalogo');
    aviso.hidden = true;
    aviso.textContent = '';
    var grid = $('#productos-grid');
    grid.replaceChildren();

    if (!productos || productos.length === 0) {
      var vacio = document.createElement('p');
      vacio.className = 'empty';
      vacio.textContent = 'No encontramos productos con esos filtros.';
      grid.appendChild(vacio);
      return;
    }

    productos.forEach(function (p) {
      window.__productos[p.id] = p;

      var tarjeta = document.createElement('article');
      tarjeta.className = 'product-card';

      var superior = document.createElement('div');
      superior.className = 'product-top';

      var nombre = document.createElement('h3');
      nombre.className = 'product-name';
      nombre.textContent = p.nombre;

      var precio = document.createElement('span');
      precio.className = 'product-price';
      precio.textContent = money(p.precio);

      superior.appendChild(nombre);
      superior.appendChild(precio);
      tarjeta.appendChild(superior);

      var etiquetas = document.createElement('div');
      etiquetas.className = 'product-tags';

      function agregarEtiqueta(valor, clase) {
        var etiqueta = document.createElement('span');
        etiqueta.className = clase;
        etiqueta.textContent = valor;
        etiquetas.appendChild(etiqueta);
      }

      agregarEtiqueta(p.tipo, 'tag');

      if (p.variedad) {
        agregarEtiqueta(p.variedad, 'tag tag-origen');
      }

      if (p.tamano) {
        agregarEtiqueta(p.tamano, 'tag');
      }

      tarjeta.appendChild(etiquetas);

      if (p.descripcion) {
        var descripcion = document.createElement('p');
        descripcion.className = 'product-desc';
        descripcion.textContent = p.descripcion;
        tarjeta.appendChild(descripcion);
      }

      var boton = document.createElement('button');
      boton.className = 'btn btn-ghost btn-agregar';
      boton.textContent = 'Agregar';
      boton.disabled = enviandoPedido;
      boton.setAttribute('data-id', String(p.id));

      tarjeta.appendChild(boton);
      grid.appendChild(tarjeta);
    });
  }

  function renderResultado(filtros, total) {
    var el = $('#resultado-busqueda');
    el.replaceChildren();

    if (filtros && filtros.q) {
      el.appendChild(document.createTextNode('Resultados para '));

      var busqueda = document.createElement('strong');
      busqueda.textContent = filtros.q;
      el.appendChild(busqueda);

      el.appendChild(
        document.createTextNode(' — ' + total + ' producto(s)')
      );
    } else {
      el.textContent = total + ' producto(s) en el menú';
    }
  }

  function renderErrorProductos(mensaje) {
    const aviso = $('#aviso-catalogo');
    aviso.textContent = mensaje || 'No se pudo cargar el menú.';
    aviso.hidden = false;
  }

  /* --------------------------------------------------------------- carrito */
  function idProducto(id) {
    const numero = typeof id === 'string' && /^[1-9][0-9]*$/.test(id)
      ? Number(id)
      : id;

    return Number.isSafeInteger(numero) &&
      numero > 0 &&
      numero <= 2147483647
      ? numero
      : null;
  }

  function revisarCarrito() {
    const frecuencias = new Map();
    const lineas = estado.carrito.map(item => {
      const productoId = idProducto(item?.id);
      if (productoId !== null) frecuencias.set(productoId, (frecuencias.get(productoId) || 0) + 1);
      const nombre = typeof item?.nombre === 'string' && item.nombre.trim() ? item.nombre : null;
      const precio = Number.isFinite(item?.precio) && item.precio >= 0 ? item.precio : null;
      return { productoId, nombre, precio, cantidad: item?.cantidad, error: '' };
    });
    for (const linea of lineas) {
      const { productoId, nombre, precio, cantidad } = linea;
      const errores = [];
      if (frecuencias.get(productoId) > 1) errores.push('Producto duplicado. Quitá las líneas repetidas.');
      if (!productoId || !nombre || precio === null) errores.push('Producto inválido. Quitalo y volvé a elegirlo.');
      if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > maxUnidades) {
        errores.push('Cantidad inválida. Debe ser un entero entre 1 y ' + maxUnidades + '.');
      }
      linea.error = errores.join(' ');
    }
    return lineas;
  }

  function avisarCarrito(mensaje) {
    const aviso = $('#aviso-carrito');
    aviso.textContent = mensaje;
    aviso.hidden = !mensaje;
  }

  function agregarAlCarrito(productoId) {
    if (ilegible || enviandoPedido) return;
    const id = idProducto(productoId);
    const producto = window.__productos[productoId];
    if (!id || !producto) return avisarCarrito('Producto inválido.');
    const lineas = revisarCarrito();
    const indice = lineas.findIndex(linea => linea.productoId === id);
    if (indice !== -1) {
      if (lineas[indice].error) return avisarCarrito('Revisá el producto en el carrito antes de agregar más.');
      return cambiarCantidad(indice, 1);
    }
    if (lineas.length >= maxLineas) return avisarCarrito('El carrito admite hasta ' + maxLineas + ' productos.');
    estado.carrito.push({ id: productoId, nombre: producto.nombre, precio: producto.precio, cantidad: 1 });
    guardarCarrito();
    renderCarrito();
  }

  function cambiarCantidad(indice, delta) {
    var item = estado.carrito[indice];
    if (enviandoPedido) return;
    if (!Number.isInteger(item?.cantidad)) return;
    if (delta > 0 && item.cantidad >= maxUnidades) {
      return avisarCarrito('El máximo por producto es de ' + maxUnidades + ' unidades.');
    }
    if (delta < 0 && item.cantidad <= 0) return;
    item.cantidad += delta;
    if (item.cantidad === 0 && delta < 0) return quitarDelCarrito(indice);
    guardarCarrito();
    renderCarrito();
  }

  function quitarDelCarrito(indice) {
    if (enviandoPedido) return;
    estado.carrito.splice(indice, 1);
    guardarCarrito();
    renderCarrito();
  }

  function actualizarValidacionCarrito(lineas) {
    const feedback = $('#pedido-validacion');
    let mensaje = '';
    if (ilegible || lineas.length > maxLineas || lineas.some(linea => linea.error)) {
      mensaje = 'Carrito inválido. Revisá los productos antes de enviar.';
    } else if (!lineas.length) {
      mensaje = 'El carrito está vacío.';
    }
    feedback.textContent = mensaje;
    feedback.hidden = !mensaje;
    return !mensaje;
  }

  function renderCarrito() {
    var cont = $('#carrito');
    var lista = $('#resumen-carrito');
    var total = 0;
    const lineas = revisarCarrito();
    if (!$('#pedido-validacion').hidden) actualizarValidacionCarrito(lineas);
    const guardado = $('#aviso-guardado');
    guardado.textContent = avisoGuardado;
    guardado.hidden = !avisoGuardado;
    $('#descartar-carrito').hidden = !ilegible;
    avisarCarrito(lineas.length > maxLineas ? 'Hay más de ' + maxLineas + ' líneas. Quitá las sobrantes.' : '');

    cont.replaceChildren();
    lista.replaceChildren();

    if (estado.carrito.length === 0) {
      cont.appendChild(crearElemento('p', 'empty', 'El carrito está vacío.'));
      $('#resumen-total').textContent = money(0);
      return;
    }

    // FALLA 7: crear elementos seguros sin usar innerHTML.
    lineas.forEach(function (item, i) {
      const nombre = item.nombre || 'Producto sin nombre';
      const editable = Number.isInteger(item.cantidad);
      const subtotal = item.precio !== null && editable && item.cantidad > 0
        ? item.precio * item.cantidad : null;
      total = total !== null && Number.isFinite(subtotal) && Number.isFinite(total + subtotal)
        ? total + subtotal : null;

      var fila = crearElemento('div', 'cart-item');
      var info = crearElemento('div');

      info.appendChild(crearElemento('div', 'cart-item-name', nombre));
      if (item.precio !== null) info.appendChild(crearElemento('div', 'cart-item-meta', money(item.precio) + ' c/u'));
      if (item.error) info.appendChild(crearElemento('div', 'form-feedback is-error', item.error));
      fila.appendChild(info);

      var controles = crearElemento('div', 'qty-control');

      function boton(texto, accion) {
        var b = crearElemento('button', '', texto);
        b.type = 'button';
        b.dataset.acc = accion;
        b.dataset.i = String(i);

        b.disabled = enviandoPedido ||
          (accion !== 'quitar' &&
            (!editable || (accion === 'menos' && item.cantidad <= 0)));

        return b;
      }

      controles.appendChild(boton('−', 'menos'));
      controles.appendChild(crearElemento('span', '', editable ? item.cantidad : '—'));
      controles.appendChild(boton('+', 'mas'));
      fila.appendChild(controles);

      var acciones = crearElemento('div');
      if (Number.isFinite(subtotal)) acciones.appendChild(crearElemento('div', 'cart-item-price', money(subtotal)));

      var quitar = boton('Quitar', 'quitar');
      quitar.className = 'link-danger';
      acciones.appendChild(quitar);

      fila.appendChild(acciones);
      cont.appendChild(fila);

      var li = crearElemento('li');
      li.appendChild(crearElemento('span', '', nombre + (editable ? ' × ' + item.cantidad : '')));
      if (Number.isFinite(subtotal)) li.appendChild(crearElemento('span', '', money(subtotal)));
      lista.appendChild(li);
    });

    $('#resumen-total').textContent = total === null ? '—' : money(total);
  }

  /* ---------------------------------------------------------------- pedidos */
  const crearPedido = `mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) {
      id
      estado
      total
      mesa { numero }
    }
  }`;

  function datosPedido() {
    const mesa = $('#pedido-mesa').value;
    const cliente = $('#pedido-cliente').value.trim();
    const datos = {};
    if (mesa !== '') {
      const numero = Number(mesa);
      if (!/^[0-9]+$/.test(mesa) || numero < 1 || numero > 20) {
        return { error: 'Ingresá una mesa del 1 al 20, sin espacios ni decimales.' };
      }
      datos.mesaId = numero;
    }
    if (cliente.length > 100) return { error: 'El nombre admite hasta 100 caracteres.' };
    if (cliente) datos.cliente = cliente;
    return datos;
  }

  function avisarDatosPedido(mensaje) {
    const aviso = $('#pedido-datos');
    aviso.textContent = mensaje;
    aviso.hidden = !mensaje;
  }

  const pedidoIncierto = 'No pudimos confirmar el pedido. Si volvés a enviarlo, podrías duplicarlo.';

  function informarFalloPedido(mensaje) {
    const feedback = $('#pedido-respuesta');
    feedback.className = 'form-feedback is-error';
    feedback.textContent = mensaje;
  }

  function confirmacionGraphQLValida(pedido, mesaId) {
    if (!pedido || typeof pedido !== 'object' || Array.isArray(pedido)) {
      return false;
    }

    if (
      typeof pedido.id !== 'string' ||
      !idSeguimientoValido(pedido.id)
    ) {
      return false;
    }

    if (pedido.estado !== 'PENDIENTE') {
      return false;
    }

    if (
      !Number.isInteger(pedido.total) ||
      pedido.total < 0 ||
      pedido.total > 2147483647
    ) {
      return false;
    }

    if (mesaId === undefined) {
      return pedido.mesa === null;
    }

    return pedido.mesa !== null &&
      typeof pedido.mesa === 'object' &&
      !Array.isArray(pedido.mesa) &&
      pedido.mesa.numero === mesaId;
  }

  function confirmarPedido(pedido) {
    const feedback = $('#pedido-respuesta');

    const destino = pedido.mesa === null
      ? 'Retiro por barra'
      : 'Mesa ' + pedido.mesa.numero;

    feedback.className = 'form-feedback is-ok';

    feedback.textContent =
      '¡Pedido #' + pedido.id + ' recibido! Pendiente. ' +
      destino + '. Total ' + money(pedido.total) + '.';

    completarSeguimiento(pedido.id);

    estado.carrito = [];

    guardarCarrito();

    if (avisoGuardado) {
      avisoGuardado =
        'No se pudo limpiar el carrito guardado. ' +
        'Los productos anteriores podrían reaparecer al recargar.';
    }

    renderCarrito();

    $('#form-pedido').reset();
  }

  function bloquearEnvioPedido(bloqueado) {
    enviandoPedido = bloqueado;

    for (const control of $('#form-pedido').elements) {
      control.disabled = bloqueado;
    }

    document.querySelectorAll('.btn-agregar').forEach(function (boton) {
      boton.disabled = bloqueado;
    });

    $('#descartar-carrito').disabled = bloqueado;

    renderCarrito();
  }

  function informarErrorGraphQLPedido(error) {
    const codigosPublicos = [
      'BAD_USER_INPUT',
      'UNAUTHENTICATED',
      'FORBIDDEN',
      'NOT_FOUND',
      'TOO_MANY_REQUESTS',
    ];

    const codigo = error?.extensions?.code;
    const mensaje = error?.message;

    if (
      codigosPublicos.includes(codigo) &&
      typeof mensaje === 'string' &&
      mensaje.trim()
    ) {
      informarFalloPedido(
        'No pudimos enviar el pedido: ' + mensaje
      );

      return;
    }

    informarFalloPedido(pedidoIncierto);
  }

  async function enviarPedido(evento) {
    evento.preventDefault();

    if (enviandoPedido) return;

    const feedback = $('#pedido-respuesta');

    const lineas = revisarCarrito();
    const carritoValido = actualizarValidacionCarrito(lineas);

    const datos = datosPedido();

    avisarDatosPedido(datos.error || '');

    if (!carritoValido || datos.error) return;

    const items = lineas.map(({ productoId, cantidad }) => ({
      productoId: String(productoId),
      cantidad,
    }));

    const input = { items };

    if (datos.mesaId !== undefined) {
      input.mesaId = datos.mesaId;
    }

    if (datos.cliente !== undefined) {
      input.cliente = datos.cliente;
    }

    feedback.className = 'form-feedback';
    feedback.textContent = 'Enviando…';

    bloquearEnvioPedido(true);

    try {
      let respuesta;

      try {
        respuesta = await globalThis.consultar(
          crearPedido,
          { input }
        );
      } catch (error) {
        informarErrorGraphQLPedido(error);
        return;
      }

      const pedido = respuesta?.crearPedido;

      if (!confirmacionGraphQLValida(pedido, datos.mesaId)) {
        informarFalloPedido(pedidoIncierto);
        return;
      }

      confirmarPedido(pedido);
    } finally {
      bloquearEnvioPedido(false);
    }
  }

  /* ---------------------------------------------------- seguimiento público */
  const consultarPedido = `query ConsultarPedido($id: ID!) {
    pedido(id: $id) {
      id estado mesa { numero }
      items { producto { nombre } cantidad subtotal }
      total
    }
  }`;
  const estadosPedido = {
    PENDIENTE: 'Pendiente',
    EN_PREPARACION: 'En preparación',
    LISTO: 'Listo',
    ENTREGADO: 'Entregado',
    CANCELADO: 'Cancelado',
  };
  let versionSeguimiento = 0;

  function idSeguimientoValido(id) {
    return /^[1-9][0-9]*$/.test(id) && Number(id) <= 2147483647;
  }

  function avisarSeguimiento(mensaje) {
    const aviso = $('#seguimiento-aviso');
    aviso.textContent = mensaje;
    aviso.hidden = !mensaje;
  }

  // Cada intención invalida la anterior, incluso si se repite el mismo número.
  function invalidarSeguimiento() {
    versionSeguimiento++;
    $('#seguimiento-carga').hidden = true;
    avisarSeguimiento('');
  }

  function completarSeguimiento(id) {
    if (typeof id !== 'number' && typeof id !== 'string') return;
    const numero = String(id);
    if (!idSeguimientoValido(numero)) return;
    $('#seguimiento-id').value = numero;
    invalidarSeguimiento();
  }

  function detalleValido(pedido, id) {
    const importe = valor => Number.isInteger(valor) && valor >= 0;
    return pedido?.id === id &&
      typeof pedido.estado === 'string' && Object.hasOwn(estadosPedido, pedido.estado) &&
      (pedido.mesa === null || (Number.isInteger(pedido.mesa?.numero) &&
        pedido.mesa.numero >= 1 && pedido.mesa.numero <= 20)) &&
      importe(pedido.total) && Array.isArray(pedido.items) &&
      pedido.items.every(item => typeof item?.producto?.nombre === 'string' &&
        Number.isInteger(item.cantidad) && item.cantidad > 0 && importe(item.subtotal));
  }

  function mostrarDetalle(pedido) {
    const contenedor = $('#seguimiento-detalle');
    const titulo = crearElemento('h3', '', 'Pedido #' + pedido.id);
    const destino = pedido.mesa === null ? 'Retiro por barra' : 'Mesa ' + pedido.mesa.numero;
    const estadoPedido = crearElemento('p', '', estadosPedido[pedido.estado] + ' · ' + destino);
    const lista = crearElemento('ul', 'summary-list');
    for (const item of pedido.items) {
      const fila = crearElemento('li');
      fila.append(
        crearElemento('span', '', item.producto.nombre + ' × ' + item.cantidad),
        crearElemento('span', '', money(item.subtotal))
      );
      lista.append(fila);
    }
    const total = crearElemento('div', 'summary-total');
    total.append(crearElemento('span', '', 'Total'), crearElemento('strong', '', money(pedido.total)));
    contenedor.replaceChildren(titulo, estadoPedido, lista, total);
    contenedor.hidden = false;
  }

  async function seguirPedido(evento) {
    evento.preventDefault();
    invalidarSeguimiento();
    const id = $('#seguimiento-id').value;
    if (!idSeguimientoValido(id)) {
      avisarSeguimiento('Ingresá un número de pedido de 1 a 2147483647, sin espacios ni ceros iniciales.');
      return;
    }
    const version = versionSeguimiento;
    const carga = $('#seguimiento-carga');
    carga.hidden = false;
    let datos;
    try {
      datos = await globalThis.consultar(consultarPedido, { id });
    } catch (error) {
      if (version === versionSeguimiento) avisarSeguimiento(error.message);
      return;
    } finally {
      if (version === versionSeguimiento) carga.hidden = true;
    }
    if (version !== versionSeguimiento) return;
    if (datos?.pedido === null) {
      const detalle = $('#seguimiento-detalle');
      detalle.replaceChildren();
      detalle.hidden = true;
      avisarSeguimiento('No encontramos ese pedido.');
    } else if (!detalleValido(datos?.pedido, id)) {
      avisarSeguimiento('No se pudo validar el detalle del pedido.');
    } else {
      mostrarDetalle(datos.pedido);
    }
  }

  /* --------------------------------------------------------------- reseñas */
  const consultaResenas = `
    query ConsultarResenas($limit: Int!) {
      resenas(limit: $limit) {
        autor
        texto
        puntaje
      }
    }
  `;

  let resenasCargadas = false;
  let ultimaConsultaResenas = 0;

  async function cargarReseñas() {
    const idConsulta = ++ultimaConsultaResenas;
    const cont = $('#lista-resenas');
    const aviso = $('#resenas-estado');

    aviso.hidden = false;
    aviso.textContent = 'Cargando reseñas…';

    try {
      const datos = await globalThis.consultar(
        consultaResenas,
        { limit: 50 }
      );

      if (idConsulta !== ultimaConsultaResenas) return;

      const resenas = datos?.resenas;

      const validas =
        Array.isArray(resenas) &&
        resenas.length <= 50 &&
        resenas.every(c =>
          c !== null &&
          typeof c === 'object' &&
          typeof c.autor === 'string' &&
          typeof c.texto === 'string' &&
          Number.isInteger(c.puntaje) &&
          c.puntaje >= 1 &&
          c.puntaje <= 5
        );

      if (!validas) {
        throw new Error('Listado de reseñas inválido.');
      }

      const fragmento = document.createDocumentFragment();

      if (resenas.length === 0) {
        fragmento.appendChild(
          crearElemento(
            'p',
            'empty',
            'Todavía no hay reseñas. ¡Sé el primero!'
          )
        );
      }

      resenas.forEach(function (c) {
        const articulo = document.createElement('article');
        articulo.className = 'review';

        const encabezado = document.createElement('div');
        encabezado.className = 'review-head';

        const autor = document.createElement('span');
        autor.className = 'review-author';
        autor.textContent = c.autor;

        const estrellas = document.createElement('span');
        estrellas.className = 'review-stars';
        estrellas.textContent = '★'.repeat(c.puntaje);

        const texto = document.createElement('p');
        texto.className = 'review-text';
        texto.textContent = c.texto;

        encabezado.appendChild(autor);
        encabezado.appendChild(estrellas);

        articulo.appendChild(encabezado);
        articulo.appendChild(texto);

        fragmento.appendChild(articulo);
      });

      cont.replaceChildren(fragmento);
      resenasCargadas = true;

      aviso.textContent = '';
      aviso.hidden = true;

    } catch {
      if (idConsulta !== ultimaConsultaResenas) return;

      if (!resenasCargadas) {
        cont.replaceChildren();
      }

      aviso.hidden = false;
      aviso.textContent = 'No se pudieron cargar las reseñas.';
    }
  }

  const mutacionResena = `
    mutation PublicarResena($texto: String!, $puntaje: Int!) {
      crearResena(texto: $texto, puntaje: $puntaje) {
        id
      }
    }
  `;

  let avisoResena = null;
  let publicacionResena = null;

  const avisoIncierto =
    'No pudimos confirmar la publicación. Si volvés a enviarla, podrías duplicar la reseña.';

  function tienePermisoResena(aviso = avisoResena) {
    return aviso?.estado === 'autenticada' &&
      !aviso.operacion &&
      ['CLIENTE', 'MOZO', 'BARISTA', 'ADMIN'].includes(
        aviso.identidad?.rol
      ) &&
      typeof globalThis.consultar === 'function' &&
      typeof globalThis.sesion?.informarError === 'function';
  }

  function publicacionVigente(envio) {
    return publicacionResena === envio &&
      tienePermisoResena() &&
      avisoResena.generacion === envio.generacion &&
      avisoResena.identidad.id === envio.id;
  }

  function actualizarControlesResena() {
    const boton = $('#form-resena button[type="submit"]');

    boton.disabled =
      !tienePermisoResena() || publicacionResena !== null;

    const bloqueado = publicacionResena !== null &&
      publicacionVigente(publicacionResena);

    $('#resena-texto').readOnly = bloqueado;
    $('#resena-calificacion').disabled = bloqueado;
  }

  async function publicarResena(evento) {
    evento.preventDefault();

    if (!tienePermisoResena() || publicacionResena !== null) {
      return;
    }

    const texto = $('#resena-texto').value;
    const puntajeOriginal = $('#resena-calificacion').value;
    const feedback = $('#resena-feedback');

    if (
      typeof texto !== 'string' ||
      texto.trim().length === 0 ||
      [...texto].length > 500 ||
      texto.includes('\u0000')
    ) {
      feedback.textContent =
        'La reseña debe contener entre 1 y 500 caracteres válidos.';
      return;
    }

    if (
      !['1', '2', '3', '4', '5'].includes(puntajeOriginal)
    ) {
      feedback.textContent =
        'Seleccioná una puntuación válida del 1 al 5.';
      return;
    }

    const envio = {
      id: avisoResena.identidad.id,
      generacion: avisoResena.generacion,
      resuelto: false,
    };

    publicacionResena = envio;

    actualizarControlesResena();
    feedback.textContent = 'Publicando…';

    try {
      const datos = await globalThis.consultar(
        mutacionResena,
        {
          texto,
          puntaje: Number(puntajeOriginal),
        }
      );

      if (!publicacionVigente(envio)) return;

      const id = datos?.crearResena?.id;

      if (typeof id !== 'string' || !id.trim()) {
        throw new Error('Confirmación inválida');
      }

      envio.resuelto = true;

      $('#form-resena').reset();

      if (borrador) {
        borrador.texto = '';
        borrador.calificacion = '5';
        borrador.aviso = '';
      }

      feedback.textContent = '¡Gracias por tu reseña!';

      cargarReseñas();
    } catch (error) {
      if (!publicacionVigente(envio)) return;

      envio.resuelto = true;

      const codigo = error?.extensions?.code;

      if (['UNAUTHENTICATED', 'FORBIDDEN'].includes(codigo)) {
        feedback.textContent = error.message;

        globalThis.sesion.informarError(
          envio.generacion,
          error
        );
      } else if (
        ['BAD_USER_INPUT', 'TOO_MANY_REQUESTS'].includes(codigo)
      ) {
        feedback.textContent = error.message;
      } else {
        if (borrador) borrador.aviso = avisoIncierto;
        feedback.textContent = avisoIncierto;
      }
    } finally {
      if (publicacionResena === envio) {
        publicacionResena = null;
        actualizarControlesResena();
      }
    }
  }

  /* ------------------------------------------------------------- listeners */
  function abrirLogin() {
    const vista = $('#vista-login');
    vista.hidden = false;
    vista.scrollIntoView?.({ block: 'start' });
    $('#login-usuario').focus();
  }

  function iniciarSesion(evento) {
    evento.preventDefault();
    if (typeof globalThis.sesion?.iniciar !== 'function') {
      return;
    }
    globalThis.sesion.iniciar($('#login-usuario').value, $('#login-password').value);
  }

  // Sin propietario, el borrador anónimo vive en el formulario hasta el primer login.
  let borrador = null;

  function protegerBorrador(aviso) {
    if (borrador && aviso.generacion < borrador.generacion) return;
    const texto = $('#resena-texto');
    const calificacion = $('#resena-calificacion');
    const id = aviso.estado === 'autenticada' ? aviso.identidad.id : null;
    const salida = aviso.motivo === 'cierre' || aviso.motivo === 'ausencia-tras-cierre';
    if (salida || (id !== null && borrador && borrador.id !== id)) {
      borrador = null;
      $('#form-resena').reset();
    }
    if (!borrador) {
      if (id === null) return;
      borrador = { id, protegido: false };
    }

    // Un formulario protegido contiene valores iniciales, no las últimas ediciones.
    if (!borrador.protegido) {
    borrador.texto = texto.value;
    borrador.calificacion = calificacion.value;
  } else if (id !== null && borrador.ediciones) {
    if (Object.hasOwn(borrador.ediciones, 'texto')) {
      borrador.texto = borrador.ediciones.texto;
    }

    if (Object.hasOwn(borrador.ediciones, 'calificacion')) {
      borrador.calificacion = borrador.ediciones.calificacion;
    }

    delete borrador.ediciones;
  }
    borrador.generacion = aviso.generacion;
    borrador.protegido = id === null;
    if (borrador.protegido) {
      $('#form-resena').reset();
    } else {
      texto.value = borrador.texto;
      calificacion.value = borrador.calificacion;
    }
  }

  function mostrarSesion(aviso) {
    avisoResena = aviso;

    if (
      publicacionResena &&
      !publicacionResena.resuelto &&
      !publicacionVigente(publicacionResena)
    ) {
      if (borrador?.id === publicacionResena.id) {
        borrador.aviso = avisoIncierto;
      }

      publicacionResena.resuelto = true;
    }

    protegerBorrador(aviso);
    const mutando = aviso.operacion === 'iniciar' || aviso.operacion === 'cerrar';
    $('#btn-logout').hidden = aviso.estado !== 'autenticada';
    $('#btn-logout').disabled = aviso.estado !== 'autenticada' || mutando;
    const identidad = aviso.identidad;
    const anonima = aviso.estado === 'anonima';
    $('#estado-sesion').textContent = mutando || aviso.motivo === 'FORBIDDEN' ? aviso.mensaje : identidad
      ? (identidad.nombre?.trim() || identidad.usuario)
      : anonima ? '' : aviso.mensaje;
    $('#resena-feedback').textContent =
      publicacionResena && publicacionVigente(publicacionResena)
        ? 'Publicando…'
        : tienePermisoResena()
          ? (borrador?.aviso || 'Tu cuenta permite publicar reseñas.')
          : 'Podés escribir un borrador. Iniciá sesión para publicar.';

    actualizarControlesResena();
    $('#reintentar-sesion').hidden = aviso.estado !== 'no-verificada';
    document.querySelectorAll('.acceso-sesion').forEach(function (boton) {
      boton.hidden = !anonima;
      boton.disabled = mutando;
    });
    if (!anonima) $('#vista-login').hidden = true;
    for (const control of $('#form-login').elements) {
      control.disabled = !anonima || aviso.operacion === 'iniciar';
    }
    if (aviso.operacion === 'iniciar') $('#login-password').value = '';
    if (identidad) $('#form-login').reset();
    $('#login-feedback').textContent = anonima && !mutando ? aviso.mensaje : '';
  }

  function init() {
    window.__productos = {};
    document.querySelectorAll('.acceso-sesion').forEach(function (boton) {
      boton.addEventListener('click', abrirLogin);
    });
    $('#form-login').addEventListener('submit', iniciarSesion);
    if (typeof globalThis.sesion?.cerrar === 'function') {
      $('#btn-logout').addEventListener(
        'click',
        globalThis.sesion.cerrar
      );
    }
    if (typeof globalThis.sesion?.verificar === 'function') {
      $('#reintentar-sesion').addEventListener(
        'click',
        globalThis.sesion.verificar
      );
    }
    // Registrar solo campos editados distingue un borrado voluntario del reset del formulario.
    $('#resena-texto').addEventListener('input', function (evento) {
    if (!borrador) return;

    if (borrador.protegido) {
      borrador.ediciones ??= {};
      borrador.ediciones.texto = evento.target.value;
    } else {
      borrador.texto = evento.target.value;
    }
  });

  $('#resena-calificacion').addEventListener('change', function (evento) {
    if (!borrador) return;

    if (borrador.protegido) {
      borrador.ediciones ??= {};
      borrador.ediciones.calificacion = evento.target.value;
    } else {
      borrador.calificacion = evento.target.value;
    }
  });
    if (typeof globalThis.sesion?.suscribir === 'function') {
      globalThis.sesion.suscribir(mostrarSesion);
    } else {
      $('#resena-feedback').textContent =
        'No se pudo verificar la sesión. La publicación no está disponible.';

      document.querySelectorAll('.acceso-sesion').forEach(function (boton) {
        boton.disabled = true;
      });

      for (const control of $('#form-login').elements) {
        control.disabled = true;
      }

      actualizarControlesResena();
    }

    // Filtros
    document.querySelectorAll('.chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        document.querySelectorAll('.chip').forEach(function (c) { c.classList.remove('is-active'); });
        chip.classList.add('is-active');
        estado.tipo = chip.getAttribute('data-tipo');
        actualizarCatalogo();
      });
    });

    $('#filtro-variedad').addEventListener('change', function (e) {
      estado.variedad = e.target.value;
      actualizarCatalogo();
    });

    $('#filtro-busqueda').addEventListener('input', function (e) {
      estado.q = e.target.value;
      actualizarCatalogo(true);
    });

    // Carrito (delegación de eventos)
    $('#descartar-carrito').addEventListener('click', function () {
      if (!ilegible || enviandoPedido) return;

      ilegible = false;
      guardarCarrito();
      renderCarrito();
    });
    $('#productos-grid').addEventListener('click', function (e) {
      var btn = e.target.closest('.btn-agregar');
      if (!btn) return;
      agregarAlCarrito(btn.getAttribute('data-id'));
    });

    $('#carrito').addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var i = Number(btn.getAttribute('data-i'));
      var accion = btn.getAttribute('data-acc');
      if (accion === 'mas') cambiarCantidad(i, 1);
      else if (accion === 'menos') cambiarCantidad(i, -1);
      else if (accion === 'quitar') quitarDelCarrito(i);
    });

    $('#form-pedido').addEventListener('input', function () { avisarDatosPedido(''); });
    $('#form-pedido').addEventListener('submit', enviarPedido);
    $('#seguimiento-id').addEventListener('input', invalidarSeguimiento);
    $('#form-seguimiento').addEventListener('submit', seguirPedido);
    $('#form-resena').addEventListener('submit', publicarResena);
    $('#actualizar-resenas').addEventListener('click', cargarReseñas);

    // Carga inicial
    cargarProductos();
    cargarReseñas();
    renderCarrito();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
