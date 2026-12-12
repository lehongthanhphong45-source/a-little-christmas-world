// Room board (right column of the Lobby): the two seeded rooms (0605 private
// for Phong, 10A7 open for the class), user-created rooms, room creation and
// join-by-invite-code flows with genuine access control.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { KeyRound, Lock, Plus, Settings2, Users } from "lucide-react";
import OwnerPanel from "@/components/game/OwnerPanel";
import { apiMessage, useMe } from "@/lib/identity";
import { createRoom, fetchRooms, joinRoom } from "@/lib/gameApi";
import type { RoomSummaryT } from "@/lib/types";

function RoomCard({ room, onOpenOwner }: { room: RoomSummaryT; onOpenOwner: (code: string) => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [askOpen, setAskOpen] = useState(false);
  const join = useMutation({
    mutationFn: (inviteCode?: string) => joinRoom(room.code, inviteCode),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["rooms"] });
      qc.setQueryData(["room", room.code], res.room);
      if (res.status === "member") {
        toast.success(`Đã vào ${room.name}!`);
        navigate(`/play/${room.code}`);
      } else {
        toast("Đã gửi lời xin! Chủ phòng sẽ duyệt sớm nhé.");
        setAskOpen(false);
      }
    },
    onError: (err) => toast.error(apiMessage(err)),
  });

  const isMember = room.my_role === "owner" || room.my_role === "member";

  return (
    <div data-testid={`room-card-${room.code}`} className="rounded-2xl border border-white/10 bg-white/5 p-4 transition-colors hover:border-amber-300/40">
      <div className="flex items-center gap-2">
        <h3 className="font-heading text-xl text-white">{room.name}</h3>
        <Badge variant={room.access === "open" ? "secondary" : "default"} className="shrink-0 gap-1">
          {room.access === "open" ? <Users className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
          {room.access === "open" ? "Mở cho tất cả" : "Riêng tư"}
        </Badge>
      </div>
      {room.description && <p className="mt-1 text-sm text-slate-300">{room.description}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-300">
        <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 font-mono font-bold text-amber-200">#{room.code}</span>
        {room.owner_nickname && <span>Chủ phòng: {room.owner_nickname}</span>}
        <span>{room.member_count} thành viên</span>
        <span data-testid={`room-online-${room.code}`} className="flex items-center gap-1 text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          {room.online_count} đang online
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {isMember ? (
          <Button data-testid={`btn-enter-room-${room.code}`} onClick={() => navigate(`/play/${room.code}`)}>
            Vào làng
          </Button>
        ) : room.my_role === "pending" ? (
          <Button variant="secondary" disabled data-testid={`btn-waiting-${room.code}`}>
            Đang chờ chủ phòng duyệt…
          </Button>
        ) : room.access === "open" ? (
          <Button data-testid={`btn-enter-room-${room.code}`} onClick={() => join.mutate()} disabled={join.isPending}>
            {join.isPending ? "Đang vào…" : "Vào ngay"}
          </Button>
        ) : (
          <Dialog open={askOpen} onOpenChange={setAskOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid={`btn-ask-invite-${room.code}`}>
                <KeyRound className="mr-1 h-4 w-4" /> Dùng mã mời
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-sm" data-testid={`invite-dialog-${room.code}`}>
              <DialogHeader>
                <DialogTitle>Nhập mã mời của phòng #{room.code}</DialogTitle>
              </DialogHeader>
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  join.mutate(code.trim().toUpperCase());
                }}
              >
                <Input
                  data-testid="input-invite-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="Ví dụ: NOEL0605"
                  className="bg-white/10 text-white uppercase"
                  required
                />
                <Button type="submit" className="w-full" data-testid="btn-submit-invite" disabled={join.isPending}>
                  {join.isPending ? "Đang gửi…" : "Gửi lời xin vào phòng"}
                </Button>
                <p className="text-xs text-slate-400">
                  Phòng riêng cần mã mời VÀ chủ phòng duyệt — để bảo vệ không gian riêng tư.
                </p>
              </form>
            </DialogContent>
          </Dialog>
        )}
        {room.my_role === "owner" && (
          <Button variant="ghost" data-testid={`btn-manage-${room.code}`} onClick={() => onOpenOwner(room.code)}>
            <Settings2 className="mr-1 h-4 w-4" /> Quản lý
          </Button>
        )}
      </div>
    </div>
  );
}

export default function RoomBoard() {
  const { data, isPending } = useQuery({
    queryKey: ["rooms"],
    queryFn: fetchRooms,
    refetchInterval: 8000,
  });
  const { data: me } = useMe();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [ownerRoom, setOwnerRoom] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newAccess, setNewAccess] = useState<"open" | "invite">("open");
  const [newInviteCode, setNewInviteCode] = useState("");

  const create = useMutation({
    mutationFn: () =>
      createRoom({ name: newName, description: "", access: newAccess, invite_code: newInviteCode || undefined }),
    onSuccess: (room) => {
      qc.invalidateQueries({ queryKey: ["rooms"] });
      toast.success(`Đã tạo phòng #${room.code}!`);
      setCreateOpen(false);
      navigate(`/play/${room.code}`);
    },
    onError: (err) => toast.error(apiMessage(err)),
  });

  const rooms = data?.rooms ?? [];

  return (
    <div className="space-y-4" data-testid="room-board">
      <div className="grid gap-3 sm:grid-cols-2">
        {isPending
          ? [0, 1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-white/5" />)
          : rooms.map((room) => <RoomCard key={room.code} room={room} onOpenOwner={setOwnerRoom} />)}
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
        <div className="min-w-40 flex-1">
          <Label htmlFor="join-code" className="text-slate-200">Vào phòng bằng mã phòng</Label>
          <Input
            id="join-code"
            data-testid="input-join-code"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Nhập mã phòng, ví dụ 0605"
            className="mt-1 bg-white/10 font-mono text-white uppercase"
            maxLength={12}
          />
        </div>
        <Button
          variant="secondary"
          data-testid="btn-join-by-code"
          onClick={() => {
            const target = joinCode.trim();
            if (!target) return;
            navigate(`/play/${target}`);
          }}
        >
          Vào phòng
        </Button>

        {me && (
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="btn-open-create-room">
                <Plus className="mr-1 h-4 w-4" /> Tạo phòng mới
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-sm" data-testid="create-room-dialog">
              <DialogHeader>
                <DialogTitle>Tạo phòng riêng cho nhóm của bạn</DialogTitle>
              </DialogHeader>
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  create.mutate();
                }}
              >
                <div>
                  <Label htmlFor="room-name" className="text-slate-200">Tên phòng</Label>
                  <Input
                    id="room-name"
                    data-testid="input-room-name"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ví dụ: Nhóm chơi bàn cờ"
                    maxLength={40}
                    className="bg-white/10 text-white"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="room-access" className="text-slate-200">Kiểu phòng</Label>
                  <div className="mt-1 flex gap-1.5">
                    <Button type="button" size="sm" variant={newAccess === "open" ? "default" : "secondary"} data-testid="select-access-open" onClick={() => setNewAccess("open")}>
                      Mở cho tất cả
                    </Button>
                    <Button type="button" size="sm" variant={newAccess === "invite" ? "default" : "secondary"} data-testid="select-access-invite" onClick={() => setNewAccess("invite")}>
                      Riêng (mã mời)
                    </Button>
                  </div>
                </div>
                {newAccess === "invite" && (
                  <div>
                    <Label htmlFor="room-invite-code" className="text-slate-200">Mã mời (tự chọn)</Label>
                    <Input
                      id="room-invite-code"
                      data-testid="input-room-invite-code"
                      value={newInviteCode}
                      onChange={(e) => setNewInviteCode(e.target.value.toUpperCase())}
                      placeholder="Để trống để tự sinh mã"
                      maxLength={12}
                      className="bg-white/10 font-mono text-white uppercase"
                    />
                  </div>
                )}
                <Button type="submit" className="w-full" data-testid="btn-create-room" disabled={create.isPending}>
                  {create.isPending ? "Đang tạo…" : "Tạo phòng"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {ownerRoom && <div className="flex justify-end">{<OwnerPanel code={ownerRoom} onClose={() => setOwnerRoom(null)} />}</div>}
    </div>
  );
}
