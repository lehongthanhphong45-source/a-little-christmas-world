// Player list: members of the room with live online status, role badges, house
// numbers, personal chat-block and owner moderation (remove / ban from room).

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Ban, Crown, Home, ShieldOff, UserMinus } from "lucide-react";
import type { MemberT } from "@/lib/types";

interface Props {
  members: MemberT[];
  onlineIds: Set<string>;
  meId: string;
  isOwner: boolean;
  blockedIds: Set<string>;
  onBlock: (playerId: string) => void;
  onUnblock: (playerId: string) => void;
  onRemove: (playerId: string) => void;
  onBan: (playerId: string) => void;
  onClose: () => void;
}

const ROLE_LABEL: Record<string, string> = { owner: "Chủ phòng", member: "Thành viên", pending: "Chờ duyệt" };

export default function PlayerListPanel({ members, onlineIds, meId, isOwner, blockedIds, onBlock, onUnblock, onRemove, onBan, onClose }: Props) {
  return (
    <div data-testid="player-list-panel" className="hud-glass pointer-events-auto flex max-h-[60vh] w-72 flex-col rounded-2xl">
      <div className="flex items-center justify-between border-b border-amber-400/20 px-3 py-2">
        <span className="text-sm font-semibold text-white">
          Người chơi ({onlineIds.size} trực tuyến)
        </span>
        <Button variant="ghost" size="xs" data-testid="btn-close-players" onClick={onClose}>
          Đóng
        </Button>
      </div>
      <div className="slim-scroll flex-1 space-y-1 overflow-y-auto p-2">
        {members.filter((m) => m.role !== "pending").map((m) => {
          const online = onlineIds.has(m.player_id) || onlineIds.has(m.nickname);
          const blocked = blockedIds.has(m.player_id);
          return (
            <div key={m.player_id} data-testid="player-row" className="rounded-lg px-2 py-1.5 hover:bg-white/5">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${online ? "bg-emerald-400" : "bg-slate-500"}`} />
                </span>
                <span className="h-3 w-3 rounded-sm border border-white/30" style={{ background: m.avatar?.body_color ?? "#C81E1E" }} />
                <span className="truncate text-sm font-medium text-white">{m.nickname}</span>
                {m.role === "owner" && <Crown className="h-3.5 w-3.5 text-amber-300" />}
                <Badge variant={m.role === "owner" ? "default" : "secondary"} className="px-1.5 py-0 text-[10px]">
                  {ROLE_LABEL[m.role] ?? m.role}
                </Badge>
                {m.house_index !== null && (
                  <span className="ml-auto flex items-center gap-1 text-[11px] text-slate-300" title="Số nhà trong làng">
                    <Home className="h-3 w-3" />
                    {m.house_index + 1}
                  </span>
                )}
              </div>
              {m.player_id !== meId && (
                <div className="mt-1 flex gap-1.5 pl-6">
                  {blocked ? (
                    <Button variant="ghost" size="xs" data-testid={`btn-unblock-chat-${m.player_id}`} onClick={() => onUnblock(m.player_id)}>
                      <ShieldOff className="mr-1 h-3 w-3" /> Bỏ chặn chat
                    </Button>
                  ) : (
                    <Button variant="ghost" size="xs" data-testid={`btn-block-chat-${m.player_id}`} onClick={() => onBlock(m.player_id)}>
                      <Ban className="mr-1 h-3 w-3" /> Chặn chat
                    </Button>
                  )}
                  {isOwner && m.role === "member" && (
                    <>
                      <Button variant="ghost" size="xs" data-testid={`btn-remove-member-${m.player_id}`} onClick={() => onRemove(m.player_id)}>
                        <UserMinus className="mr-1 h-3 w-3" /> Mời ra
                      </Button>
                      <Button variant="ghost" size="xs" className="text-red-300" data-testid={`btn-ban-member-${m.player_id}`} onClick={() => onBan(m.player_id)}>
                        Chặn vào phòng
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
