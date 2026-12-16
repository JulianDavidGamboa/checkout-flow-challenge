import {
  all,
  andThen,
  andThenAsync,
  err,
  isErr,
  isOk,
  map,
  mapErr,
  match,
  ok,
} from './result';

describe('Result', () => {
  it('ok and err build tagged values', () => {
    expect(ok(1)).toEqual({ ok: true, value: 1 });
    expect(err('boom')).toEqual({ ok: false, error: 'boom' });
    expect(isOk(ok(1))).toBe(true);
    expect(isErr(err('x'))).toBe(true);
    expect(isOk(err('x'))).toBe(false);
    expect(isErr(ok(1))).toBe(false);
  });

  it('map transforms only the success value', () => {
    expect(map(ok(2), (n) => n * 2)).toEqual(ok(4));
    expect(map(err('e'), (n: number) => n * 2)).toEqual(err('e'));
  });

  it('mapErr transforms only the error', () => {
    expect(mapErr(err('e'), (e) => e.toUpperCase())).toEqual(err('E'));
    expect(mapErr(ok(1), (e: string) => e.toUpperCase())).toEqual(ok(1));
  });

  it('andThen chains and short-circuits on the first error', () => {
    const half = (n: number) => (n % 2 === 0 ? ok(n / 2) : err('odd'));
    const spy = jest.fn(half);

    expect(andThen(andThen(ok(8), half), half)).toEqual(ok(2));
    expect(andThen(andThen(ok(6), half), half)).toEqual(err('odd'));
    expect(andThen(err('first'), spy)).toEqual(err('first'));
    expect(spy).not.toHaveBeenCalled();
  });

  it('andThenAsync chains async steps and short-circuits', async () => {
    const asyncHalf = (n: number) =>
      Promise.resolve(n % 2 === 0 ? ok(n / 2) : err('odd'));
    const spy = jest.fn(asyncHalf);

    await expect(andThenAsync(ok(8), asyncHalf)).resolves.toEqual(ok(4));
    await expect(andThenAsync(ok(7), asyncHalf)).resolves.toEqual(err('odd'));
    await expect(andThenAsync(err('first'), spy)).resolves.toEqual(
      err('first'),
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it('match folds both branches', () => {
    const handlers = {
      ok: (n: number) => `ok:${n}`,
      err: (e: string) => `err:${e}`,
    };

    expect(match(ok(1), handlers)).toBe('ok:1');
    expect(match(err('x'), handlers)).toBe('err:x');
  });

  it('all collects values or returns the first error', () => {
    expect(all([ok(1), ok(2)])).toEqual(ok([1, 2]));
    expect(all([ok(1), err('a'), err('b')])).toEqual(err('a'));
    expect(all([])).toEqual(ok([]));
  });
});
