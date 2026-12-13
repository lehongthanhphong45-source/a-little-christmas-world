// The 3D world screen: full-viewport canvas + HUD. Glues the engine
// (VillageGame), the live channel (NetClient) and the REST data layer.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Eraser, MessageCircle, Palette } from "lucide-react";
import ChatBox from "@/components/game/ChatBox";
import DecorationTray from "@/components/game/DecorationTray";
import MobileControls from "@/components/game/MobileControls";
import OwnerPanel from "@/components/game/OwnerPanel";
import PlayerListPanel from "@/components/game/PlayerListPanel";
import TopBar from "@/components/game/TopBar";
import { NetClient } from "@/game/net";
import { VillageGame, type PromptInfo } from "@/game/village";
import { loadQualitySetting, resolveQuality, saveQualitySetting, type QualityTier } from "@/game/quality";
import { apiMessage, useMe } from "@/lib/identity";
import {
  banMember, deleteMessage, fetchHomes, fetchMessages, fetchRoom, joinRoom, removeMember, saveLayout,
} from "@/lib/gameApi";
import type { ChatMessageT, PlacedItemT, ServerEvent } from "@/lib/types";

export default function GameWorld() {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: me, isPending: meLoading } = useMe();

  const roomQuery = useQuery({
    queryKey: ["room", code],
    queryFn: () => fetchRoom(code),
    refetchInterval: (query) => (query.state.data?.my_role === "owner" ? 8000 : 20000),
    enabled: !!me,
    retry: false,
  });
  const room = roomQuery.data;
  const isMember = room?.my_role === "owner" || room?.my_role === "member";
  const isOwner = room?.my_role === "owner";

  const homesQuery = useQuery({
    queryKey: ["homes", code],
    queryFn: () => fetchHomes(code),
    enabled: !!isMember,
    refetchInterval: 30000,
  });
  const catalogQuery = useQuery({ queryKey: ["catalog"], queryFn: () => import("@/lib/gameApi").then((m) => m.fetchCatalog()), enabled: !!isMember });
  const msgQuery = useQuery({
    queryKey: ["messages", code],
    queryFn: () => fetchMessages(code),
    enabled: !!isMember,
  });
  const blocksQuery = useQuery({
    queryKey: ["blocks"],
    queryFn: () => import("@/lib/api").then((m) => m.apiGet<{ blocks: { player_id: string; nickname: string }[] }>("/blocks")),
    enabled: !!isMember,
  });

  const [liveMessages, setLiveMessages] = useState<ChatMessageT[]>([]);

const allMessages = useMemo(() => {
  const merged = new Map<string, ChatMessageT>();

  for (const message of msgQuery.data?.messages ?? []) {
    merged.set(message.id, message);
  }

  for (const message of liveMessages) {
    merged.set(message.id, message);
  }

  return Array.from(merged.values()).sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  ).slice(-120);
}, [msgQuery.data, liveMessages]);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [connected, setConnected] = useState(false);
  const [prompt, setPrompt] = useState<PromptInfo | null>(null);
  const [area, setArea] = useState("village");
  const [chatOpen, setChatOpen] = useState(false);
  const [playersOpen, setPlayersOpen] = useState(false);
  const [ownerPanelOpen, setOwnerPanelOpen] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [placing, setPlacing] = useState<string | null>(null);
  const [deleteMode, setDeleteMode] = useState(false);
  const [draftItems, setDraftItems] = useState<PlacedItemT[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [quality, setQuality] = useState<"auto" | QualityTier>(() => loadQualitySetting());
  const [pointerLocked, setPointerLocked] = useState(false);

  const isTouch = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches,
    []
  );

  const myMember = room?.members.find((m) => m.player_id === me?.id);
  const myLayout: PlacedItemT[] = useMemo(() => {
    if (draftItems) return draftItems;
    const fromServer = me ? homesQuery.data?.homes[me.id]?.items : undefined;
    return fromServer ?? [];
  }, [draftItems, homesQuery.data, me]);
  const inMyHouse = area === `house:${me?.id}`;
  const showGame = !!me && !!room && isMember;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<VillageGame | null>(null);
  const netRef = useRef<NetClient | null>(null);
  const handlers = useRef({
    onPrompt: (p: PromptInfo | null) => setPrompt(p),
    onPlace: (_item: { item_id: string; x: number; z: number; area: "interior" | "exterior" }) => {},
    onRemove: (_index: number) => {},
    onRotate: (_index: number, _rotY: number) => {},
    onAreaChange: (_area: string) => {},
  });

  // ---- live event handlers (kept fresh via a ref) ----
  handlers.current = {
    onPrompt: (p) => setPrompt(p),
    onAreaChange: (a) => {
      setArea(a);
      setPlacing(null);
      setDeleteMode(false);
      if (a === `house:${me?.id}`) {
        setTrayOpen(true);
        toast("Bạn đang trong nhà mình — chọn đồ rồi chạm vào vị trí để trang trí!", { duration: 4000 });
      }
    },
    onPlace: (item) => {
      if (!me) return;
      const next = [...myLayout, { ...item, rot_y: 0 }];
      setDraftItems(next);
      setDirty(true);
      gameRef.current?.setLayouts(buildLayoutMap(homesQuery.data?.homes, me.id, next));
      gameRef.current?.setSelected(next.length - 1);
    },
    onRemove: (index) => {
      if (!me) return;
      const next = myLayout.filter((_, i) => i !== index);
      setDraftItems(next);
      setDirty(true);
      gameRef.current?.setLayouts(buildLayoutMap(homesQuery.data?.homes, me.id, next));
      gameRef.current?.setSelected(null);
    },
    onRotate: (index, rotY) => {
      if (!me) return;
      const next = myLayout.map((it, i) => (i === index ? { ...it, rot_y: rotY } : it));
      setDraftItems(next);
      setDirty(true);
    },
  };

  // ---- engine lifecycle ----
  useEffect(() => {
    if (!showGame || !canvasRef.current || !me) return;
    const game = new VillageGame(canvasRef.current, {
      quality: resolveQuality(loadQualitySetting()),
      isTouch,
      callbacks: {
        onPrompt: (p) => handlers.current.onPrompt(p),
        onPlace: (item) => handlers.current.onPlace(item),
        onRemove: (index) => handlers.current.onRemove(index),
        onRotate: (index, rotY) => handlers.current.onRotate(index, rotY),
        onMove: (m) => netRef.current?.sendMove(m),
        onAreaChange: (a) => handlers.current.onAreaChange(a),
      },
    });
    gameRef.current = game;
    return () => {
      game.dispose();
      gameRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showGame, isTouch, me?.id]);

  // ---- data → engine sync ----
  useEffect(() => {
    if (me) gameRef.current?.setMe({ id: me.id, nickname: me.nickname, avatar: me.avatar });
  }, [me]);
  useEffect(() => {
    if (room) gameRef.current?.setHouses(room.members);
  }, [room]);
  useEffect(() => {
    gameRef.current?.setMyHouse(me?.id ?? null);
  }, [me?.id]);
  useEffect(() => {
    if (homesQuery.data && me) {
      gameRef.current?.setLayouts(buildLayoutMap(homesQuery.data.homes, me.id, draftItems));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homesQuery.data, draftItems, me?.id]);
  useEffect(() => {
    gameRef.current?.setQuality(resolveQuality(quality));
    saveQualitySetting(quality);
  }, [quality]);
  useEffect(() => {
    const onLockChange = () => setPointerLocked(document.pointerLockElement === canvasRef.current);
    document.addEventListener("pointerlockchange", onLockChange);
    return () => document.removeEventListener("pointerlockchange", onLockChange);
  }, []);

  // ---- websocket lifecycle ----
  useEffect(() => {
    if (!me || !isMember) return;
    const net = new NetClient(code, {
      onStateChange: setConnected,
      onEvent: (ev: ServerEvent) => {
        switch (ev.type) {
          case "init": {
            setOnlineIds(new Set([ev.me.id, ...ev.players.map((p) => p.id)]));
            ev.players.forEach((p) => gameRef.current?.upsertRemote(p));
            break;
          }
          case "player_joined": {
            gameRef.current?.upsertRemote(ev.player);
            setOnlineIds((prev) => new Set([...prev, ev.player.id]));
            if (ev.player.id !== me.id) toast(`${ev.player.nickname} vừa vào làng!`);
            break;
          }
          case "player_left": {
            gameRef.current?.removeRemote(ev.id);
            setOnlineIds((prev) => {
              const next = new Set(prev);
              next.delete(ev.id);
              return next;
            });
            break;
          }
          case "move":
            gameRef.current?.moveRemote(ev);
            break;
          case "chat": {
            setLiveMessages((prev) => [...prev, ev.message].slice(-120));
            if (ev.filtered && ev.message.player_id === me.id) {
              toast.info("Tin nhắn của bạn có từ không phù hợp nên đã được lọc.");
            }
            break;
          }
          case "chat_deleted": {
  setLiveMessages((prev) =>
    prev.map((m) => (m.id === ev.id ? { ...m, deleted: true, text: "" } : m))
  );

  qc.setQueryData<{ messages: ChatMessageT[] }>(
    ["messages", code],
    (old) => old
      ? {
          ...old,
          messages: old.messages.map((m) =>
            m.id === ev.id ? { ...m, deleted: true, text: "" } : m
          ),
        }
      : old
  );

  break;
}
          case "error":
            toast.warning(ev.message);
            break;
          case "join_request":
            if (isOwner) {
              toast(`${ev.player.nickname} xin vào phòng #${ev.room_code}!`);
              qc.invalidateQueries({ queryKey: ["room", ev.room_code] });
            }
            break;
          case "join_approved":
            toast.success(`Bạn đã được duyệt vào ${ev.room_name}!`);
            qc.invalidateQueries({ queryKey: ["room", ev.room_code] });
            break;
          case "removed":
            toast.error("Bạn đã bị chủ phòng mời ra khỏi phòng.");
            qc.invalidateQueries({ queryKey: ["rooms"] });
            navigate("/");
            break;
          default:
            break;
        }
      },
    });
    netRef.current = net;
    net.connect();
    return () => {
      net.close();
      netRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, me?.id, isMember]);

  // ---- non-member states ----
  if (meLoading) {
    return <div className="flex h-dvh items-center justify-center bg-background text-slate-300">Đang mở làng…</div>;
  }
  if (!me) {
    return <NeedIdentity />;
  }
  if (roomQuery.isError) {
    const status = roomQuery.error instanceof Error && "status" in roomQuery.error ? undefined : undefined;
    return (
      <CenterCard title="Không tìm thấy phòng" note="Mã phòng chưa đúng hoặc phòng đã bị dọn.">
        <Button data-testid="btn-back-after-error" onClick={() => navigate("/")}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Về sảnh làng
        </Button>
      </CenterCard>
    );
    void status;
  }
  if (room && room.my_role === "pending") {
    return (
      <CenterCard title={`Đang chờ chủ phòng duyệt…`} note={`Phòng #${room.code} là phòng riêng. Bạn đã gửi mã mời đúng — hãy đợi chủ phòng ${room.owner_nickname ?? ""} duyệt nhé!`}>
        <Button variant="secondary" data-testid="btn-back-while-waiting" onClick={() => navigate("/")}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Về sảnh làng
        </Button>
      </CenterCard>
    );
  }
  if (room && !isMember) {
    return <JoinGate code={code} access={room.access} />;
  }

  // ---- member: the game ----
  const blockedIds = new Set((blocksQuery.data?.blocks ?? []).map((b) => b.player_id));
  const interactLabel = prompt
    ? prompt.kind === "enter"
      ? prompt.playerId === me.id
        ? "Vào nhà mình"
        : `Vào nhà ${prompt.nickname}`
      : "Ra ngoài"
    : null;

  const doSave = async () => {
    if (!me) return;
    setSaving(true);
    try {
      await saveLayout(code, myLayout);
      setDraftItems(null);
      setDirty(false);
      setPlacing(null);
      setDeleteMode(false);
      qc.invalidateQueries({ queryKey: ["homes", code] });
      toast.success("Đã lưu bố trí nhà — thoát game vẫn còn nhé!");
    } catch (err) {
      toast.error(apiMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-background" data-testid="game-world">
      <canvas ref={canvasRef} data-testid="game-canvas" className="absolute inset-0 h-full w-full touch-none" />

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col">
        <TopBar
          room={room!}
          connected={connected}
          onlineCount={onlineIds.size}
          quality={quality}
          onQuality={setQuality}
          onOpenPlayers={() => setPlayersOpen((v) => !v)}
          onBack={() => navigate("/")}
        />
      </div>

      {/* owner panel */}
      {ownerPanelOpen && (
        <div className="pointer-events-none absolute right-3 top-16 z-30 flex justify-end">
          <OwnerPanel code={code} onClose={() => setOwnerPanelOpen(false)} />
        </div>
      )}

      {/* player list */}
      {playersOpen && (
        <div className="pointer-events-none absolute right-3 top-16 z-30 flex justify-end">
          <PlayerListPanel
            members={room!.members}
            onlineIds={onlineIds}
            meId={me.id}
            isOwner={!!isOwner}
            blockedIds={blockedIds}
            onBlock={(pid) => {
              import("@/lib/api").then((m) => m.apiPost(`/blocks/${pid}`)).then(() => {
                qc.invalidateQueries({ queryKey: ["blocks"] });
                netRef.current?.refreshBlocks();
                toast.success("Đã chặn chat người này.");
              });
            }}
            onUnblock={(pid) => {
              import("@/lib/api").then((m) => m.apiDelete(`/blocks/${pid}`)).then(() => {
                qc.invalidateQueries({ queryKey: ["blocks"] });
                netRef.current?.refreshBlocks();
                toast("Đã bỏ chặn chat.");
              });
            }}
            onRemove={(pid) => {
              removeMember(code, pid).then(() => {
                toast.success("Đã mời thành viên ra khỏi phòng.");
                qc.invalidateQueries({ queryKey: ["room", code] });
              });
            }}
            onBan={(pid) => {
              banMember(code, pid).then(() => {
                toast.success("Đã chặn thành viên vào phòng này.");
                qc.invalidateQueries({ queryKey: ["room", code] });
              });
            }}
            onClose={() => setPlayersOpen(false)}
          />
        </div>
      )}

      {/* chat (desktop: docked right, mobile: toggled) */}
      <div className={`pointer-events-none absolute z-30 ${isTouch ? "inset-x-3 bottom-24" : "bottom-4 right-3"} flex justify-end`}>
        {(chatOpen || !isTouch) && (
          <ChatBox
           messages={allMessages}
            me={me}
            isOwner={!!isOwner}
            connected={connected}
            blockedIds={blockedIds}
            onSend={(t) => netRef.current?.sendChat(t)}
            onDelete={(id) => deleteMessage(code, id).catch((err) => toast.error(apiMessage(err)))}
            onBlock={(pid) => {
              import("@/lib/api").then((m) => m.apiPost(`/blocks/${pid}`)).then(() => {
                qc.invalidateQueries({ queryKey: ["blocks"] });
                netRef.current?.refreshBlocks();
                toast.success("Đã chặn chat người này.");
              });
            }}
            onClose={() => setChatOpen(false)}
          />
        )}
      </div>

      {/* interact prompt */}
      {prompt && (
        <div data-testid="interact-prompt" className="hud-glass pointer-events-none absolute bottom-28 left-1/2 z-20 -translate-x-1/2 rounded-full px-4 py-2 text-sm font-semibold text-white">
          {isTouch ? interactLabel : `Nhấn E — ${interactLabel?.toLowerCase()}`}
        </div>
      )}

      {/* desktop hints */}
      {!isTouch && area === "village" && !placing && !deleteMode && !pointerLocked && (
        <div className="hud-glass pointer-events-none absolute bottom-6 left-1/2 z-20 -translate-x-1/2 rounded-full px-4 py-2 text-xs text-white" data-testid="desktop-hint">
          Nhấp vào khung cảnh để điều khiển camera · WASD di chuyển · Shift chạy · Space nhảy · E tương tác
        </div>
      )}

      {/* inside-house controls */}
      {area !== "village" && (
        <Button
          data-testid="btn-exit-house"
          className="absolute left-1/2 top-16 z-20 -translate-x-1/2"
          variant="secondary"
          onClick={() => gameRef.current?.exitToVillage()}
        >
          Ra ngoài
        </Button>
      )}

      {/* decoration tray toggle + tray */}
      {inMyHouse && !trayOpen && (
        <Button
          data-testid="btn-open-tray"
          className="absolute bottom-6 left-1/2 z-20 -translate-x-1/2"
          onClick={() => setTrayOpen(true)}
        >
          <Palette className="mr-1 h-4 w-4" /> Trang trí nhà
        </Button>
      )}
      {inMyHouse && trayOpen && (
        <div className="absolute inset-x-0 bottom-0 z-30 flex justify-center px-2 pb-2">
          <div className="w-full max-w-3xl">
            <DecorationTray
              catalog={catalogQuery.data?.items ?? []}
              placing={placing}
              deleteMode={deleteMode}
              saving={saving}
              dirty={dirty}
              onPick={(itemId) => {
                setPlacing(itemId);
                setDeleteMode(false);
                gameRef.current?.setPlacing(itemId);
              }}
              onToggleDelete={() => {
                const next = !deleteMode;
                setDeleteMode(next);
                setPlacing(null);
                gameRef.current?.setDeleteMode(next);
              }}
              onRotate={() => gameRef.current?.rotateSelected(Math.PI / 4)}
              onSave={doSave}
              onClose={() => setTrayOpen(false)}
            />
          </div>
        </div>
      )}

      {/* mobile controls + chat toggle */}
      {isTouch && (
        <>
          <MobileControls lookEnabled={!placing && !deleteMode} interactLabel={interactLabel} onUseItem={() => {}} />
          {!chatOpen && (
            <button
              data-testid="btn-open-chat"
              className="hud-glass absolute right-4 top-1/2 z-20 h-14 w-14 rounded-full text-white"
              onClick={() => setChatOpen(true)}
              aria-label="Mở khung trò chuyện"
            >
              <MessageCircle className="mx-auto h-6 w-6" />
            </button>
          )}
        </>
      )}

      {/* owner quick access to approvals */}
      {isOwner && !ownerPanelOpen && (room!.pending_count ?? 0) > 0 && (
        <Button
          data-testid="btn-open-owner-panel"
          className="absolute right-3 top-16 z-20 border border-amber-400/40 bg-amber-400/20 text-amber-100"
          variant="ghost"
          onClick={() => setOwnerPanelOpen(true)}
        >
          <Eraser className="hidden" />
          {room!.pending_count} lời xin chờ duyệt
        </Button>
      )}
    </div>
  );
}

function buildLayoutMap(
  homes: Record<string, { items: PlacedItemT[] }> | undefined,
  meId: string,
  draft: PlacedItemT[] | null
): Record<string, PlacedItemT[]> {
  const map: Record<string, PlacedItemT[]> = {};
  if (homes) for (const [pid, layout] of Object.entries(homes)) map[pid] = layout.items ?? [];
  if (meId) map[meId] = draft ?? map[meId] ?? [];
  return map;
}

function CenterCard({ title, note, children }: { title: string; note: string; children?: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-background px-6 text-center">
      <h1 className="font-heading text-3xl text-white">{title}</h1>
      <p className="max-w-md text-slate-300">{note}</p>
      {children}
    </div>
  );
}

function NeedIdentity() {
  const navigate = useNavigate();
  return (
    <CenterCard title="Bạn chưa có nhân vật" note="Tạo nhân vật nhanh (tên + màu áo) rồi quay lại đây để vào làng cùng mọi người.">
      <Button data-testid="btn-go-identity" onClick={() => navigate("/")}>
        Tạo nhân vật ngay
      </Button>
    </CenterCard>
  );
}

function JoinGate({ code, access }: { code: string; access: "open" | "invite" }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [inviteCode, setInviteCode] = useState("");
  const join = useMutation({
    mutationFn: () => joinRoom(code, inviteCode || undefined),
    onSuccess: (res) => {
      qc.setQueryData(["room", code], res.room);
      qc.invalidateQueries({ queryKey: ["rooms"] });
      if (res.status === "member") toast.success("Đã vào phòng!");
      else toast("Đã gửi lời xin — chờ chủ phòng duyệt nhé!");
    },
    onError: (err) => toast.error(apiMessage(err)),
  });
  return (
    <CenterCard
      title={access === "open" ? `Phòng #${code} mở cho tất cả` : `Phòng #${code} là phòng riêng`}
      note={access === "open" ? "Chỉ cần một cú nhấp là vào được làng." : "Cần mã mời từ chủ phòng, sau đó chủ phòng sẽ duyệt lời xin của bạn."}
    >
      {access === "invite" && (
        <Input
          data-testid="input-gate-invite-code"
          value={inviteCode}
          onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
          placeholder="Mã mời"
          className="w-48 bg-white/10 font-mono text-white uppercase"
        />
      )}
      <Button
        data-testid="btn-gate-join"
        disabled={join.isPending}
        onClick={() => join.mutate()}
      >
        {join.isPending ? "Đang xử lý…" : access === "open" ? "Vào ngay" : "Gửi lời xin"}
      </Button>
      <Button variant="ghost" data-testid="btn-gate-back" onClick={() => navigate("/")}>
        Về sảnh làng
      </Button>
    </CenterCard>
  );
}
