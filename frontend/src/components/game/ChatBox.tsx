// Chat panel: live room chat with safety controls — bad words are filtered
// server-side (shown as ***), players can block each other, and the room owner
// (or the message author) can delete any message.

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Ban, ShieldCheck, Send, Trash2 } from "lucide-react";
import type { ChatMessageT, PlayerT } from "@/lib/types";

interface Props {
  messages: ChatMessageT[];
  me: PlayerT;
  isOwner: boolean;
  connected: boolean;
  blockedIds: Set<string>;
  onSend: (text: string) => void;
  onDelete: (id: string) => void;
  onBlock: (playerId: string) => void;
  onClose: () => void;
}

function timeLabel(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function ChatBox({ messages, me, isOwner, connected, blockedIds, onSend, onDelete, onBlock, onClose }: Props) {
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length]);

  const submit = () => {
    const t = text.trim();
    if (!t || !connected) return;
    onSend(t);
    setText("");
  };

  return (
    <div data-testid="chat-panel" className="hud-glass pointer-events-auto flex max-h-[52vh] w-full flex-col rounded-2xl sm:w-80">
      <div className="flex items-center justify-between border-b border-amber-400/20 px-3 py-2">
        <span className="flex items-center gap-2 text-sm font-semibold text-white">
          Trò chuyện
          <span
            className={`inline-block h-2 w-2 rounded-full ${connected ? "bg-emerald-400" : "bg-red-400"}`}
            title={connected ? "Đã kết nối" : "Mất kết nối"}
          />
        </span>
        <Button variant="ghost" size="xs" data-testid="btn-close-chat" onClick={onClose}>
          Ẩn
        </Button>
      </div>
      <div ref={listRef} data-testid="chat-message-list" className="slim-scroll flex-1 space-y-2 overflow-y-auto px-3 py-2">
        {messages.length === 0 && (
          <p className="py-6 text-center text-sm text-slate-300">Chưa có tin nhắn nào — gửi lời chúc Giáng sinh nhé!</p>
        )}
        {messages.map((m) => {
          const mine = m.player_id === me.id;
          const blocked = blockedIds.has(m.player_id);
          return (
            <div key={m.id} data-testid="chat-message" className="group rounded-lg px-2 py-1 text-sm hover:bg-white/5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m.player_id === me.id ? "#FFD166" : "#64d2ff" }} />
                <span className="font-semibold text-amber-200">{mine ? "Bạn" : m.nickname}</span>
                <span className="text-[10px] text-slate-400">{timeLabel(m.created_at)}</span>
                {!mine && !blocked && (
                  <button
                    data-testid={`btn-block-msg-${m.id}`}
                    className="ml-auto hidden text-slate-400 hover:text-red-300 group-hover:inline"
                    title="Chặn chat người này"
                    onClick={() => onBlock(m.player_id)}
                  >
                    <Ban className="h-3.5 w-3.5" />
                  </button>
                )}
                {!m.deleted && (mine || isOwner) && (
                  <button
                    data-testid={`btn-delete-msg-${m.id}`}
                    className={`text-slate-400 hover:text-red-300 ${!mine && !blocked ? "" : "ml-auto"} ${mine || isOwner ? "hidden group-hover:inline" : ""}`}
                    title="Gỡ tin nhắn"
                    onClick={() => onDelete(m.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {m.deleted ? (
                <p className="pl-4 italic text-slate-400">Tin nhắn đã bị gỡ</p>
              ) : (
                <p className="pl-4 break-words text-white">
                  {m.text.includes("***") && <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-emerald-300" />}
                  {m.text}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <form
        className="flex gap-2 border-t border-amber-400/20 p-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Input
          data-testid="chat-input-field"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={240}
          placeholder="Nhập tin nhắn…"
          className="bg-white/10 text-white placeholder:text-slate-400"
        />
        <Button type="submit" data-testid="btn-chat-send" disabled={!connected} size="icon" aria-label="Gửi">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
