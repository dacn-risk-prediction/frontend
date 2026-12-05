import { useSyncExternalStore } from "react";

// Access token lives strictly in RAM — never persisted to localStorage or sessionStorage.
let accessToken: string | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  if (accessToken === token) return;
  accessToken = token;
  notifyListeners();
}

export function clearAccessToken(): void {
  setAccessToken(null);
}

export function subscribeAccessToken(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAccessToken(): string | null {
  return useSyncExternalStore(
    subscribeAccessToken,
    getAccessToken,
    () => null,
  );
}

/**
 * Clean up any legacy tokens left over in localStorage from previous app versions.
 */
export function clearLegacyLocalStorageTokens(): void {
  try {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
  } catch {
    // Ignore storage access errors (e.g., restricted environments)
  }
}
