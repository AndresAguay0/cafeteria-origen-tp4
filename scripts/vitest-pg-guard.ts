import { EventEmitter } from 'node:events';
import { vi } from 'vitest';

function isQueryStream(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    'submit' in value &&
    typeof value.submit === 'function'
  );
}

function findCallback(arguments_: readonly unknown[]): unknown {
  return arguments_.find((argument) => typeof argument === 'function');
}

vi.doMock('pg', async (importOriginal) => {
  const actual = await importOriginal<typeof import('pg')>();
  const postgresAccessBlocked = new Error(
    'CA-8: las consultas a PostgreSQL están deshabilitadas en las suites Vitest.'
  );

  class GuardedPool extends EventEmitter {
    query(...arguments_: unknown[]): Promise<never> | void {
      const callback = findCallback(arguments_);
      if (typeof callback === 'function') {
        Reflect.apply(callback, undefined, [postgresAccessBlocked, undefined]);
        return;
      }
      if (arguments_.length === 1 && isQueryStream(arguments_[0])) {
        throw postgresAccessBlocked;
      }
      return Promise.reject(postgresAccessBlocked);
    }

    connect(...arguments_: unknown[]): Promise<never> | void {
      const callback = findCallback(arguments_);
      if (typeof callback === 'function') {
        Reflect.apply(callback, undefined, [postgresAccessBlocked, undefined, () => undefined]);
        return;
      }
      return Promise.reject(postgresAccessBlocked);
    }

    end(callback?: () => void): Promise<void> | void {
      if (callback) {
        callback();
        return;
      }
      return Promise.resolve();
    }
  }

  return { ...actual, Pool: GuardedPool };
});
