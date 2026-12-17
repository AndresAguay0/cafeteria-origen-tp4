import { afterEach, beforeEach, vi } from 'vitest';

type PropertySnapshot = PropertyDescriptor | undefined;
type StorageEntry = readonly [key: string, value: string];

interface TestStateSnapshot {
  fetch: PropertySnapshot;
  consultar: PropertySnapshot;
  localStorage: Storage | undefined;
  localStorageEntries: StorageEntry[] | undefined;
}

let snapshot: TestStateSnapshot | undefined;

beforeEach(() => {
  let storage: Storage | undefined;
  let storageEntries: StorageEntry[] | undefined;

  if (typeof window !== 'undefined') {
    storage = window.localStorage;
    storageEntries = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key !== null) storageEntries.push([key, storage.getItem(key) ?? '']);
    }
  }

  snapshot = {
    fetch: Object.getOwnPropertyDescriptor(globalThis, 'fetch'),
    consultar: Object.getOwnPropertyDescriptor(globalThis, 'consultar'),
    localStorage: storage,
    localStorageEntries: storageEntries,
  };
});

afterEach(() => {
  const errors: Error[] = [];
  const attempt = (operation: string, action: () => void): void => {
    try {
      action();
    } catch (error) {
      errors.push(
        new Error(`Falló la restauración de ${operation}.`, {
          cause: error,
        })
      );
    }
  };

  attempt('vi.restoreAllMocks', () => vi.restoreAllMocks());
  attempt('vi.resetAllMocks', () => vi.resetAllMocks());
  attempt('vi.unstubAllGlobals', () => vi.unstubAllGlobals());

  const currentSnapshot = snapshot;
  attempt('descriptor de fetch', () => {
    restoreDescriptor('fetch', currentSnapshot?.fetch);
  });
  attempt('descriptor de globalThis.consultar', () => {
    restoreDescriptor('consultar', currentSnapshot?.consultar);
  });

  if (currentSnapshot?.localStorage && currentSnapshot.localStorageEntries) {
    const storage = currentSnapshot.localStorage;
    let currentKeys: string[] = [];
    attempt('enumeración de localStorage', () => {
      currentKeys = Array.from(
        { length: storage.length },
        (_, index) => storage.key(index)
      ).filter((key): key is string => key !== null);
    });

    for (const key of currentKeys) {
      attempt(`borrado de localStorage[${key}]`, () => {
        storage.removeItem(key);
      });
    }
    for (const [key, value] of currentSnapshot.localStorageEntries) {
      attempt(`restauración de localStorage[${key}]`, () => {
        storage.setItem(key, value);
      });
    }
  }

  let fakeTimers = false;
  attempt('comprobación de timers falsos', () => {
    fakeTimers = vi.isFakeTimers();
  });
  if (fakeTimers) {
    attempt('vi.clearAllTimers', () => vi.clearAllTimers());
    attempt('vi.useRealTimers', () => vi.useRealTimers());
  }

  snapshot = undefined;
  if (errors.length > 0) {
    throw new AggregateError(errors, 'No se pudo restaurar completamente el estado del test.');
  }
});

function restoreDescriptor(property: 'fetch' | 'consultar', descriptor: PropertySnapshot): void {
  if (descriptor === undefined) {
    if (!Reflect.deleteProperty(globalThis, property)) {
      throw new Error(`No se pudo eliminar globalThis.${property}.`);
    }
    return;
  }
  Object.defineProperty(globalThis, property, descriptor);
}
