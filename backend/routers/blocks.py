
from fastapi import APIRouter, HTTPException, Request

from lib.db import db
from lib.session import current_player

router = APIRouter()


@router.get("/blocks")
async def get_blocks(request: Request):
    player = await current_player(request)

    blocks = await db.blocks.find(
        {"blocker_id": player["id"]}
    ).to_list(300)

    blocked_ids = [block["blocked_id"] for block in blocks]

    players = await db.players.find(
        {"id": {"$in": blocked_ids}},
        {"id": 1, "nickname": 1},
    ).to_list(300)

    nickname_by_id = {
        item["id"]: item["nickname"] for item in players
    }

    return {
        "blocks": [
            {
                "player_id": block["blocked_id"],
                "nickname": nickname_by_id.get(block["blocked_id"], ""),
            }
            for block in blocks
        ]
    }

@router.post("/blocks/{player_id}")
async def create_block(player_id: str, request: Request):
    player = await current_player(request)

    if player_id == player["id"]:
        raise HTTPException(status_code=400, detail="Bạn không thể tự chặn mình.")

    target = await db.players.find_one({"id": player_id})
    if not target:
        raise HTTPException(status_code=404, detail="Không tìm thấy người chơi.")

    await db.blocks.update_one(
        {
            "blocker_id": player["id"],
            "blocked_id": player_id,
        },
        {
            "$setOnInsert": {
                "blocker_id": player["id"],
                "blocked_id": player_id,
                "nickname": target["nickname"],
            }
        },
        upsert=True,
    )

    return {"ok": True}


@router.delete("/blocks/{player_id}")
async def delete_block(player_id: str, request: Request):
    player = await current_player(request)

    await db.blocks.delete_one({
        "blocker_id": player["id"],
        "blocked_id": player_id,
    })

    return {"ok": True}
