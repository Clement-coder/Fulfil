import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** false during server rendering and hydration, true once running in the browser. */
export function useMounted(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
