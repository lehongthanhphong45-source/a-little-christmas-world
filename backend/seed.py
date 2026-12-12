"""Seed the two persistent rooms (idempotent). Run: cd /app/backend && python seed.py"""

import asyncio
from datetime import datetime, timezone

from lib.db import db, ensure_indexes

SEED_ROOMS = [
    {
        "code": "0605",
        "name": "Khu Vực Riêng 0605",
        "description": "Không gian riêng của Phong — cần mã mời và được chủ phòng duyệt mới vào được.",
        "access": "invite",
        "invite_code": "NOEL0605",
        "owner_nickname": "Phong",
        "owner_nickname_key": "phong",
        "blocked_player_ids": [],
    },
    {
        "code": "10A7",
        "name": "Làng Chung Lớp 10A7",
        "description": "Khu vui chơi chung của cả lớp — ai có nhân vật cũng vào được.",
        "access": "open",
        "owner_nickname": "Phong",
        "owner_nickname_key": "phong",
        "blocked_player_ids": [],
    },
]


async def main() -> None:
    await ensure_indexes()
    for room in SEED_ROOMS:
        await db.rooms.update_one(
            {"code": room["code"]},
            {"$set": room, "$setOnInsert": {"created_at": datetime.now(timezone.utc)}},
            upsert=True,
        )
    codes = await db.rooms.distinct("code")
    print("Rooms seeded:", codes)


if __name__ == "__main__":
    asyncio.run(main())
