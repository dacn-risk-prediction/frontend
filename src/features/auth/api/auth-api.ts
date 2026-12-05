import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apiClient,
  authClient,
  logoutAllSessions,
  logoutSession,
  markAuthReady,
} from "@/lib/api-client";
import { setAccessToken, useAccessToken } from "@/lib/token-store";
import type { AuthUser, LoginCredentialsDTO, TokenResponseDTO } from "../types";

export const AUTH_QUERY_KEY = ["auth-user"] as const;

export const getCurrentUser = async (): Promise<AuthUser> => {
  const response = await apiClient.get<AuthUser>("/users/me");
  const data = response.data;
  return {
    ...data,
    full_name: data.name || data.full_name || data.email,
    is_active: data.is_active ?? true,
  };
};

export const loginWithPassword = async (
  data: LoginCredentialsDTO,
): Promise<TokenResponseDTO> => {
  const response = await authClient.post<TokenResponseDTO>("/login", data);
  const tokens = response.data;
  setAccessToken(tokens.access_token);
  markAuthReady();
  return tokens;
};

export const useAuthUser = () => {
  const accessToken = useAccessToken();
  return useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: getCurrentUser,
    enabled: Boolean(accessToken),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
};

export const useLogin = () => {
  return useMutation({
    mutationFn: loginWithPassword,
  });
};

export const useLogout = () => {
  const queryClient = useQueryClient();
  return async () => {
    await logoutSession();
    queryClient.setQueryData(AUTH_QUERY_KEY, null);
    queryClient.clear();
    window.location.href = "/login";
  };
};

export const useLogoutAll = () => {
  const queryClient = useQueryClient();
  return async () => {
    await logoutAllSessions();
    queryClient.setQueryData(AUTH_QUERY_KEY, null);
    queryClient.clear();
    window.location.href = "/login";
  };
};
