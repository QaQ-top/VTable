import { useCallback, useRef, useState } from 'react';

type SetStore<T> = (partial: Partial<T> | ((prev: T) => Partial<T>)) => void;

export default function useStore<T extends object>(initial: () => T): {
  store: T;
  setStore: SetStore<T>;
} {
  const [state, setState] = useState<T>(initial);
  const stateRef = useRef(state);
  stateRef.current = state;

  const setStore: SetStore<T> = useCallback((partial) => {
    setState((prev) => {
      const next = typeof partial === 'function' ? (partial as (p: T) => Partial<T>)(prev) : partial;
      return { ...prev, ...next };
    });
  }, []);

  return { store: state, setStore };
}
