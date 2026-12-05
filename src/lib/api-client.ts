import axios, {
  AxiosError,
  isAxiosError,
  type InternalAxiosRequestConfig,
} from "axios";
import { useSyncExternalStore } from "react";
import type { LogoutResponse, TokenResponse } from "@/types";
import {
  clearAccessToken,
  clearLegacyLocalStorageTokens,
  getAccessToken,
  setAccessToken,
} from "./token-store";

interface CustomAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export type AuthBootstrapStatus = "pending" | "ready" | "error";

// Heavy domain/ML endpoints call backend directly with in-memory Bearer token
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
// Auth calls go through same-origin Vercel Rewrite / Vite Dev Proxy so HttpOnly refresh cookie stays First-Party
const AUTH_BASE_URL = "/api/v1/auth";

export const authClient = axios.create({
  baseURL: AUTH_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest",
  },
});

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// ==========================================
// Bootstrap Status Store (Idempotent F5 Hydration)
// ==========================================
let bootstrapStatus: AuthBootstrapStatus = "pending";
const bootstrapListeners = new Set<() => void>();

function setBootstrapStatus(nextStatus: AuthBootstrapStatus): void {
  if (bootstrapStatus === nextStatus) return;
  bootstrapStatus = nextStatus;
  for (const listener of bootstrapListeners) {
    listener();
  }
}

export function markAuthReady(): void {
  setBootstrapStatus("ready");
}

function subscribeBootstrapStatus(listener: () => void): () => void {
  bootstrapListeners.add(listener);
  return () => {
    bootstrapListeners.delete(listener);
  };
}

export function useAuthBootstrapStatus(): AuthBootstrapStatus {
  return useSyncExternalStore(
    subscribeBootstrapStatus,
    () => bootstrapStatus,
    () => "pending",
  );
}

// ==========================================
// Multi-Tab Logout Synchronization
// ==========================================
let externalLogoutHandler: (() => void) | null = null;

export function registerExternalLogoutHandler(handler: () => void): () => void {
  externalLogoutHandler = handler;
  return () => {
    if (externalLogoutHandler === handler) {
      externalLogoutHandler = null;
    }
  };
}

const authChannel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("auth")
    : null;

authChannel?.addEventListener("message", (event: MessageEvent<unknown>) => {
  if (event.data === "LOGOUT") {
    clearAccessToken();
    clearLegacyLocalStorageTokens();
    markAuthReady();
    externalLogoutHandler?.();
    if (window.location.pathname !== "/login") {
      window.location.href = "/login";
    }
  }
});

// ==========================================
// Singleton Silent Refresh & Bootstrap
// ==========================================
let refreshPromise: Promise<string> | null = null;
let bootstrapPromise: Promise<boolean> | null = null;

export async function silentRefresh(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = authClient
      .post<TokenResponse>("/refresh")
      .then(({ data }) => {
        setAccessToken(data.access_token);
        return data.access_token;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function bootstrapAuthSession(): Promise<boolean> {
  clearLegacyLocalStorageTokens();

  if (getAccessToken() || bootstrapStatus === "ready") {
    markAuthReady();
    return Boolean(getAccessToken());
  }

  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  bootstrapPromise = (async () => {
    try {
      await silentRefresh();
      markAuthReady();
      return true;
    } catch (error: unknown) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if (status === 401 || status === 403) {
        clearAccessToken();
        markAuthReady();
        return false;
      }
      setBootstrapStatus("error");
      bootstrapPromise = null;
      return false;
    }
  })();

  return bootstrapPromise;
}

export async function retryAuthBootstrap(): Promise<boolean> {
  bootstrapPromise = null;
  setBootstrapStatus("pending");
  return bootstrapAuthSession();
}

export async function logoutSession(): Promise<void> {
  try {
    await authClient.post<LogoutResponse>("/logout");
  } catch {
    // Clear local RAM session regardless of network failure
  } finally {
    clearAccessToken();
    clearLegacyLocalStorageTokens();
    markAuthReady();
    authChannel?.postMessage("LOGOUT");
  }
}

export async function logoutAllSessions(): Promise<LogoutResponse | null> {
  const token = getAccessToken();
  try {
    const { data } = await authClient.post<LogoutResponse>(
      "/logout-all",
      undefined,
      token
        ? {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        : undefined,
    );
    return data;
  } finally {
    clearAccessToken();
    clearLegacyLocalStorageTokens();
    markAuthReady();
    authChannel?.postMessage("LOGOUT");
  }
}

// ==========================================
// 1. Request Interceptor: Attach In-Memory Bearer Token
// ==========================================
apiClient.interceptors.request.use(
  (config: CustomAxiosRequestConfig) => {
    const token = getAccessToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error),
);

// ==========================================
// 2. Response Interceptor: Singleton 401 Refresh & Retry
// ==========================================
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as
      | CustomAxiosRequestConfig
      | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/auth/login") &&
      !originalRequest.url?.includes("/auth/refresh") &&
      !originalRequest.url?.includes("/auth/logout")
    ) {
      originalRequest._retry = true;
      try {
        const newToken = await silentRefresh();
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
        }
        return apiClient(originalRequest);
      } catch (refreshError) {
        clearAccessToken();
        clearLegacyLocalStorageTokens();
        markAuthReady();
        externalLogoutHandler?.();
        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);
