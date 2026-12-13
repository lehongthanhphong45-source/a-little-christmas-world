"""Real-time room channel: presence, movement relay and chat delivery over a
single WebSocket per client (same-origin, cookie-authenticated)."""

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from lib.db import db
from lib.filter import clean_text
from lib.hub import Connection, hub
from lib.session import player_for_websocket
from models.chat import MessageOut

router = APIRouter()

VALID_ANIMS = {"idle", "walk", "run", "jump"}


def _safe_float(value, default: float = 0.0, lo: float = -60.0, hi: float = 60.0) -> float:
    try:
        v = float(value)
    except (TypeError, ValueError):
        return default
    return max(lo, min(hi, v))


@router.websocket("/ws/{code}")
async def ws_room(websocket: WebSocket, code: str):
    await websocket.accept()
    player = await player_for_websocket(websocket)
    if not player:
        await websocket.close(code=4401, reason="Bạn chưa tạo nhân vật.")
        return
    room = await db.rooms.find_one({"code": code.strip().upper()})
    if not room:
        await websocket.close(code=4404, reason="Không tìm thấy phòng.")
        return
    membership = await db.room_members.find_one(
        {"room_id": room["id"], "player_id": player["id"]})
    if not membership or membership["role"] not in ("owner", "member"):
        await websocket.close(code=4403, reason="Bạn chưa được vào phòng này.")
        return

    avatar = player.get("avatar") or {"body_color": "#C81E1E", "hat": "santa"}
    conn = Connection(websocket, player["id"], player["nickname"], avatar)
    blocks = await db.blocks.find({"blocker_id": player["id"]}).to_list(300)
    conn.blocked_ids = {b["blocked_id"] for b in blocks}

    hub.conns(room["code"])[player["id"]] = conn
    try:
        players = [c.public() for pid, c in hub.conns(room["code"]).items() if pid != player["id"]]
        await websocket.send_json({
            "type": "init",
            "me": conn.public(),
            "players": players,
            "room": {"code": room["code"], "name": room["name"]},
        })
        await hub.broadcast(room["code"], {"type": "player_joined", "player": conn.public()},
                            exclude=player["id"])

        while True:
            msg = await websocket.receive_json()
            mtype = msg.get("type")

            if mtype == "move":
                area = msg.get("area", "village")
                if not isinstance(area, str) or not (area == "village" or area.startswith("house:")):
                    continue
                conn.area = area
                await hub.broadcast(
                    room["code"],
                    {"type": "move", "id": player["id"], "x": _safe_float(msg.get("x")),
                     "z": _safe_float(msg.get("z")), "ry": _safe_float(msg.get("ry"), 0.0, -360, 360),
                     "area": area, "anim": msg.get("anim") if msg.get("anim") in VALID_ANIMS else "idle"},
                    exclude=player["id"],
                )

            elif mtype == "chat":
                text = str(msg.get("text", ""))[:240].strip()
                if not text:
                    continue
                if not hub.allow_chat(conn):
                    await hub.send(conn, {"type": "error", "message": "Bạn đang nhắn quá nhanh, nghỉ một chút nhé!"})
                    continue
                cleaned, filtered = clean_text(text)
                doc = MessageOut(room_id=room["id"], player_id=player["id"],
                                 nickname=player["nickname"], text=cleaned)
                await db.chat_messages.insert_one(doc.model_dump())
                skip = {c.player_id for c in hub.conns(room["code"]).values()
                        if player["id"] in c.blocked_ids}
                await hub.broadcast(
                    room["code"],
                    {"type": "chat", "message": doc.model_dump(mode="json"), "filtered": filtered},
                    skip_players=skip,
                )

            elif mtype == "refresh_blocks":
                blocks = await db.blocks.find({"blocker_id": player["id"]}).to_list(300)
                conn.blocked_ids = {b["blocked_id"] for b in blocks}

            elif mtype == "ping":
                await hub.send(conn, {"type": "pong"})

        except WebSocketDisconnect:
        pass
    finally:
        current = hub.conns(room["code"]).get(player["id"])
        if current is conn:
            hub.conns(room["code"]).pop(player["id"], None)
            await hub.broadcast(
                room["code"],
                {"type": "player_left", "id": player["id"]}
            )
