// Real-time channel: one WebSocket per client, same-origin through the Vite
// proxy (cookie auth rides along). Auto-reconnects with capped backoff.

import type { MoveMsgT, ServerEvent, WsPlayerT } from "@/lib/types";

export interface NetHandlers {
  onEvent: (event: ServerEvent) => void;
  onStateChange: (connected: boolean) => void;
}

const MOVE_INTERVAL_MS = 100;

export class NetClient {
  private ws: WebSocket | null = null;
  private closedByUser = false;
  private attempts = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private lastMoveSent = 0;
  private pendingMove: MoveMsgT | null = null;
  private handlers: NetHandlers;

  constructor(private code: string, handlers: NetHandlers) {
    this.handlers = handlers;
  }

  private url(): string {
    const scheme = window.location.protocol === "https:" ? "wss" : "ws";
    return `${scheme}://${window.location.host}/api/ws/${encodeURIComponent(this.code)}`;
  }

  connect() {
    this.closedByUser = false;
    this.ws = new WebSocket(this.url());
    this.ws.onopen = () => {
      this.attempts = 0;
      this.handlers.onStateChange(true);
      this.heartbeat = setInterval(() => this.send({ type: "ping" }), 25_000);
    };
    this.ws.onmessage = (event) => {
      try {
        this.handlers.onEvent(JSON.parse(event.data) as ServerEvent);
      } catch {
        // ignore malformed frames
      }
    };
    this.ws.onclose = (event) => {
      if (this.heartbeat) clearInterval(this.heartbeat);
      this.heartbeat = null;
      this.handlers.onStateChange(false);
      if (this.closedByUser) return;
      // 4401/4403/4404 are policy closes (no session / not a member / removed) — do not spin.
      if ([4401, 4403, 4404].includes(event.code)) return;
      this.attempts += 1;
      const delay = Math.min(10_000, 800 * 1.7 ** this.attempts) + Math.random() * 400;
      this.timer = setTimeout(() => this.connect(), delay);
    };
    this.ws.onerror = () => this.ws?.close();
  }

  send(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  sendMove(move: MoveMsgT) {
    const now = performance.now();
    if (now - this.lastMoveSent >= MOVE_INTERVAL_MS) {
      this.lastMoveSent = now;
      this.pendingMove = null;
      this.send({ type: "move", ...move });
    } else {
      this.pendingMove = move; // latest state wins, sent on the next window
    }
  }

  flushMove() {
    if (this.pendingMove) {
      this.lastMoveSent = performance.now();
      this.send({ type: "move", ...this.pendingMove });
      this.pendingMove = null;
    }
  }

  sendChat(text: string) {
    this.send({ type: "chat", text });
  }

  refreshBlocks() {
    this.send({ type: "refresh_blocks" });
  }

  close() {
    this.closedByUser = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.ws?.close();
    this.ws = null;
  }

  get connected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

export function presenceKey(player: WsPlayerT): string {
  return player.area;
}
