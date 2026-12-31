import { expect, it } from 'vitest';
import { crearSupervisorCierre } from '../../scripts/testing/cierre-reserva';
import { ejecutarConReserva } from '../../scripts/testing/reserva-exclusiva';
import type {
  CatalogoCierre, ConfirmacionCierre, ControlRecorrido, EvidenciaArbol, EvidenciaRecuperacion,
  MarcaPersistente, PuertosDrenaje, PuertosRecuperacion, RegistroCierreReserva, RelojDrenaje,
} from '../../scripts/testing/cierre-reserva';
import type { RegistroReserva } from '../../scripts/testing/reserva-exclusiva';
import type { IdentidadProceso } from '../../scripts/testing/bootstrap-reserva';
import type { DestinoCanonico } from '../../src/testing/reserva-exclusiva';

const destino = { instancia: 'instancia-simulada', base: 'base-simulada' };
const marca = { destino, ejecucion: 'corrida-A', revision: 'creacion-A' } as const satisfies MarcaPersistente;
const nuevaMarca = { ...marca, ejecucion: 'corrida-ajena', revision: 'creacion-ajena' } as const;
const hijo = { pid: 101, inicio: 'inicio-hijo' };
const descendiente = { pid: 102, inicio: 'inicio-descendiente' };
const backend = { pid: 201, inicio: 'inicio-backend' };
const recorrido = { marca, hijo, descendientes: [descendiente], backends: [backend] } satisfies ControlRecorrido;
const arbolCerrado = { raiz: hijo, cobertura: 'completa', cerrados: [hijo, descendiente], pendientes: [] } as const satisfies EvidenciaArbol;
const catalogoVacio = { visibilidad: 'completa', activos: [], actividad: 'ninguna' } as const satisfies CatalogoCierre;
const liberada = { estado: 'liberada' };
const retenida = { estado: 'retenida' };
const plazo = 100;

function diferida<T>() {
  let resolver: (valor: T) => void = () => { throw new Error('Promesa sin inicializar'); };
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

function almacenSimulado(inicial: MarcaPersistente = marca) {
  // Cada puerto nuevo vuelve a leer el registro serializado. No comparte objetos vivos del supervisor.
  const marcas = new Map<string, string>();
  const clave = ({ instancia, base }: DestinoCanonico) => JSON.stringify([instancia, base]);
  const escribir = (valor: MarcaPersistente) => marcas.set(clave(valor.destino), JSON.stringify(valor));
  const leer = (identidad: DestinoCanonico): MarcaPersistente | undefined => {
    const bytes = marcas.get(clave(identidad));
    return bytes === undefined ? undefined : JSON.parse(bytes) as MarcaPersistente;
  };
  escribir(inicial);

  return {
    actual: () => leer(destino),
    reemplazar: escribir,
    abrir(traza: string[]): RegistroCierreReserva & RegistroReserva {
      return {
        async leer(identidad) { return leer(identidad); },
        async intentarCrear(identidad, ejecucion) {
          traza.push(`intentar admisión:${ejecucion}`);
          if (marcas.has(clave(identidad))) return false;
          escribir({ destino: identidad, ejecucion, revision: `creacion-${ejecucion}` });
          return true;
        },
        async retirarPropia() { throw new Error('Se necesita comparar la revisión de la marca'); },
        async retirarSiCoincide(esperada) {
          traza.push('comparar y retirar marca');
          const actual = leer(esperada.destino);
          return actual?.ejecucion === esperada.ejecucion && actual.revision === esperada.revision &&
            marcas.delete(clave(esperada.destino));
        },
      };
    },
  };
}

function relojSimulado() {
  let ahora = 0;
  const tareas = new Map<() => void, number>();
  const reloj: RelojDrenaje = {
    programar(demora, vencer) {
      tareas.set(vencer, ahora + demora);
      return () => { tareas.delete(vencer); };
    },
  };
  return {
    reloj,
    avanzar(ms: number) {
      ahora += ms;
      for (const [vencer, momento] of tareas) {
        if (momento <= ahora) { tareas.delete(vencer); vencer(); }
      }
    },
  };
}

type Controles = {
  hijo: Promise<IdentidadProceso | undefined>;
  arbol: Promise<EvidenciaArbol>;
  listeners: Promise<ConfirmacionCierre>;
  pools: Promise<ConfirmacionCierre>;
  conexiones: Promise<ConfirmacionCierre>;
  catalogo: Promise<CatalogoCierre>;
  bloqueo: Promise<ConfirmacionCierre>;
  sesion: Promise<ConfirmacionCierre>;
};

function escenario(controles: Partial<Controles> = {}, inicial: MarcaPersistente = marca) {
  const traza: string[] = [];
  const almacen = almacenSimulado(inicial);
  const tiempo = relojSimulado();
  const perdidaSupervisor = new AbortController();
  const perdidaBloqueo = new AbortController();
  const hitos = new Map<string, ReturnType<typeof diferida<void>>>();
  function senal(paso: string) {
    const anterior = hitos.get(paso);
    if (anterior) return anterior;
    const nuevo = diferida<void>();
    hitos.set(paso, nuevo);
    return nuevo;
  }
  function anotar(paso: string) {
    traza.push(paso);
    senal(paso).resolver();
  }

  const puertos: PuertosDrenaje = {
    supervisorPerdido: perdidaSupervisor.signal,
    reloj: tiempo.reloj,
    async bloquearTrabajo() { anotar('bloquear trabajo'); return 'confirmado'; },
    async cerrarHijo() { anotar('cerrar hijo'); return controles.hijo ?? hijo; },
    async cerrarArbol() { anotar('cerrar árbol'); return controles.arbol ?? arbolCerrado; },
    async cerrarListeners() { anotar('cerrar listeners'); return controles.listeners ?? 'confirmado'; },
    async cerrarPools() { anotar('cerrar pools'); return controles.pools ?? 'confirmado'; },
    async cerrarConexiones() { anotar('cerrar conexiones'); return controles.conexiones ?? 'confirmado'; },
    async inspeccionarCatalogo(consultada) {
      expect(consultada).toEqual(marca);
      anotar('comprobar catálogo');
      return controles.catalogo ?? catalogoVacio;
    },
    sesion: {
      bloqueoPerdido: perdidaBloqueo.signal,
      async liberarBloqueo() { anotar('liberar bloqueo propio'); return controles.bloqueo ?? 'confirmado'; },
      async cerrar() { anotar('cerrar sesión de control'); return controles.sesion ?? 'confirmado'; },
    },
  };

  async function alcanzar(paso: string, drenaje: Promise<unknown>) {
    expect(await Promise.race([senal(paso).promesa.then(() => paso), drenaje.then(() => 'drenaje terminado')])).toBe(paso);
  }

  return {
    traza, almacen, tiempo, puertos, alcanzar,
    perderSupervisor: () => perdidaSupervisor.abort(), perderBloqueo: () => perdidaBloqueo.abort(),
    supervisor: crearSupervisorCierre(almacen.abrir(traza)),
  };
}

function nuevaAdmision(almacen: ReturnType<typeof almacenSimulado>, traza: string[]) {
  const ruta = { host: '127.0.0.1', puerto: 15432 };
  const perfil = { tipo: 'local', destino, ruta, servicio: 'servicio-simulado', ambito: 'grupo-simulado' } as const;
  return ejecutarConReserva({ ejecucion: 'corrida-B', perfil, ruta }, {
    registro: almacen.abrir(traza),
    async inventarioLocal() {
      return { ...perfil, esquemaPreparado: true, accesoRestringidoVigente: true, accesoExternoObservable: false };
    },
    async inventarioDocker() { throw new Error('Inventario inesperado'); },
    async conectarControl() {
      traza.push('conectar nueva sesión');
      return {
        async validarDestino() { return true; }, async intentarBloqueo() { return true; },
        async liberarBloqueo() { throw new Error('Liberación inesperada'); },
        async cerrar() { throw new Error('Cierre inesperado'); },
      };
    },
    async ejecutarSuite() { traza.push('importar nueva suite'); },
  });
}

async function esperarRechazoNuevo(almacen: ReturnType<typeof almacenSimulado>) {
  const trazaNueva: string[] = [];
  expect(await nuevaAdmision(almacen, trazaNueva)).toEqual({ admitida: false, etapa: 'registro' });
  expect(trazaNueva).toEqual(['intentar admisión:corrida-B']);
}

function sinLiberacion(traza: readonly string[]) {
  expect(traza).not.toContain('liberar bloqueo propio');
  expect(traza).not.toContain('cerrar sesión de control');
  expect(traza).not.toContain('comparar y retirar marca');
}

it('CA-12: espera el cierre del árbol y de los recursos, libera y confirma la sesión antes de retirar la marca', async () => {
  const arbol = diferida<EvidenciaArbol>();
  const listeners = diferida<ConfirmacionCierre>();
  const pools = diferida<ConfirmacionCierre>();
  const conexiones = diferida<ConfirmacionCierre>();
  const catalogo = diferida<CatalogoCierre>();
  const bloqueo = diferida<ConfirmacionCierre>();
  const sesion = diferida<ConfirmacionCierre>();
  const caso = escenario({
    arbol: arbol.promesa, listeners: listeners.promesa, pools: pools.promesa, conexiones: conexiones.promesa,
    catalogo: catalogo.promesa, bloqueo: bloqueo.promesa, sesion: sesion.promesa,
  });
  const drenaje = caso.supervisor.drenar(recorrido, plazo, caso.puertos);
  try {
    await caso.alcanzar('bloquear trabajo', drenaje);
    expect(caso.almacen.actual()).toEqual(marca);
    await esperarRechazoNuevo(caso.almacen);
    sinLiberacion(caso.traza);

    arbol.resolver(arbolCerrado);
    listeners.resolver('confirmado');
    pools.resolver('confirmado');
    conexiones.resolver('confirmado');
    await caso.alcanzar('comprobar catálogo', drenaje);
    const pasosRecursos = ['cerrar hijo', 'cerrar árbol', 'cerrar listeners', 'cerrar pools', 'cerrar conexiones'];
    for (const paso of pasosRecursos) {
      expect(caso.traza.indexOf(paso)).toBeGreaterThan(caso.traza.indexOf('bloquear trabajo'));
      expect(caso.traza.indexOf(paso)).toBeLessThan(caso.traza.indexOf('comprobar catálogo'));
    }
    sinLiberacion(caso.traza);

    catalogo.resolver(catalogoVacio);
    await caso.alcanzar('liberar bloqueo propio', drenaje);
    expect(caso.traza).not.toContain('cerrar sesión de control');
    expect(caso.almacen.actual()).toEqual(marca);

    bloqueo.resolver('confirmado');
    await caso.alcanzar('cerrar sesión de control', drenaje);
    await esperarRechazoNuevo(caso.almacen);
    expect(caso.traza).not.toContain('comparar y retirar marca');

    sesion.resolver('confirmado');
    expect(await drenaje).toEqual(liberada);
    expect(caso.traza.slice(-3)).toEqual(['liberar bloqueo propio', 'cerrar sesión de control', 'comparar y retirar marca']);
    expect(caso.almacen.actual()).toBeUndefined();
    expect(await nuevaAdmision(caso.almacen, [])).toEqual({ admitida: true });
  } finally {
    arbol.resolver(arbolCerrado);
    catalogo.resolver(catalogoVacio);
    for (const pendiente of [listeners, pools, conexiones, bloqueo, sesion]) pendiente.resolver('incierto');
    caso.tiempo.avanzar(plazo);
    await Promise.allSettled([drenaje]);
  }
});

const recursosPendientes = [
  ['grupo de descendientes', 'arbol', 'cerrar árbol'], ['listener', 'listeners', 'cerrar listeners'],
  ['pool', 'pools', 'cerrar pools'], ['conexión', 'conexiones', 'cerrar conexiones'],
] as const;

it.each(recursosPendientes)('CA-13: vencer el plazo con %s pendiente conserva la marca para otra invocación', async (_, recurso, paso) => {
  const pendiente = diferida<never>();
  const caso = escenario({ [recurso]: pendiente.promesa });
  const drenaje = caso.supervisor.drenar(recorrido, plazo, caso.puertos);
  await caso.alcanzar(paso, drenaje);
  expect(caso.almacen.actual()).toEqual(marca);
  caso.tiempo.avanzar(plazo * 10);
  expect(await drenaje).toEqual(retenida);
  sinLiberacion(caso.traza);
  await esperarRechazoNuevo(caso.almacen);
  expect(caso.almacen.actual()).toEqual(marca);
});

const sinEvidenciaSuficiente: readonly (readonly [string, Partial<Controles>])[] = [
  ['el hijo no acredita su cierre', { hijo: Promise.resolve(undefined) }],
  ['el PID del hijo reaparece con otra identidad', { hijo: Promise.resolve({ ...hijo, inicio: 'otro-hijo' }) }],
  ['el PID descendiente se reutiliza', { arbol: Promise.resolve({ ...arbolCerrado, cerrados: [hijo, { ...descendiente, inicio: 'otro-proceso' }] }) }],
  ['el árbol aún tiene un descendiente pendiente', { arbol: Promise.resolve({ ...arbolCerrado, cerrados: [hijo], pendientes: [descendiente] }) }],
  ['la inspección del árbol es incompleta', { arbol: Promise.resolve({ ...arbolCerrado, cobertura: 'incompleta' }) }],
  ['sigue activo el backend del cliente registrado', { catalogo: Promise.resolve({ ...catalogoVacio, activos: [backend] }) }],
  ['el PID de backend se reutiliza y hay actividad ajena', { catalogo: Promise.resolve({ ...catalogoVacio, activos: [{ ...backend, inicio: 'otro-backend' }], actividad: 'inesperada' }) }],
  ['el catálogo vacío tiene visibilidad parcial', { catalogo: Promise.resolve({ ...catalogoVacio, visibilidad: 'parcial' }) }],
  ['no se puede acreditar ausencia de actividad', { catalogo: Promise.resolve({ ...catalogoVacio, actividad: 'desconocida' }) }],
];

it.each(sinEvidenciaSuficiente)('CA-13: conserva la marca si %s', async (_, controles) => {
  const caso = escenario(controles);
  expect(await caso.supervisor.drenar(recorrido, plazo, caso.puertos)).toEqual(retenida);
  expect(caso.almacen.actual()).toEqual(marca);
  sinLiberacion(caso.traza);
});

it.each(['supervisor', 'bloqueo'] as const)('CA-13: la pérdida de %s retiene la marca aunque otra sesión pueda bloquear', async perdida => {
  const arbol = diferida<EvidenciaArbol>();
  const caso = escenario({ arbol: arbol.promesa });
  const drenaje = caso.supervisor.drenar(recorrido, plazo, caso.puertos);
  try {
    await caso.alcanzar('cerrar árbol', drenaje);
    if (perdida === 'supervisor') caso.perderSupervisor();
    else caso.perderBloqueo();
    expect(await drenaje).toEqual(retenida);

    // Hay otra lectura del almacén desde una invocación independiente. Su sesión de
    // control podría adquirir el bloqueo, pero la barrera impide incluso abrirla.
    await esperarRechazoNuevo(caso.almacen);
    arbol.resolver(arbolCerrado);
    await arbol.promesa;
    caso.tiempo.avanzar(plazo * 10);
    expect(caso.almacen.actual()).toEqual(marca);
    sinLiberacion(caso.traza);
  } finally {
    arbol.resolver(arbolCerrado);
    caso.tiempo.avanzar(plazo);
    await Promise.allSettled([drenaje]);
  }
});

it('CA-13: una liberación de bloqueo no confirmada impide devolver la sesión y retirar la marca', async () => {
  const caso = escenario({ bloqueo: Promise.resolve('incierto') });
  expect(await caso.supervisor.drenar(recorrido, plazo, caso.puertos)).toEqual(retenida);
  expect(caso.traza).toContain('liberar bloqueo propio');
  expect(caso.traza).not.toContain('cerrar sesión de control');
  expect(caso.traza).not.toContain('comparar y retirar marca');
  expect(caso.almacen.actual()).toEqual(marca);
  await esperarRechazoNuevo(caso.almacen);
});

it('CA-13: si la sesión de control sigue pendiente al vencer el plazo, no retira la marca', async () => {
  const sesion = diferida<ConfirmacionCierre>();
  const caso = escenario({ sesion: sesion.promesa });
  const drenaje = caso.supervisor.drenar(recorrido, plazo, caso.puertos);
  try {
    await caso.alcanzar('cerrar sesión de control', drenaje);
    caso.tiempo.avanzar(plazo);
    expect(await drenaje).toEqual(retenida);
    await esperarRechazoNuevo(caso.almacen);
    expect(caso.almacen.actual()).toEqual(marca);
    expect(caso.traza).not.toContain('comparar y retirar marca');
  } finally {
    sesion.resolver('confirmado');
    await Promise.allSettled([drenaje]);
  }
});

it('CA-13: un fallo al cerrar la sesión conserva la barrera después de liberar el bloqueo', async () => {
  const caso = escenario();
  const puertos: PuertosDrenaje = {
    ...caso.puertos,
    sesion: {
      ...caso.puertos.sesion,
      async cerrar() {
        await caso.puertos.sesion.cerrar();
        throw new Error('Falló el cierre simulado de control');
      },
    },
  };
  expect(await caso.supervisor.drenar(recorrido, plazo, puertos)).toEqual(retenida);
  expect(caso.traza.slice(-2)).toEqual(['liberar bloqueo propio', 'cerrar sesión de control']);
  expect(caso.almacen.actual()).toEqual(marca);
  await esperarRechazoNuevo(caso.almacen);
});

it('CA-13: un supervisor sin la marca propia no libera un bloqueo ni retira una marca ajena', async () => {
  const caso = escenario({}, nuevaMarca);
  expect(await caso.supervisor.drenar(recorrido, plazo, caso.puertos)).toEqual(retenida);
  sinLiberacion(caso.traza);
  expect(caso.almacen.actual()).toEqual(nuevaMarca);
});

it('CA-13: el retiro atómico conserva un reemplazo creado con el mismo identificador de ejecución', async () => {
  const caso = escenario();
  const reemplazo = { ...marca, revision: 'creacion-posterior' };
  const registro = caso.almacen.abrir(caso.traza);
  const supervisor = crearSupervisorCierre({
    ...registro,
    async retirarSiCoincide(esperada) {
      expect(esperada).toEqual(marca);
      caso.almacen.reemplazar(reemplazo);
      return registro.retirarSiCoincide(esperada);
    },
  });
  expect(await supervisor.drenar(recorrido, plazo, caso.puertos)).toEqual(retenida);
  expect(caso.traza.slice(-3)).toEqual(['liberar bloqueo propio', 'cerrar sesión de control', 'comparar y retirar marca']);
  expect(caso.almacen.actual()).toEqual(reemplazo);
  await esperarRechazoNuevo(caso.almacen);
});

const cierreAcreditado = {
  tipo: 'recursos-cerrados', marca, ceseRecursos: 'confirmado', cierreSesion: 'confirmado',
  residuos: 'resueltos', catalogo: catalogoVacio,
} as const satisfies EvidenciaRecuperacion;
const descarteAcreditado = { tipo: 'destino-descartado', marca, descarte: 'confirmado' } as const satisfies EvidenciaRecuperacion;
const solicitud = { marca, orden: 'orden-operativa-simulada' } as const;

function recuperacion(traza: string[], autorizada: boolean, evidencia?: EvidenciaRecuperacion): PuertosRecuperacion {
  return {
    async autorizar(entrada) {
      expect(entrada).toEqual(solicitud);
      traza.push('comprobar autorización de recuperación');
      return autorizada;
    },
    async verificar(entrada) {
      expect(entrada).toEqual(solicitud);
      traza.push('comprobar evidencia de recuperación');
      return evidencia;
    },
  };
}

it('CA-13: otro supervisor puede recuperar la marca persistida tras una caída con autorización y evidencia suficientes', async () => {
  const caso = escenario({ arbol: diferida<EvidenciaArbol>().promesa });
  const drenaje = caso.supervisor.drenar(recorrido, plazo, caso.puertos);
  try {
    await caso.alcanzar('cerrar árbol', drenaje);
    caso.perderSupervisor();
    expect(await drenaje).toEqual(retenida);
    await esperarRechazoNuevo(caso.almacen);

    const traza: string[] = [];
    const sucesor = crearSupervisorCierre(caso.almacen.abrir(traza));
    expect(await sucesor.recuperar(solicitud, recuperacion(traza, true, cierreAcreditado))).toEqual(liberada);
    expect(traza).toEqual(['comprobar autorización de recuperación', 'comprobar evidencia de recuperación', 'comparar y retirar marca']);
    expect(caso.almacen.actual()).toBeUndefined();
    expect(await nuevaAdmision(caso.almacen, [])).toEqual({ admitida: true });
  } finally {
    caso.perderSupervisor();
    caso.tiempo.avanzar(plazo);
    await Promise.allSettled([drenaje]);
  }
});

it('CA-13: el descarte acreditado permite retirar la marca del destino descartado', async () => {
  const caso = escenario();
  expect(await caso.supervisor.recuperar(solicitud, recuperacion(caso.traza, true, descarteAcreditado))).toEqual(liberada);
  expect(caso.traza).toEqual(['comprobar autorización de recuperación', 'comprobar evidencia de recuperación', 'comparar y retirar marca']);
  expect(caso.almacen.actual()).toBeUndefined();
});

const recuperacionesInsuficientes: readonly (readonly [string, boolean, EvidenciaRecuperacion | undefined])[] = [
  ['no hay autorización', false, cierreAcreditado],
  ['no hay evidencia actual', true, undefined],
  ['un catálogo vacío es la única evidencia positiva', true, { ...cierreAcreditado, ceseRecursos: 'incierto' }],
  ['la sesión sigue sin confirmación de cierre', true, { ...cierreAcreditado, cierreSesion: 'incierto' }],
  ['quedan residuos pendientes', true, { ...cierreAcreditado, residuos: 'pendientes' }],
  ['la evidencia pertenece a otra marca', true, { ...cierreAcreditado, marca: nuevaMarca }],
  ['el descarte no está confirmado', true, { ...descarteAcreditado, descarte: 'incierto' }],
];

it.each(recuperacionesInsuficientes)('CA-13: rechaza la recuperación si %s aunque haya pasado el plazo', async (_, autorizada, evidencia) => {
  const caso = escenario();
  caso.tiempo.avanzar(plazo * 10);
  expect(await caso.supervisor.recuperar(solicitud, recuperacion(caso.traza, autorizada, evidencia))).toEqual(retenida);
  expect(caso.traza).toEqual(autorizada
    ? ['comprobar autorización de recuperación', 'comprobar evidencia de recuperación']
    : ['comprobar autorización de recuperación']);
  expect(caso.almacen.actual()).toEqual(marca);
  await esperarRechazoNuevo(caso.almacen);
});
