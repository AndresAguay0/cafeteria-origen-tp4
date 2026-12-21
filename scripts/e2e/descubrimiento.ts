import type { PlaywrightTestConfig } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const descubrimiento: PlaywrightTestConfig = {
  testDir: './tests/e2e',
  testMatch: '**/*.e2e.ts',
  outputDir: join(tmpdir(), 'origen-e2e-' + randomUUID()),
  preserveOutput: 'never',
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
