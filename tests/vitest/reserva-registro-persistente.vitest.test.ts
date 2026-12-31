import { expect, it } from 'vitest';
import { crearRegistroPersistente } from '../../scripts/testing/registro-persistente';
import type { AlmacenMarcas } from '../../scripts/testing/registro-persistente';
import { ejecutarConReserva } from '../../scripts/testing/reserva-exclusiva';
import type { MarcaPersistente } from '../../scripts/testing/cierre-reserva';

const destino = { instancia: 'instancia-simulada', base: 'origen_test' };
const ruta = { host: '127.0.0.1', puerto: 15432 };
const perfil = { tipo: 'local', destino, ruta, servicio: 'servicio-simulado', ambito: 'ambito-simulado' } as const;

function medioPersistenteSimulado() {
  // Los supervisores abren puertos separados. Solo persisten bytes en el doble del almacén.
  const documentos = new Map<string, string>();
  const traza: string[] = [];
  let creacion: 'incierta-antes' | 'incierta-despues' | undefined;
  let lecturaIncierta = false;
  let retiroIncierto = false;
  let antesDeComparar: (() => void) | undefined;

  function abrir(): AlmacenMarcas {
    return {
      async crearExclusiva(clave, documento) {
        traza.push('crear exclusiva');
        if (creacion === 'incierta-antes') return 'incierta';
        if (documentos.has(clave)) return 'ocupada';
        documentos.set(clave, documento);
        return creacion === 'incierta-despues' ? 'incierta' : 'creada';
      },
      async leer(clave) {
        traza.push('leer');
        if (lecturaIncierta) return { estado: 'incierta' };
        const documento = documentos.get(clave);
        return documento === undefined ? { estado: 'ausente' } : { estado: 'presente', documento };
      },
      async retirarSiIgual(clave, documento, cancelacion) {
        traza.push('comparar y retirar');
        antesDeComparar?.();
        if (cancelacion?.aborted || retiroIncierto) return 'incierta';
        if (documentos.get(clave) !== documento) return 'no-coincide';
        documentos.delete(clave);
        return 'retirada';
      },
    };
  }

  return {
    abrir, documentos, traza,
    creacionIncierta: (modo: typeof creacion) => { creacion = modo; },
    volverLecturaIncierta: () => { lecturaIncierta = true; },
    volverRetiroIncierto: () => { retiroIncierto = true; },
    intervenirRetiro: (accion: () => void) => { antesDeComparar = accion; },
  };
}

async function crearMarca(registro: ReturnType<typeof crearRegistroPersistente>): Promise<MarcaPersistente> {
  expect(await registro.intentarCrear(destino, 'corrida-A')).toBe(true);
  const marca = await registro.leer(destino);
  if (!marca) throw new Error('No se recuperó la marca creada');
  expect(marca).toEqual({ destino, ejecucion: 'corrida-A', revision: 'revision-A' });
  return marca;
}

it('CA-5: dos instancias compiten mediante creación exclusiva por instancia y base', async () => {
  const medio = medioPersistenteSimulado();
  const primero = crearRegistroPersistente(medio.abrir(), () => 'revision-A');
  const segundo = crearRegistroPersistente(medio.abrir(), () => 'revision-B');
  const resuelto = await Promise.all([
    primero.intentarCrear(destino, 'corrida-A'),
    segundo.intentarCrear({ ...destino }, 'corrida-B'),
  ]);
  expect(resuelto.filter(Boolean)).toHaveLength(1);
  expect(medio.traza).toEqual(['crear exclusiva', 'crear exclusiva']);
  const ganador = resuelto[0] ? 'A' : 'B';
  expect(await segundo.leer(destino)).toEqual({ destino, ejecucion: `corrida-${ganador}`, revision: `revision-${ganador}` });
  expect(medio.documentos.size).toBe(1);
});

it('CA-5: distintas parejas de instancia y base no se confunden aunque contengan separadores', async () => {
  const medio = medioPersistenteSimulado();
  let revision = 0;
  const registro = crearRegistroPersistente(medio.abrir(), () => `revision-${++revision}`);
  const destinos = [
    { ...destino }, { ...destino, instancia: 'otra-instancia' },
    { instancia: 'a:b', base: 'c' }, { instancia: 'a', base: 'b:c' },
  ];
  for (const identidad of destinos) expect(await registro.intentarCrear(identidad, 'corrida-A')).toBe(true);
  expect(medio.documentos.size).toBe(destinos.length);
  for (const identidad of destinos) expect(await registro.leer(identidad)).toMatchObject({ destino: identidad });
});

it('CA-12/CA-13: otra instancia recupera la marca persistida y solo puede retirarla con la revisión coincidente', async () => {
  const medio = medioPersistenteSimulado();
  const marca = await crearMarca(crearRegistroPersistente(medio.abrir(), () => 'revision-A'));
  const sucesor = crearRegistroPersistente(medio.abrir(), () => 'revision-B');
  const recuperada = await sucesor.leer(destino);
  expect(recuperada).toEqual(marca);
  expect(recuperada).not.toBe(marca);
  expect(await sucesor.retirarSiCoincide({ ...marca, revision: 'revision-atrasada' })).toBe(false);
  expect(await sucesor.leer(destino)).toEqual(marca);
  expect(await sucesor.retirarPropia(destino, marca.ejecucion)).toBe(false);
  expect(await sucesor.retirarSiCoincide(marca)).toBe(true);
  expect(await sucesor.leer(destino)).toBeUndefined();
  expect(await sucesor.intentarCrear(destino, 'corrida-B')).toBe(true);
  expect(await sucesor.leer(destino)).toEqual({ destino, ejecucion: 'corrida-B', revision: 'revision-B' });
});

it('CA-12: el retiro propio usa la revisión que adquirió ese adaptador', async () => {
  const medio = medioPersistenteSimulado();
  const registro = crearRegistroPersistente(medio.abrir(), () => 'revision-A');
  const marca = await crearMarca(registro);
  expect(await registro.retirarPropia(destino, 'otra-corrida')).toBe(false);
  expect(await registro.leer(destino)).toEqual(marca);
  expect(await registro.retirarPropia(destino, marca.ejecucion)).toBe(true);
  expect(await registro.leer(destino)).toBeUndefined();
});

it('CA-13: el retiro atómico no borra un reemplazo con el mismo titular', async () => {
  const medio = medioPersistenteSimulado();
  const registro = crearRegistroPersistente(medio.abrir(), () => 'revision-A');
  const marca = await crearMarca(registro);
  const clave = [...medio.documentos.keys()][0];
  const reemplazo = { ...marca, revision: 'revision-B' };
  medio.intervenirRetiro(() => medio.documentos.set(clave, JSON.stringify(reemplazo)));
  expect(await registro.retirarSiCoincide(marca)).toBe(false);
  expect(await registro.retirarPropia(destino, marca.ejecucion)).toBe(false);
  expect(await registro.leer(destino)).toEqual(reemplazo);
});

it('CA-13: una cancelación antes de aplicar el retiro conserva la marca', async () => {
  const medio = medioPersistenteSimulado();
  const registro = crearRegistroPersistente(medio.abrir(), () => 'revision-A');
  const marca = await crearMarca(registro);
  const cancelacion = new AbortController();
  medio.intervenirRetiro(() => cancelacion.abort());
  expect(await registro.retirarSiCoincide(marca, cancelacion.signal).catch(() => false)).toBe(false);
  expect(await registro.leer(destino)).toEqual(marca);
  expect(medio.traza).toContain('comparar y retirar');
});

it.each(['incierta-antes', 'incierta-despues'] as const)('CA-5: un resultado de creación %s detiene la admisión sin limpiar a ciegas', async modo => {
  const medio = medioPersistenteSimulado();
  medio.creacionIncierta(modo);
  const registro = crearRegistroPersistente(medio.abrir(), () => 'revision-A');
  const efectos: string[] = [];
  expect(await ejecutarConReserva({ ejecucion: 'corrida-A', perfil, ruta }, {
    registro,
    async inventarioLocal() {
      return { ...perfil, esquemaPreparado: true, accesoRestringidoVigente: true, accesoExternoObservable: false };
    },
    async inventarioDocker() { throw new Error('Inventario inesperado'); },
    async conectarControl() { efectos.push('conectar'); throw new Error('Conexión inesperada'); },
    async ejecutarSuite() { efectos.push('importar'); },
  })).toEqual({ admitida: false, etapa: 'registro' });
  expect(efectos).toEqual([]);
  expect(medio.traza).toEqual(['crear exclusiva']);
  expect(medio.documentos.size).toBe(modo === 'incierta-despues' ? 1 : 0);
});

it('CA-13: una lectura incierta no se representa como una marca ausente', async () => {
  const medio = medioPersistenteSimulado();
  const registro = crearRegistroPersistente(medio.abrir(), () => 'revision-A');
  await crearMarca(registro);
  medio.volverLecturaIncierta();
  await expect(registro.leer(destino)).rejects.toThrow();
  expect(medio.documentos.size).toBe(1);
});

it.each([
  ['documento ilegible', '{'],
  ['revisión ausente', JSON.stringify({ destino, ejecucion: 'corrida-A' })],
  ['destino discordante con la clave', JSON.stringify({ destino: { ...destino, instancia: 'otra' }, ejecucion: 'corrida-A', revision: 'revision-A' })],
] as const)('CA-13: la lectura de un %s falla sin reparar ni reemplazar la marca', async (_, documento) => {
  const medio = medioPersistenteSimulado();
  const registro = crearRegistroPersistente(medio.abrir(), () => 'revision-A');
  await crearMarca(registro);
  const clave = [...medio.documentos.keys()][0];
  medio.documentos.set(clave, documento);
  await expect(registro.leer(destino)).rejects.toThrow();
  expect(medio.documentos.get(clave)).toBe(documento);
  expect(medio.traza).not.toContain('comparar y retirar');
});

it('CA-13: un retiro incierto no informa éxito ni reintenta la eliminación', async () => {
  const medio = medioPersistenteSimulado();
  const registro = crearRegistroPersistente(medio.abrir(), () => 'revision-A');
  const marca = await crearMarca(registro);
  medio.volverRetiroIncierto();
  expect(await registro.retirarSiCoincide(marca).catch(() => false)).toBe(false);
  expect(await registro.leer(destino)).toEqual(marca);
  expect(medio.traza.filter(paso => paso === 'comparar y retirar')).toEqual(['comparar y retirar']);
});
