import { describe, expect, it } from 'vitest';

describe('CA-3 y CA-13: una suite Vitest sin anotación usa Node', () => {
  it('dispone de process y no recibe globals DOM', () => {
    expect(process.versions.node).toBeTruthy();
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });
});
