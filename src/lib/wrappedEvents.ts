export const OPEN_WRAPPED_EVENT = 'lean-coffee:open-wrapped';

/** Opens the Wrapped experience on the current board. */
export function requestOpenWrapped() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(OPEN_WRAPPED_EVENT));
}
