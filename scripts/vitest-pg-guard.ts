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
  type Pg = typeof import('pg');
  const { default: porDefecto, ...nombradas } = await importOriginal<Pg & { readonly default?: Pg }>();
  const postgresAccessBlocked = new Error(
    'CA-8: las consultas a PostgreSQL están deshabilitadas en las suites Vitest.'
  );

  class GuardedConnection extends EventEmitter {
    protected queryCallback(arguments_: readonly unknown[]): unknown {
      return findCallback(arguments_);
    }

    query(...arguments_: unknown[]): Promise<never> | void {
      const callback = this.queryCallback(arguments_);
      if (typeof callback === 'function') {
        Reflect.apply(callback, undefined, [postgresAccessBlocked, undefined]);
        return;
      }
      if (arguments_.length === 1 && isQueryStream(arguments_[0])) {
        throw postgresAccessBlocked;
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

  class GuardedPool extends GuardedConnection {
    connect(...arguments_: unknown[]): Promise<never> | void {
      const callback = findCallback(arguments_);
      if (typeof callback === 'function') {
        Reflect.apply(callback, undefined, [postgresAccessBlocked, undefined, () => undefined]);
        return;
      }
      return Promise.reject(postgresAccessBlocked);
    }
  }

  class GuardedClient extends GuardedConnection {
    protected override queryCallback(arguments_: readonly unknown[]): unknown {
      const callback = super.queryCallback(arguments_);
      if (callback !== undefined) return callback;
      const config = arguments_[0];
      if (typeof config === 'object' && config !== null && !isQueryStream(config) && 'callback' in config) {
        return config.callback;
      }
      return undefined;
    }

    connect(callback?: (error: Error) => void): Promise<never> | void {
      if (typeof callback === 'function') {
        callback(postgresAccessBlocked);
        return;
      }
      return Promise.reject(postgresAccessBlocked);
    }
  }

  const protegidas = { Pool: GuardedPool, Client: GuardedClient };
  return { ...nombradas, ...protegidas, default: { ...nombradas, ...porDefecto, ...protegidas } };
});
