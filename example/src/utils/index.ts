import { BasicsFn, CacheFn } from "./types";

export function generateCacheFn<Params, Result>(fn: (...params: Params[]) => Result) {
  type Run = CacheFn<Result, Result, Params>;
  const run: Run = (...params: [Params]) => {
    if (run._value) {
      return run._value!;
    }
    run._value = fn(...params);

    return run._value;
  };
  run.clearCache = () => {
    run._value = null;
  };
  return run as Required<Readonly<Omit<Run, '_value'>>> & BasicsFn<Result, Params>;
}