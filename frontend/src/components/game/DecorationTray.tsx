// Decoration drawer: the complete FREE catalog (no prices, no currency — by
// design). Pick an item, tap a spot in your house to place it; rotate, delete
// and save the layout (persisted in MongoDB).

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Save, RotateCw, Eraser, X, TreePine, Gift, Lamp, Fence, CandyCane, Armchair, Mailbox, BedDouble, Table, Sofa, Circle, Flame, LampDesk, BookOpen, Cookie, Snowflake } from "lucide-react";
import type { CatalogItemT } from "@/lib/types";

interface Props {
  catalog: CatalogItemT[];
  placing: string | null;
  deleteMode: boolean;
  saving: boolean;
  dirty: boolean;
  onPick: (itemId: string | null) => void;
  onToggleDelete: () => void;
  onRotate: () => void;
  onSave: () => void;
  onClose: () => void;
}

const ITEM_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  tree_big: TreePine, snowman: Snowflake, gift: Gift, lamp_post: Lamp,
  fence: Fence, candy: CandyCane, bench: Armchair, mailbox: Mailbox,
  bed: BedDouble, table: Table, chair: Armchair, sofa: Sofa, rug: Circle,
  fireplace: Flame, floor_lamp: LampDesk, bookshelf: BookOpen,
  tree_small: TreePine, gingerbread: Cookie, unknown: Snowflake,
};

export default function DecorationTray({ catalog, placing, deleteMode, saving, dirty, onPick, onToggleDelete, onRotate, onSave, onClose }: Props) {
  const [tab, setTab] = useState<"interior" | "exterior">("interior");
  const items = catalog.filter((c) => c.category === tab);

  return (
    <div data-testid="decoration-tray" className="hud-glass pointer-events-auto w-full rounded-t-2xl px-3 pb-3 pt-2 sm:rounded-2xl">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm font-semibold text-white">Trang trí nhà — hoàn toàn miễn phí</span>
        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">0₫</span>
        <Button variant="ghost" size="icon-xs" className="ml-auto" data-testid="btn-close-tray" onClick={onClose} aria-label="Đóng khung trang trí">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="mb-2 flex gap-1.5">
        {(["interior", "exterior"] as const).map((t) => (
          <button
            key={t}
            data-testid={`tab-${t}`}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${tab === t ? "bg-amber-400 text-slate-900" : "bg-white/10 text-slate-200"}`}
            onClick={() => setTab(t)}
          >
            {t === "interior" ? "Trong nhà" : "Sân nhà"}
          </button>
        ))}
        <div className="ml-auto flex gap-1.5">
          <Button variant="outline" size="sm" data-testid="btn-rotate-item" onClick={onRotate} title="Xoay món đang chọn">
            <RotateCw className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant={deleteMode ? "destructive" : "outline"}
            size="sm"
            data-testid="btn-toggle-delete"
            onClick={onToggleDelete}
            title="Chế độ xóa món đồ"
          >
            <Eraser className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" data-testid="btn-save-layout" onClick={onSave} disabled={saving}>
            <Save className="mr-1 h-3.5 w-3.5" />
            {saving ? "Đang lưu…" : dirty ? "Lưu bố trí •" : "Lưu bố trí"}
          </Button>
        </div>
      </div>

      <div className="slim-scroll flex gap-2 overflow-x-auto pb-1">
        {items.map((item) => (
          <button
            key={shapeToId(item)}
            data-testid={`item-card-${item.id}`}
            className={`flex w-20 shrink-0 flex-col items-center gap-1 rounded-xl border px-2 py-2 text-center ${
              placing === item.id ? "border-amber-400 bg-amber-400/20" : "border-white/10 bg-white/5 hover:border-amber-300/50"
            }`}
            onClick={() => onPick(placing === item.id ? null : item.id)}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-sky-400/30 to-emerald-500/30 text-emerald-200">
              <FreeItemIcon shape={item.shape} />
            </span>
            <span className="text-[11px] leading-tight text-white">{item.name}</span>
          </button>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-slate-300">
        {placing
          ? "Chạm vào vị trí trong nhà để đặt đồ. Chọn lại món để bỏ chọn."
          : deleteMode
            ? "Chế độ xóa: chạm vào món đồ muốn dọn đi."
            : "Mẹo: chọn món đồ phía trên, rồi chạm vào chỗ trống để đặt."}
      </p>
    </div>
  );
}

function FreeItemIcon({ shape }: { shape: string }) {
  const Icon = ITEM_ICONS[shape] ?? Snowflake;
  return <Icon className="h-4 w-4" />;
}
