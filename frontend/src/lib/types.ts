// Hand-written mirrors of the backend Pydantic models (models/*.py) — nothing
// infers across the HTTP boundary, so keep this file in sync when models change.

export interface AvatarT {
  body_color: string;
  hat: string; // santa | beanie | elf
}

export interface PlayerT {
  id: string;
  nickname: string;
  avatar: AvatarT;
  has_password: boolean;
  created_at: string;
}

export interface MemberT {
  player_id: string;
  nickname: string;
  avatar: AvatarT;
  role: "owner" | "member" | "pending";
  online: boolean;
  house_index: number | null;
}

export interface RoomSummaryT {
  id: string;
  code: string;
  name: string;
  description: string;
  access: "open" | "invite";
  owner_nickname: string | null;
  member_count: number;
  online_count: number;
  my_role: string | null; // owner | member | pending | null
  created_at: string;
}

export interface RoomDetailT extends RoomSummaryT {
  members: MemberT[];
  pending_count: number;
  invite_code: string | null; // only exposed to the owner
}

export interface ChatMessageT {
  id: string;
  room_id: string;
  player_id: string;
  nickname: string;
  text: string;
  deleted: boolean;
  created_at: string;
}

export interface PlacedItemT {
  item_id: string;
  x: number;
  z: number;
  rot_y: number;
  area: "interior" | "exterior";
}

export interface HomeLayoutT {
  id: string;
  room_id: string;
  player_id: string;
  items: PlacedItemT[];
  updated_at: string | null;
}

export interface CatalogItemT {
  id: string;
  name: string;
  category: "interior" | "exterior";
  shape: string;
}

export interface BlockT {
  player_id: string;
  nickname: string;
}

// ---- WebSocket payloads (routers/ws.py) ----

export interface WsPlayerT {
  id: string;
  nickname: string;
  avatar: AvatarT;
  area: string; // "village" | "house:<player_id>"
}

export type ServerEvent =
  | { type: "init"; me: WsPlayerT; players: WsPlayerT[]; room: { code: string; name: string } }
  | { type: "player_joined"; player: WsPlayerT }
  | { type: "player_left"; id: string }
  | { type: "move"; id: string; x: number; z: number; ry: number; area: string; anim: string }
  | { type: "chat"; message: ChatMessageT; filtered: boolean }
  | { type: "chat_deleted"; id: string }
  | { type: "join_request"; room_code: string; room_name: string; player: { id: string; nickname: string; avatar: AvatarT } }
  | { type: "join_approved"; room_code: string; room_name: string }
  | { type: "removed"; room_code: string }
  | { type: "error"; message: string }
  | { type: "pong" };

export interface MoveMsgT {
  x: number;
  z: number;
  ry: number;
  area: string;
  anim: string;
}
