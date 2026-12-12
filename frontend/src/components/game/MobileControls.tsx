// Touch controls for phones: left virtual joystick, right swipe-to-look zone,
// compact action buttons (Nhảy / Chạy / E). Writes into the shared `input`
// object consumed by the engine loop — no React re-renders while playing.

import { useRef, useState } from "react";
import { input } from "@/game/village";

interface Props {
  lookEnabled: boolean;
  interactLabel: string | null;
  onUseItem: () => void; // called for tap-to-place passthrough
}

export default function MobileControls({ lookEnabled, interactLabel }: Props) {
  const stickRef = useRef<HTMLDivElement>(null);
  const stickPointer = useRef<number | null>(null);
  const lookPointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const onStickDown = (e: React.PointerEvent) => {
    stickPointer.current = e.pointerId;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    updateStick(e);
  };
  const onStickMove = (e: React.PointerEvent) => {
    if (stickPointer.current !== e.pointerId) return;
    updateStick(e);
  };
  const onStickUp = (e: React.PointerEvent) => {
    if (stickPointer.current !== e.pointerId) return;
    stickPointer.current = null;
    input.moveX = 0;
    input.moveZ = 0;
    setKnob({ x: 0, y: 0 });
  };
  const updateStick = (e: React.PointerEvent) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = rect.width / 2;
    let dx = (e.clientX - cx) / radius;
    let dy = (e.clientY - cy) / radius;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    input.moveX = dx;
    input.moveZ = -dy; // screen up = forward
    setKnob({ x: dx * radius * 0.55, y: dy * radius * 0.55 });
  };

  const onLookDown = (e: React.PointerEvent) => {
    lookPointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onLookMove = (e: React.PointerEvent) => {
    if (!lookPointer.current || lookPointer.current.id !== e.pointerId) return;
    const dx = e.clientX - lookPointer.current.x;
    const dy = e.clientY - lookPointer.current.y;
    lookPointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    input.lookDX += dx * 2.4;
    input.lookDY += dy * 2.4;
  };
  const onLookUp = () => {
    lookPointer.current = null;
  };

  return (
    <>
      {lookEnabled && (
        <div
          data-testid="look-swipe-zone"
          className="absolute inset-y-0 right-0 top-16 w-1/2 touch-none"
          onPointerDown={onLookDown}
          onPointerMove={onLookMove}
          onPointerUp={onLookUp}
          onPointerCancel={onLookUp}
        />
      )}

      {/* joystick */}
      <div
        ref={stickRef}
        data-testid="joystick-zone"
        className="hud-glass absolute bottom-6 left-5 h-32 w-32 touch-none rounded-full"
        onPointerDown={onStickDown}
        onPointerMove={onStickMove}
        onPointerUp={onStickUp}
        onPointerCancel={onStickUp}
      >
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-14 w-14 rounded-full border border-amber-300/60 bg-amber-100/80"
          style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
        />
        <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 text-xs text-white/80">
          Di chuyển
        </span>
      </div>

      {/* action buttons */}
      <div className="absolute bottom-6 right-4 flex flex-col items-end gap-2.5">
        <button
          data-testid="btn-jump"
          className="hud-glass h-14 w-14 touch-none rounded-full text-sm font-semibold text-white active:scale-95"
          onPointerDown={() => {
            input.jump = true;
          }}
        >
          Nhảy
        </button>
        <button
          data-testid="btn-run"
          className="hud-glass h-14 w-14 touch-none rounded-full text-sm font-semibold text-white active:scale-95"
          onPointerDown={() => {
            input.run = true;
          }}
          onPointerUp={() => {
            input.run = false;
          }}
          onPointerLeave={() => {
            input.run = false;
          }}
        >
          Chạy
        </button>
        {interactLabel && (
          <button
            data-testid="btn-interact"
            className="h-14 min-w-20 touch-none rounded-full border border-amber-300/70 bg-red-700/90 px-4 text-sm font-bold text-white shadow-lg active:scale-95"
            onPointerDown={() => {
              input.interact = true;
            }}
          >
            {interactLabel}
          </button>
        )}
      </div>
    </>
  );
}
