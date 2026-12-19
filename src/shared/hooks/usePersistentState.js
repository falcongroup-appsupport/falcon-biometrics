import { useCallback, useState } from 'react';

/**
 * useState that survives leaving the page: the value is kept in sessionStorage under `key`,
 * so filters are still there when you come back (and after a refresh), until they're reset.
 * Session storage is per browser tab and is wiped on sign-out (clearPersistentState).
 */
const PREFIX = 'fb-state:';

const read = (key, initial) => {
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    if (raw != null) return JSON.parse(raw);
  } catch {
    /* storage unavailable or bad JSON */
  }
  return typeof initial === 'function' ? initial() : initial;
};

const write = (key, value) => {
  try {
    if (value === undefined) sessionStorage.removeItem(PREFIX + key);
    else sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
};

export function usePersistentState(key, initial) {
  // Keep the key with the value, so a different key (e.g. another employee) loads its own state
  const [state, setState] = useState(() => ({ key, value: read(key, initial) }));
  const current = state.key === key ? state.value : read(key, initial);
  if (state.key !== key) setState({ key, value: current });

  const setValue = useCallback(
    (next) =>
      setState((s) => {
        const prev = s.key === key ? s.value : read(key, initial);
        const value = typeof next === 'function' ? next(prev) : next;
        write(key, value);
        return { key, value };
      }),
    // `initial` is only a fallback for first use
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  return [current, setValue];
}

/** Forget every saved filter (called on sign-out so the next user starts clean) */
export function clearPersistentState() {
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {
    /* storage unavailable */
  }
}
