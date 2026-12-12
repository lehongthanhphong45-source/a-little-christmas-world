// Typed API helpers for rooms/chat/homes — mirrors the FastAPI routers.

import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import type {
  AvatarT,
  CatalogItemT,
  ChatMessageT,
  HomeLayoutT,
  PlacedItemT,
  RoomDetailT,
  RoomSummaryT,
} from "@/lib/types";

export interface JoinResponseT {
  status: "member" | "pending" | "already";
  room: RoomDetailT;
}

export interface JoinRequestT {
  player_id: string;
  nickname: string;
  avatar: AvatarT;
  requested_at: string | null;
}

export const fetchRooms = () => apiGet<{ rooms: RoomSummaryT[] }>("/rooms");
export const fetchRoom = (code: string) => apiGet<RoomDetailT>(`/rooms/${encodeURIComponent(code)}`);
export const joinRoom = (code: string, inviteCode?: string) =>
  apiPost<JoinResponseT>(`/rooms/${encodeURIComponent(code)}/join`, { invite_code: inviteCode ?? null });
export const createRoom = (body: { name: string; description: string; access: "open" | "invite"; invite_code?: string }) =>
  apiPost<RoomDetailT>("/rooms", body);
export const fetchRequests = (code: string) =>
  apiGet<{ requests: JoinRequestT[] }>(`/rooms/${encodeURIComponent(code)}/requests`);
export const approveRequest = (code: string, playerId: string) =>
  apiPost<{ ok: boolean; room: RoomDetailT }>(`/rooms/${encodeURIComponent(code)}/requests/${playerId}/approve`);
export const rejectRequest = (code: string, playerId: string) =>
  apiPost<{ ok: boolean; room: RoomDetailT }>(`/rooms/${encodeURIComponent(code)}/requests/${playerId}/reject`);
export const removeMember = (code: string, playerId: string) =>
  apiPost<{ ok: boolean; room: RoomDetailT }>(`/rooms/${encodeURIComponent(code)}/members/${playerId}/remove`);
export const banMember = (code: string, playerId: string) =>
  apiPost<{ ok: boolean; room: RoomDetailT }>(`/rooms/${encodeURIComponent(code)}/block/${playerId}`);
export const fetchMessages = (code: string, limit = 60) =>
  apiGet<{ messages: ChatMessageT[] }>(`/rooms/${encodeURIComponent(code)}/messages?limit=${limit}`);
export const deleteMessage = (code: string, id: string) =>
  apiPost<{ ok: boolean }>(`/rooms/${encodeURIComponent(code)}/messages/${id}/delete`);
export const fetchHomes = (code: string) =>
  apiGet<{ homes: Record<string, HomeLayoutT> }>(`/rooms/${encodeURIComponent(code)}/homes`);
export const fetchCatalog = () => apiGet<{ items: CatalogItemT[] }>("/catalog");
export const saveLayout = (code: string, items: PlacedItemT[]) =>
  apiPut<{ layout: HomeLayoutT }>(`/rooms/${encodeURIComponent(code)}/homes/me`, { items });
