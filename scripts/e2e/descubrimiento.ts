import type { PlaywrightTestConfig } from '@playwright/test';

export const descubrimiento: PlaywrightTestConfig = {
  testDir: './tests/e2e',
  testMatch: '**/*.e2e.ts',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  maxFailures: 1,
  reporter: 'null',
  use: {
    browserName: 'chromium',
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
};
