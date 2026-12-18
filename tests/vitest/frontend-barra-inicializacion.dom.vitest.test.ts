// @vitest-environment jsdom

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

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
});