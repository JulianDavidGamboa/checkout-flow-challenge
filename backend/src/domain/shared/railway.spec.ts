import { err, ok } from './result';
import { Railway } from './railway';

describe('Railway', () => {
  it('runs sync and async steps in order and returns the last value', async () => {
    const result = await Railway.start<number, string>(2)
      .then((n) => ok(n + 1))
      .then((n) => Promise.resolve(ok(n * 10)))
      .run();

    expect(result).toEqual(ok(30));
  });

  it('stops at the first failing step and skips the rest', async () => {
    const after = jest.fn(() => ok(0));

    const result = await Railway.start<number, string>(1)
      .then(() => err('first'))
      .then(() => err('second'))
      .then(after)
      .run();

    expect(result).toEqual(err('first'));
    expect(after).not.toHaveBeenCalled();
  });

  it('can start from an existing Result', async () => {
    expect(
      await Railway.from(err<string>('bad'))
        .then(() => ok(1))
        .run(),
    ).toEqual(err('bad'));
    expect(await Railway.from(ok(5)).run()).toEqual(ok(5));
  });

  it('map transforms the value without failing', async () => {
    const result = await Railway.start<number, string>(2)
      .map((n) => n * 4)
      .run();

    expect(result).toEqual(ok(8));
  });
});
