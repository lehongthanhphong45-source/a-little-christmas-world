"""In-process WebSocket hub: one connection set per room, used by the WS router
and by REST routers (chat delete, join approvals) to push live events."""

import time
from collections import deque


class Connection:
    def __init__(self, ws, player_id: str, nickname: str, avatar: dict):
        self.ws = ws
        self.player_id = player_id
        self.nickname = nickname
        self.avatar = avatar
        self.area = "village"
        self.blocked_ids: set[str] = set()
        self.chat_times: deque[float] = deque(maxlen=20)

    def public(self) -> dict:
        return {
            "id": self.player_id,
            "nickname": self.nickname,
            "avatar": self.avatar,
            "area": self.area,
        }


class Hub:
    def __init__(self) -> None:
        # room_code -> {player_id: Connection}
        self.rooms: dict[str, dict[str, Connection]] = {}

    def conns(self, room_code: str) -> dict[str, Connection]:
        return self.rooms.setdefault(room_code, {})

    def online_ids(self, room_code: str) -> list[str]:
        return list(self.conns(room_code).keys())

    def online_count(self, room_code: str) -> int:
        return len(self.rooms.get(room_code, {}))

    def online_counts(self) -> dict[str, int]:
        return {code: len(conns) for code, conns in self.rooms.items()}

    def find(self, player_id: str) -> Connection | None:
        for conns in self.rooms.values():
            conn = conns.get(player_id)
            if conn:
                return conn
        return None

    async def send(self, conn: Connection, payload: dict) -> None:
        try:
            await conn.ws.send_json(payload)
        except Exception:
            pass  # a dropped socket must never break the sender

    async def broadcast(self, room_code: str, payload: dict, exclude: str | None = None,
                        skip_players: set[str] | None = None) -> None:
        for pid, conn in list(self.conns(room_code).items()):
            if pid == exclude:
                continue
            if skip_players and pid in skip_players:
                continue
            await self.send(conn, payload)

    async def send_to_player(self, player_id: str, payload: dict) -> bool:
        conn = self.find(player_id)
        if not conn:
            return False
        await self.send(conn, payload)
        return True

    def allow_chat(self, conn: Connection, limit: int = 5, window: float = 10.0) -> bool:
        now = time.monotonic()
        while conn.chat_times and conn.chat_times[0] < now - window:
            conn.chat_times.popleft()
        if len(conn.chat_times) >= limit:
            return False
        conn.chat_times.append(now)
        return True


hub = Hub()
