import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  test: {
    include: ['tests/vitest/**/*.vitest.test.{ts,js}'],
    environment: 'node',
    setupFiles: [
      resolve(__dirname, 'scripts/vitest-pg-guard.ts'),
      resolve(__dirname, 'scripts/vitest-state-setup.ts'),
    ],
    sequence: { setupFiles: 'list' },
  },
});
