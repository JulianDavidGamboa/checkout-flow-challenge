import { webStorage } from './webStorage';

describe('webStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  it('stores, reads and removes values', async () => {
    await webStorage.setItem('k', 'v');

    expect(await webStorage.getItem('k')).toBe('v');
    expect(localStorage.getItem('k')).toBe('v');

    await webStorage.removeItem('k');
    expect(await webStorage.getItem('k')).toBeNull();
  });

  it('reads null for a key that was never written', async () => {
    expect(await webStorage.getItem('missing')).toBeNull();
  });

  describe('when the browser blocks storage (private mode, disabled cookies)', () => {
    const block = () => {
      const fail = () => {
        throw new DOMException('Blocked', 'SecurityError');
      };
      jest.spyOn(Storage.prototype, 'getItem').mockImplementation(fail);
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(fail);
      jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(fail);
    };

    it('reads as empty instead of throwing', async () => {
      block();

      expect(await webStorage.getItem('k')).toBeNull();
    });

    it('ignores writes and removals instead of throwing', async () => {
      block();

      await expect(webStorage.setItem('k', 'v')).resolves.toBeUndefined();
      await expect(webStorage.removeItem('k')).resolves.toBeUndefined();
    });
  });
});
