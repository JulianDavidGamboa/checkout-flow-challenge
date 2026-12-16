import { ok } from './result';
import type { Result } from './result';

type Step<T, U, E> = (value: T) => Result<U, E> | Promise<Result<U, E>>;

/**
 * Fluent Railway Oriented Programming pipeline. Each step may be sync or async; the first
 * failure switches to the error track and every later step is skipped.
 */
export class Railway<T, E> {
  private constructor(private readonly track: Promise<Result<T, E>>) {}

  static start<T, E = never>(value: T): Railway<T, E> {
    return new Railway(Promise.resolve(ok(value)));
  }

  static from<T, E>(
    result: Result<T, E> | Promise<Result<T, E>>,
  ): Railway<T, E> {
    return new Railway(Promise.resolve(result));
  }

  then<U>(step: Step<T, U, E>): Railway<U, E> {
    return new Railway(
      this.track.then((result) => (result.ok ? step(result.value) : result)),
    );
  }

  map<U>(fn: (value: T) => U): Railway<U, E> {
    return this.then((value) => ok(fn(value)));
  }

  run(): Promise<Result<T, E>> {
    return this.track;
  }
}
