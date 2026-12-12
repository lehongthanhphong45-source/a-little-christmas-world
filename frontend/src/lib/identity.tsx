import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import type { AvatarT, PlayerT } from "@/lib/types";

// Guest identity rides an httpOnly cookie set by the backend — no token handling here.

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return await apiGet<PlayerT>("/players/me");
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 60_000,
    retry: false,
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { nickname: string; avatar: AvatarT; pin?: string }) =>
      apiPost<PlayerT>("/players", body),
    onSuccess: (player) => qc.setQueryData(["me"], player),
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { nickname: string; pin: string }) =>
      apiPost<PlayerT>("/players/login", body),
    onSuccess: (player) => qc.setQueryData(["me"], player),
  });
}

export function useUpdateAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { body_color?: string; hat?: string }) =>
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

/** Extract a friendly Vietnamese message from an ApiError body. */
export function apiMessage(err: unknown): string {
  if (err instanceof ApiError) {
    const detail = (err.body as { detail?: unknown } | null)?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      const first = detail.find((d) => typeof (d as { msg?: string }).msg === "string");
      if (first) return (first as { msg: string }).msg;
    }
    if (err.status === 401) return "Bạn chưa có nhân vật. Hãy tạo nhân vật nhé!";
    if (err.status >= 500) return "Máy chủ đang bận, thử lại sau nhé!";
  }
  return "Có lỗi xảy ra, thử lại nhé!";
}

export function useBlocks(open: boolean) {
  return useQuery({
    queryKey: ["blocks"],
    queryFn: () => apiGet<{ blocks: { player_id: string; nickname: string }[] }>("/blocks"),
    enabled: open,
  });
}

export function useBlockMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["blocks"] });
  const block = useMutation({
    mutationFn: (playerId: string) => apiPost<{ ok: boolean }>(`/blocks/${playerId}`),
    onSuccess: invalidate,
  });
  const unblock = useMutation({
    mutationFn: (playerId: string) => apiDelete<{ ok: boolean }>(`/blocks/${playerId}`),
    onSuccess: invalidate,
  });
  return { block, unblock };
}
