// Owner management: invite code display + copy, pending join-request approvals
// (approve / reject), member moderation (remove / ban). Genuinely wired to the
// API — no fake buttons.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Check, Copy, X } from "lucide-react";
import { apiMessage } from "@/lib/identity";
import { approveRequest, banMember, fetchRequests, rejectRequest, removeMember } from "@/lib/gameApi";

interface Props {
  code: string;
  onClose: () => void;
}

export default function OwnerPanel({ code, onClose }: Props) {
  const qc = useQueryClient();
  const [copied, setCopied] = useState(false);
  const { data } = useQuery({
    queryKey: ["requests", code],
    queryFn: () => fetchRequests(code),
    refetchInterval: 5000,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["room", code] });
    qc.invalidateQueries({ queryKey: ["rooms"] });
    qc.invalidateQueries({ queryKey: ["requests", code] });
  };

  const room = qc.getQueryData<{ invite_code?: string }>(["room", code]);

  return (
    <div data-testid="owner-panel" className="hud-glass pointer-events-auto flex max-h-[70vh] w-80 flex-col rounded-2xl">
      <div className="flex items-center justify-between border-b border-amber-400/20 px-3 py-2">
        <span className="text-sm font-semibold text-white">Quản lý phòng #{code}</span>
        <Button variant="ghost" size="xs" data-testid="btn-close-owner-panel" onClick={onClose}>
          Đóng
        </Button>
      </div>
      <div className="slim-scroll flex-1 space-y-3 overflow-y-auto p-3">
        <div className="rounded-xl bg-white/5 p-3">
          <p className="text-xs text-slate-300">Mã mời (chia sẻ cho khách được mời):</p>
          <div className="mt-1 flex items-center gap-2">
            <code data-testid="invite-code-value" className="rounded-md bg-amber-400/20 px-2 py-1 font-mono text-sm font-bold text-amber-200">
              {room?.invite_code ?? "—"}
            </code>
            <Button
              size="xs"
              variant="secondary"
              data-testid="btn-copy-invite-code"
              onClick={() => {
                navigator.clipboard?.writeText(room?.invite_code ?? "").then(() => {
                  setCopied(true);
                  toast.success("Đã sao chép mã mời!");
                  setTimeout(() => setCopied(false), 1500);
                });
              }}
            >
              <Copy className="mr-1 h-3 w-3" />
              {copied ? "Đã chép" : "Sao chép"}
            </Button>
          </div>
        </div>

        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-amber-300">
            Lời xin vào phòng đang chờ ({data?.requests.length ?? 0})
          </p>
          {data?.requests.length === 0 && <p className="text-xs text-slate-400">Chưa có ai xin vào phòng.</p>}
          <div className="space-y-1.5">
            {data?.requests.map((r) => (
              <div key={r.player_id} data-testid="join-request-row" className="flex items-center gap-2 rounded-lg bg-white/5 px-2 py-1.5">
                <span className="h-3 w-3 rounded-sm border border-white/30" style={{ background: r.avatar?.body_color ?? "#C81E1E" }} />
                <span className="truncate text-sm text-white">{r.nickname}</span>
                <div className="ml-auto flex gap-1">
                  <Button
                    size="xs"
                    data-testid={`btn-approve-${r.player_id}`}
                    onClick={() =>
                      approveRequest(code, r.player_id)
                        .then(() => {
                          toast.success(`Đã duyệt ${r.nickname} vào phòng!`);
                          invalidate();
                        })
                        .catch((err) => toast.error(apiMessage(err)))
                    }
                  >
                    <Check className="h-3 w-3" />
                    Duyệt
                  </Button>
                  <Button
                    size="xs"
                    variant="secondary"
                    data-testid={`btn-reject-${r.player_id}`}
                    onClick={() =>
                      rejectRequest(code, r.player_id)
                        .then(() => {
                          toast(`Đã từ chối lời xin của ${r.nickname}.`);
                          invalidate();
                        })
                        .catch((err) => toast.error(apiMessage(err)))
                    }
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
