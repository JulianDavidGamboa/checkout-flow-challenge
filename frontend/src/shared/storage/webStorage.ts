/**
 * localStorage adapter for redux-persist.
 *
 * redux-persist's own `lib/storage` is CommonJS: Vite hands its default export over wrapped, so
 * `storage.getItem` is not a function and the app never leaves its loading gate. Jest hides this
 * because it transforms CommonJS, so only a real browser shows it. This adapter avoids the module
 * and also survives browsers that block storage: persistence is then switched off, the app works.
 */
export interface PersistStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const webStorage: PersistStorage = {
  getItem(key) {
    try {
      return Promise.resolve(window.localStorage.getItem(key));
    } catch {
      return Promise.resolve(null);
    }
  },
  setItem(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Blocked or full: carry on without persisting.
    }
    return Promise.resolve();
  },
  removeItem(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Nothing to remove if storage is unavailable.
    }
    return Promise.resolve();
  },
};
