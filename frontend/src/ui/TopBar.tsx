// Top HUD bar: room identity, live connection, online count, quality selector,
// player-list toggle and owner approval badge.

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Users, BadgeCheck } from "lucide-react";
import type { QualityTier } from "@/game/quality";
import type { RoomDetailT } from "@/lib/types";

interface Props {
  room: RoomDetailT;
  connected: boolean;
  onlineCount: number;
  quality: "auto" | QualityTier;
  onQuality: (v: "auto" | QualityTier) => void;
  onOpenPlayers: () => void;
  onBack: () => void;
}

const QUALITY_LABELS: Record<string, string> = {
  auto: "Tự động",
  low: "Tiết kiệm (máy yếu)",
  medium: "Vừa",
  high: "Rực rỡ",
};

export default function TopBar({ room, connected, onlineCount, quality, onQuality, onOpenPlayers, onBack }: Props) {
  return (
    <div className="pointer-events-auto flex w-full items-center gap-2 px-3 py-2">
      <Button variant="ghost" size="icon" data-testid="btn-back-lobby" onClick={onBack} aria-label="Về sảnh làng" className="hud-glass shrink-0">
        <ArrowLeft className="h-4 w-4" />
      </Button>
      <div className="hud-glass flex min-w-0 items-center gap-2 rounded-xl px-3 py-1.5">
        <span data-testid="topbar-room-name" className="truncate text-sm font-semibold text-white">{room.name}</span>
        <span className="shrink-0 rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-200">
          #{room.code}
        </span>
        <span className="hidden shrink-0 items-center gap-1 text-xs text-slate-300 sm:flex">
          <span className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-400" : "bg-red-400"}`} />
          {connected ? "Trực tuyến" : "Đang kết nối lại…"}
        </span>
        <span data-testid="topbar-online-count" className="flex shrink-0 items-center gap-1 text-xs text-emerald-300">
          <Users className="h-3.5 w-3.5" />
          {onlineCount}
        </span>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {room.my_role === "owner" && room.pending_count > 0 && (
          <span data-testid="topbar-pending-badge" className="hud-glass flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-amber-300">
            <BadgeCheck className="h-3.5 w-3.5" />
            {room.pending_count} lời xin chờ duyệt
          </span>
        )}
        <Select value={quality} onValueChange={(v) => onQuality(v as "auto" | QualityTier)}>
          <SelectTrigger size="sm" data-testid="quality-select" className="hud-glass w-10 border-amber-400/20 sm:w-36" aria-label="Chất lượng đồ họa">
            <SelectValue>{QUALITY_LABELS[quality]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {Object.entries(QUALITY_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="ghost" size="sm" data-testid="btn-open-players" onClick={onOpenPlayers} className="hud-glass shrink-0 text-white">
          <Users className="h-4 w-4" />
          <span className="hidden sm:inline">Người chơi</span>
        </Button>
      </div>
    </div>
  );
}
