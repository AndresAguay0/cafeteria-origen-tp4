// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';

describe('CA-4 y CA-13: una suite frontend solicita el entorno DOM', () => {
  it('dispone de window, document y localStorage sin cambiar otras suites', () => {
    expect(window).toBeDefined();
    expect(document).toBeDefined();
    expect(localStorage).toBeDefined();
  });
});
