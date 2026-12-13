
from fastapi import APIRouter, HTTPException, Query, Request

from lib.db import db
from lib.hub import hub
from lib.session import optional_player
from models.chat import MessageOut

router = APIRouter()


async def get_room_and_player(code: str, request: Request):
    player = await optional_player(request)

    if not player:
        raise HTTPException(
            status_code=401,
            detail="Bạn cần tạo nhân vật trước."
        )

    room = await db.rooms.find_one({
        "code": code.strip().upper()
    })

    if not room:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy phòng."
        )

    membership = await db.room_members.find_one({
        "room_id": room["id"],
        "player_id": player["id"],
        "role": {"$in": ["owner", "member"]}
    })

    if not membership:
        raise HTTPException(
            status_code=403,
            detail="Bạn chưa phải thành viên của phòng này."
        )

    return room, player, membership


@router.get("/rooms/{code}/messages")
async def fetch_messages(
    code: str,
    request: Request,
    limit: int = Query(default=60, ge=1, le=100)
):
    room, player, membership = await get_room_and_player(
        code, request
    )

    messages = await db.chat_messages.find(
        {"room_id": room["id"]}
    ).sort("created_at", -1).to_list(limit)

    messages.reverse()

    result = []

    for doc in messages:
        doc.pop("_id", None)
        result.append(
            MessageOut(**doc).model_dump(mode="json")
        )

    return {"messages": result}


@router.post("/rooms/{code}/messages/{message_id}/delete")
async def delete_message(
    code: str,
    message_id: str,
    request: Request
):
    room, player, membership = await get_room_and_player(
        code, request
    )

    if membership["role"] != "owner":
        raise HTTPException(
            status_code=403,
            detail="Chỉ chủ phòng mới được xóa tin nhắn."
        )

    message = await db.chat_messages.find_one({
        "id": message_id,
        "room_id": room["id"]
    })

    if not message:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy tin nhắn."
        )

    if not message.get("deleted", False):
        await db.chat_messages.update_one(
            {"id": message_id, "room_id": room["id"]},
            {"$set": {
                "deleted": True,
                "text": ""
            }}
        )

        await hub.broadcast(
            room["code"],
            {
                "type": "chat_deleted",
                "id": message_id
            }
        )

    return {"ok": True}

