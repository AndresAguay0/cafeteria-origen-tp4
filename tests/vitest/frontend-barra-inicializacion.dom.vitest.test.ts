// @vitest-environment jsdom

import { createContext, runInContext } from 'node:vm';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

describe('Frontend barra — Inicialización y permisos', () => {
  it('CA-1: dispone de una pantalla independiente para la barra', () => {
    const ruta = resolve('src/public/barra.html');

    expect(existsSync(ruta)).toBe(true);

    const html = readFileSync(ruta, 'utf8');
    const dom = new DOMParser().parseFromString(html, 'text/html');

    const scripts = Array.from(
      dom.querySelectorAll('script[src]')
    ).map(script => script.getAttribute('src'));

    expect(scripts).toEqual([
      'js/graphql.js',
      'js/sesion.js',
      'js/barra.js',
    ]);

    expect(
      dom.querySelector('link[rel="stylesheet"][href="css/styles.css"]')
    ).not.toBeNull();
  });

    it('CA-2: una sesión anónima permite iniciar sesión sin cargar la cola', () => {
    const html = readFileSync(
        resolve('src/public/barra.html'),
        'utf8'
    );

    const dom = new DOMParser().parseFromString(
        html,
        'text/html'
    );

    const consultar = vi.fn();
    const iniciar = vi.fn().mockResolvedValue(undefined);

    const aviso = {
        estado: 'anonima',
        identidad: null,
        generacion: 1,
        motivo: 'sin-sesion',
        mensaje: '',
        operacion: null,
    };

    const suscribir = vi.fn(
        (receptor: (estado: typeof aviso) => void) => {
        receptor(aviso);
        return () => undefined;
        }
    );

    const sesion = {
        suscribir,
        iniciar,
        verificar: vi.fn(),
        cerrar: vi.fn(),
        informarError: vi.fn(),
    };

    const temporizador = vi.fn();

    const contexto = createContext({
        document: dom,
        sesion,
        consultar,
        setInterval: temporizador,
        clearInterval: vi.fn(),
    });

    runInContext('globalThis.window = globalThis', contexto);

    runInContext(
        readFileSync(resolve('src/public/js/barra.js'), 'utf8'),
        contexto
    );

    dom.dispatchEvent(new Event('DOMContentLoaded'));

    expect(suscribir).toHaveBeenCalledTimes(1);

    expect(dom.getElementById('barra-cola')?.hidden).toBe(true);

    const usuario = dom.querySelector<HTMLInputElement>('#barra-usuario')!;
    const contrasena = dom.querySelector<HTMLInputElement>('#barra-contrasena')!;
    const formulario = dom.querySelector<HTMLFormElement>('#barra-login')!;

    expect(usuario.disabled).toBe(false);
    expect(contrasena.disabled).toBe(false);

    usuario.value = 'usuario-prueba';
    contrasena.value = 'clave-prueba';

    const envio = new Event('submit', {
        bubbles: true,
        cancelable: true,
    });

    formulario.dispatchEvent(envio);

    expect(envio.defaultPrevented).toBe(true);
    expect(iniciar).toHaveBeenCalledWith(
        'usuario-prueba',
        'clave-prueba'
    );

    expect(consultar).not.toHaveBeenCalled();
    expect(temporizador).not.toHaveBeenCalled();
    });

    it.each(['verificando', 'no-verificada'] as const)(
        'CA-2: protege la cola durante una sesión %s',
        (estado) => {
            const dom = new DOMParser().parseFromString(
            readFileSync(resolve('src/public/barra.html'), 'utf8'),
            'text/html'
            );

            const consultar = vi.fn();
            const iniciar = vi.fn();
            const verificar = vi.fn();
            const temporizador = vi.fn();

            const aviso = {
            estado,
            identidad: null,
            generacion: 1,
            motivo: 'consulta',
            mensaje: 'Verificar la sesión.',
            operacion: estado === 'verificando' ? 'verificar' : null,
            };

            const sesion = {
            suscribir: vi.fn(
                (receptor: (estado: typeof aviso) => void) => {
                receptor(aviso);
                return () => undefined;
                }
            ),
            iniciar,
            verificar,
            cerrar: vi.fn(),
            informarError: vi.fn(),
            };

            const contexto = createContext({
            document: dom,
            sesion,
            consultar,
            setInterval: temporizador,
            clearInterval: vi.fn(),
            });

            runInContext('globalThis.window = globalThis', contexto);

            runInContext(
            readFileSync(resolve('src/public/js/barra.js'), 'utf8'),
            contexto
            );

            dom.dispatchEvent(new Event('DOMContentLoaded'));

            expect(dom.getElementById('barra-cola')?.hidden).toBe(true);

            const usuario =
            dom.querySelector<HTMLInputElement>('#barra-usuario')!;

            const contrasena =
            dom.querySelector<HTMLInputElement>('#barra-contrasena')!;

            expect(usuario.disabled).toBe(true);
            expect(contrasena.disabled).toBe(true);

            if (estado === 'no-verificada') {
            const boton = dom.querySelector<HTMLButtonElement>(
                '#barra-verificar-sesion'
            );

            expect(boton).not.toBeNull();
            expect(boton?.disabled).toBe(false);

            boton?.click();

            expect(verificar).toHaveBeenCalledTimes(1);
            }

            expect(iniciar).not.toHaveBeenCalled();
            expect(consultar).not.toHaveBeenCalled();
            expect(temporizador).not.toHaveBeenCalled();
        }
    );

    it.each(['CLIENTE', 'DESCONOCIDO'])(
        'CA-3: restringe el acceso a la barra para el rol %s',
        (rol) => {
        const dom = new DOMParser().parseFromString(
            readFileSync(resolve('src/public/barra.html'), 'utf8'),
            'text/html'
        );

        const consultar = vi.fn();
        const temporizador = vi.fn();

        const aviso = {
            estado: 'autenticada',
            identidad: {
            id: '8',
            usuario: 'luna',
            nombre: 'Lucía',
            rol,
            },
            generacion: 1,
            motivo: 'inicio',
            mensaje: '',
            operacion: null,
        };

        const sesion = {
            suscribir: vi.fn(
            (receptor: (estado: typeof aviso) => void) => {
                receptor(aviso);
                return () => undefined;
            }
            ),
            iniciar: vi.fn(),
            verificar: vi.fn(),
            cerrar: vi.fn(),
            informarError: vi.fn(),
        };

        const contexto = createContext({
            document: dom,
            sesion,
            consultar,
            setInterval: temporizador,
            clearInterval: vi.fn(),
        });

        runInContext('globalThis.window = globalThis', contexto);

        runInContext(
            readFileSync(resolve('src/public/js/barra.js'), 'utf8'),
            contexto
        );

        expect(dom.getElementById('barra-cola')?.hidden).toBe(true);

        expect(
            dom.getElementById('barra-estado-sesion')?.textContent
        ).toMatch(/acceso restringido/i);

        dom.getElementById('barra-actualizar')?.dispatchEvent(
            new Event('click', { bubbles: true })
        );

        expect(consultar).not.toHaveBeenCalled();
        expect(temporizador).not.toHaveBeenCalled();
        }
    );

    it('CA-1: protege las credenciales aunque JavaScript no se ejecute', () => {
        const dom = new DOMParser().parseFromString(
            readFileSync(resolve('src/public/barra.html'), 'utf8'),
            'text/html'
        );

        const formulario = dom.querySelector<HTMLFormElement>(
            '#barra-login'
        )!;

        const usuario = dom.querySelector<HTMLInputElement>(
            '#barra-usuario'
        )!;

        const contrasena = dom.querySelector<HTMLInputElement>(
            '#barra-contrasena'
        )!;

        expect(formulario.method).toBe('post');

        expect(usuario.hasAttribute('name')).toBe(false);
        expect(contrasena.hasAttribute('name')).toBe(false);

        expect(usuario.disabled).toBe(true);
        expect(contrasena.disabled).toBe(true);

        expect(
            formulario.querySelector<HTMLButtonElement>(
            'button[type="submit"]'
            )?.disabled
        ).toBe(true);

        expect(dom.getElementById('barra-cola')?.hidden).toBe(true);
        });

    it.each([
        ['CA-4', 'MOZO', false],
        ['CA-5', 'BARISTA', true],
        ['CA-5', 'ADMIN', true],
        ] as const)(
        '%s: permite consultar la cola a %s con los permisos correspondientes',
        async (_, rol, puedeEscribir) => {
            const dom = new DOMParser().parseFromString(
            readFileSync(resolve('src/public/barra.html'), 'utf8'),
            'text/html'
            );

            const datos = {
            pendientes: [
                {
                id: '12',
                estado: 'PENDIENTE',
                mesa: { numero: 4 },
                items: [
                    { cantidad: 2, producto: { nombre: 'Espresso' } },
                ],
                },
            ],
            enPreparacion: [
                {
                id: '15',
                estado: 'EN_PREPARACION',
                mesa: null,
                items: [
                    { cantidad: 1, producto: { nombre: 'Filtrado' } },
                ],
                },
            ],
            };

            const consultar = vi.fn<
            (query: string, variables?: object) => Promise<unknown>
            >().mockResolvedValue(datos);

            const aviso = {
            estado: 'autenticada',
            identidad: {
                id: '8',
                usuario: 'luna',
                nombre: 'Lucía',
                rol,
            },
            generacion: 1,
            motivo: 'inicio',
            mensaje: '',
            operacion: null,
            };

            const sesion = {
            suscribir: vi.fn(
                (receptor: (estado: typeof aviso) => void) => {
                receptor(aviso);
                return () => undefined;
                }
            ),
            iniciar: vi.fn(),
            verificar: vi.fn(),
            cerrar: vi.fn(),
            informarError: vi.fn(),
            };

            const contexto = createContext({
            document: dom,
            sesion,
            consultar,
            setInterval: vi.fn().mockReturnValue(1),
            clearInterval: vi.fn(),
            });

            runInContext('globalThis.window = globalThis', contexto);

            runInContext(
            readFileSync(resolve('src/public/js/barra.js'), 'utf8'),
            contexto
            );

            dom.dispatchEvent(new Event('DOMContentLoaded'));

            await vi.waitFor(() => {
            expect(consultar).toHaveBeenCalledTimes(1);
            expect(consultar.mock.calls[0][0]).toMatch(/ConsultarBarra/);
            expect(dom.getElementById('barra-cola')?.hidden).toBe(false);
            expect(dom.getElementById('barra-pendientes')?.textContent)
                .toContain('Espresso');
            expect(dom.getElementById('barra-preparacion')?.textContent)
                .toContain('Filtrado');
            });

            const acciones = Array.from(
            dom.querySelectorAll<HTMLButtonElement>('#barra-cola button')
            ).filter(boton =>
            /comenzar preparación|marcar como listo/i.test(
                boton.textContent || ''
            )
            );

            expect(acciones).toHaveLength(puedeEscribir ? 2 : 0);

            if (puedeEscribir) {
            expect(acciones.every(boton => !boton.disabled)).toBe(true);
            }
        }
        );
});