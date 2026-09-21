export interface BasicsFn<Result, Params = any> {
  (...params: Params[]): Result;
}

export interface CacheFn<Result, Value = Result, Params = any> extends BasicsFn<Result, Params> {
  (...params: Params[]): Result;
  _value?: Value | null;
  clearCache?: () => void;
}
