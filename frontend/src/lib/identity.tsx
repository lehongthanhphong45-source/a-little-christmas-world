
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiGet, apiPatch, apiPost } from "@/lib/api";
import type { AvatarT, PlayerT } from "@/lib/types";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<PlayerT>("/players/me"),
    retry: false,
  });
}

export function useRegister() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (body: {
      nickname: string;
      avatar: AvatarT;
      password: string;
    }) => apiPost<PlayerT>("/players", body),
    onSuccess: (player) => qc.setQueryData(["me"], player),
  });
}

export function useLogin() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (body: { nickname: string; password: string }) =>
      apiPost<PlayerT>("/players/login", body),
    onSuccess: (player) => qc.setQueryData(["me"], player),
  });
}

export function useUpdateAvatar() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (body: Partial<AvatarT>) =>
      apiPatch<PlayerT>("/players/me", body),
    onSuccess: (player) => qc.setQueryData(["me"], player),
  });
}

export function useLogout() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: () => apiPost<{ ok: boolean }>("/players/logout"),
    onSuccess: () => {
      qc.setQueryData(["me"], null);
      qc.clear();
    },
  });
}

export function apiMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (typeof err.detail === "string") return err.detail;

    if (Array.isArray(err.detail)) {
      const first = err.detail[0] as { msg?: string } | undefined;
      if (first?.msg) return first.msg;
    }
    export function useChangePassword() {
  return useMutation({
    mutationFn: (body: {
      current_password: string;
      new_password: string;
    }) => apiPost<{ ok: boolean }>("/players/me/password", body),
  });
}
  }

  return "Có lỗi xảy ra. Vui lòng thử lại.";
}
