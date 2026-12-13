"""Rooms: list/detail, creation, join (open vs invite-code + owner approval),
member management. Room-level roles live on the membership document: owner |
member | pending."""

import asyncio
import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request

from lib.db import db
from lib.dates import utc_now
from lib.hub import hub
from lib.session import optional_player
from models.player import player_out
from models.room import (
    JoinIn,
    JoinOut,
    MemberOut,
    RoomCreateIn,
    RoomDetailOut,
    summary_out,
)

router = APIRouter()

HOUSE_SLOTS = 16
MAX_ROOMS_TOTAL = 60
MAX_ROOMS_PER_OWNER = 5


def _not_found():
    return HTTPException(status_code=404, detail="Không tìm thấy phòng.")


async def find_room(code: str) -> dict:
    room = await db.rooms.find_one({"code": code.strip().upper()})
    if not room:
        raise _not_found()
    return room


async def active_member(room: dict, player: dict) -> dict:
    m = await db.room_members.find_one({"room_id": room["id"], "player_id": player["id"]})
    if not m or m["role"] not in ("owner", "member"):
        raise HTTPException(status_code=404, detail="Bạn chưa phải thành viên của phòng này.")
    return m


async def owner_only(room: dict, player: dict) -> dict:
    m = await active_member(room, player)
    if m["role"] != "owner":
        raise HTTPException(status_code=403, detail="Chỉ chủ phòng mới được làm việc này.")
    return m


async def assign_house(room_id: str) -> int | None:
    used = {
        m["house_index"]
        for m in await db.room_members.find({"room_id": room_id}, {"house_index": 1}).to_list(500)
        if m.get("house_index") is not None
    }
    for i in range(HOUSE_SLOTS):
        if i not in used:
            return i
    return None


async def detail_out(room: dict, player: dict | None) -> RoomDetailOut:
    members = await db.room_members.find({"room_id": room["id"]}).to_list(500)
    online_ids = set(hub.online_ids(room["code"]))
    my_role = None
    if player:
        mine = next((m for m in members if m["player_id"] == player["id"]), None)
        if mine:
            my_role = mine["role"]
    is_member = my_role in ("owner", "member")

    def member_out(m: dict) -> MemberOut:
        return MemberOut(
            player_id=m["player_id"],
            nickname=m.get("nickname", "?"),
            avatar=m.get("avatar") or {"body_color": "#C81E1E", "hat": "santa"},
            role=m["role"],
            online=m["player_id"] in online_ids,
            house_index=m.get("house_index"),
        )

    active = sorted(
        [m for m in members if m["role"] in ("owner", "member")],
       key=lambda m: (
    0 if m["role"] == "owner" else 1,
    str(m.get("created_at") or ""),
),
    )
    pending = [m for m in members if m["role"] == "pending"]
    summary = summary_out(room, len(active), hub.online_count(room["code"]), my_role)
    return RoomDetailOut(
        **summary.model_dump(),
        members=[member_out(m) for m in active] if is_member else [],
        pending_count=len(pending) if my_role == "owner" else 0,
        invite_code=room.get("invite_code") if my_role == "owner" else None,
    )


@router.get("/rooms")
async def list_rooms(request: Request):
    player = await optional_player(request)
    rooms = await db.rooms.find().sort("created_at", 1).to_list(100)
    my_roles: dict[str, str] = {}
    if player:
        mine = await db.room_members.find({"player_id": player["id"]}).to_list(200)
        my_roles = {m["room_id"]: m["role"] for m in mine}
    member_counts: dict[str, int] = {}
    async for agg in db.room_members.aggregate(
        [{"$match": {"role": {"$in": ["owner", "member"]}}},
         {"$group": {"_id": "$room_id", "count": {"$sum": 1}}}]
    ):
        member_counts[agg["_id"]] = agg["count"]
    out = []
    for room in rooms:
        out.append(
            summary_out(
                room,
                member_counts.get(room["id"], 0),
                hub.online_count(room["code"]),
                my_roles.get(room["id"]),
            )
        )
    return {"rooms": [r.model_dump(mode="json") for r in out]}


@router.get("/rooms/{code}", response_model=RoomDetailOut)
async def room_detail(code: str, request: Request):
    room = await find_room(code)
    player = await optional_player(request)
    return await detail_out(room, player)


@router.post("/rooms", response_model=RoomDetailOut)
async def create_room(body: RoomCreateIn, request: Request):
    player = await optional_player(request)
    if not player:
        raise HTTPException(status_code=401, detail="Bạn cần tạo nhân vật trước khi tạo phòng.")
    name = body.name.strip()
    if not (2 <= len(name) <= 40):
        raise HTTPException(status_code=422, detail="Tên phòng dài 2–40 ký tự.")
    if body.access not in ("open", "invite"):
        raise HTTPException(status_code=422, detail="Kiểu phòng phải là 'open' hoặc 'invite'.")

    total = await db.rooms.count_documents({})
    if total >= MAX_ROOMS_TOTAL:
        raise HTTPException(status_code=403, detail="Làng đã đầy phòng (bản thử nghiệm). Hãy liên hệ chủ làng nhé.")
    mine = await db.rooms.count_documents({"owner_player_id": player["id"]})
    if mine >= MAX_ROOMS_PER_OWNER:
        raise HTTPException(status_code=403, detail=f"Bạn chỉ có thể tạo tối đa {MAX_ROOMS_PER_OWNER} phòng.")

    invite_code = None
    if body.access == "invite":
        invite_code = (body.invite_code or "").strip().upper() or secrets.token_hex(3).upper()
        if not (4 <= len(invite_code) <= 12):
            raise HTTPException(status_code=422, detail="Mã mời dài 4–12 ký tự.")

    code = None
    for _ in range(20):
        candidate = secrets.token_hex(2).upper()
        if not await db.rooms.find_one({"code": candidate}):
            code = candidate
            break
    if not code:
        raise HTTPException(status_code=500, detail="Không tạo được mã phòng, thử lại nhé.")

    room = {
        "id": str(uuid.uuid4()),
        "code": code,
        "name": name,
        "description": body.description.strip()[:160],
        "access": body.access,
        "invite_code": invite_code,
        "owner_player_id": player["id"],
        "owner_nickname": player["nickname"],
        "owner_nickname_key": player["nickname_key"],
        "blocked_player_ids": [],
        "created_at": utc_now(),
    }
    await db.rooms.insert_one(room)
    house = await assign_house(room["id"])
    await db.room_members.insert_one({
        "room_id": room["id"],
        "player_id": player["id"],
        "nickname": player["nickname"],
        "avatar": player["avatar"],
        "role": "owner",
        "house_index": house,
        "created_at": utc_now(),
    })
    return await detail_out(room, player)


@router.post("/rooms/{code}/join", response_model=JoinOut)
async def join_room(code: str, body: JoinIn, request: Request):
    room = await find_room(code)
    player = await optional_player(request)
    if not player:
        raise HTTPException(status_code=401, detail="Bạn cần tạo nhân vật trước khi vào phòng.")

    existing = await db.room_members.find_one({"room_id": room["id"], "player_id": player["id"]})

    if existing and existing["role"] in ("owner", "member"):
        return JoinOut(status="member", room=await detail_out(room, player))

    if player["id"] in room.get("blocked_player_ids", []):
        raise HTTPException(status_code=403, detail="Bạn đã bị chủ phòng chặn khỏi phòng này.")

    if room["access"] == "open":
        role = "owner" if room.get("owner_player_id") == player["id"] else "member"
        house = existing.get("house_index") if existing else await assign_house(room["id"])
        await db.room_members.update_one(
            {"room_id": room["id"], "player_id": player["id"]},
            {"$set": {"role": role, "nickname": player["nickname"], "avatar": player["avatar"],
                      "house_index": house}},
            upsert=True,
        )
        await notify_owner_new_member_if_pending(room, player, approved=True)
        return JoinOut(status="member", room=await detail_out(room, player))

    # invite room
    if existing and existing["role"] == "pending":
        return JoinOut(status="pending", room=await detail_out(room, player))

    given = (body.invite_code or "").strip().upper()
    if not given or given != room.get("invite_code"):
        raise HTTPException(status_code=403, detail="Mã mời chưa đúng. Hãy xin chủ phòng mã mời nhé.")

    await db.room_members.update_one(
        {"room_id": room["id"], "player_id": player["id"]},
        {"$set": {"role": "pending", "nickname": player["nickname"], "avatar": player["avatar"]},
         "$setOnInsert": {"created_at": utc_now()}},
        upsert=True,
    )
    await notify_owner_new_member_if_pending(room, player, approved=False)
    return JoinOut(status="pending", room=await detail_out(room, player))


async def notify_owner_new_member_if_pending(room: dict, player: dict, approved: bool) -> None:
    if approved:
        return
    owner = await db.players.find_one({"id": room.get("owner_player_id")}) if room.get("owner_player_id") else None
    if not owner:
        return
    await hub.send_to_player(owner["id"], {
        "type": "join_request",
        "room_code": room["code"],
        "room_name": room["name"],
        "player": {"id": player["id"], "nickname": player["nickname"], "avatar": player["avatar"]},
    })


@router.get("/rooms/{code}/requests")
async def list_requests(code: str, request: Request):
    room = await find_room(code)
    player = await optional_player(request)
    if not player:
        raise HTTPException(status_code=401, detail="Bạn cần tạo nhân vật trước.")
    await owner_only(room, player)
    pending = await db.room_members.find({"room_id": room["id"], "role": "pending"}).to_list(200)
    return {"requests": [
        {"player_id": m["player_id"], "nickname": m.get("nickname", "?"),
         "avatar": m.get("avatar") or {}, "requested_at": (m.get("created_at").isoformat() if m.get("created_at") else None)}
        for m in pending
    ]}


@router.post("/rooms/{code}/requests/{player_id}/approve")
async def approve_request(code: str, player_id: str, request: Request):
    room = await find_room(code)
    player = await optional_player(request)
    if not player:
        raise HTTPException(status_code=401, detail="Bạn cần tạo nhân vật trước.")
    await owner_only(room, player)
    m = await db.room_members.find_one({"room_id": room["id"], "player_id": player_id, "role": "pending"})
    if not m:
        raise HTTPException(status_code=404, detail="Không còn yêu cầu nào của người chơi này.")
   house = await assign_house(room["id"])

if house is None:
    raise HTTPException(
        status_code=409,
        detail="Phòng đã hết nhà trống, không thể duyệt thêm thành viên."
    )

await db.room_members.update_one(
        {"room_id": room["id"], "player_id": player_id},
        {"$set": {"role": "member", "house_index": house}},
    )
    await hub.send_to_player(player_id, {
        "type": "join_approved", "room_code": room["code"], "room_name": room["name"],
    })
    return {"ok": True, "room": (await detail_out(room, player)).model_dump(mode="json")}


@router.post("/rooms/{code}/requests/{player_id}/reject")
async def reject_request(code: str, player_id: str, request: Request):
    room = await find_room(code)
    player = await optional_player(request)
    if not player:
        raise HTTPException(status_code=401, detail="Bạn cần tạo nhân vật trước.")
    await owner_only(room, player)
    result = await db.room_members.delete_one({"room_id": room["id"], "player_id": player_id, "role": "pending"})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Không còn yêu cầu nào của người chơi này.")
    return {"ok": True, "room": (await detail_out(room, player)).model_dump(mode="json")}


@router.post("/rooms/{code}/members/{player_id}/remove")
async def remove_member(code: str, player_id: str, request: Request):
    room = await find_room(code)
    player = await optional_player(request)
    if not player:
        raise HTTPException(status_code=401, detail="Bạn cần tạo nhân vật trước.")
    await owner_only(room, player)
    if player_id == player["id"]:
        raise HTTPException(status_code=422, detail="Chủ phòng không thể tự mời mình ra.")
    result = await db.room_members.delete_one(
        {"room_id": room["id"], "player_id": player_id, "role": {"$ne": "owner"}}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Không tìm thấy thành viên này.")
    await hub.send_to_player(player_id, {"type": "removed", "room_code": room["code"]})
    conn = hub.conns(room["code"]).get(player_id)
    if conn:
        asyncio.create_task(conn.ws.close(code=4404, reason="Bạn đã bị chủ phòng mời ra khỏi phòng."))
    return {"ok": True, "room": (await detail_out(room, player)).model_dump(mode="json")}


@router.post("/rooms/{code}/block/{player_id}")
async def block_from_room(code: str, player_id: str, request: Request):
    """Owner bans a member from THIS room (persistent, unlike personal chat blocks)."""
    room = await find_room(code)
    player = await optional_player(request)
    if not player:
        raise HTTPException(status_code=401, detail="Bạn cần tạo nhân vật trước.")
    await owner_only(room, player)
    if player_id == player["id"]:
        raise HTTPException(status_code=422, detail="Chủ phòng không thể tự chặn mình.")
    if not await db.room_members.find_one({"room_id": room["id"], "player_id": player_id, "role": {"$ne": "owner"}}):
        raise HTTPException(status_code=404, detail="Không tìm thấy thành viên này.")
    await db.rooms.update_one({"id": room["id"]}, {"$addToSet": {"blocked_player_ids": player_id}})
    await db.room_members.delete_one({"room_id": room["id"], "player_id": player_id})
    await hub.send_to_player(player_id, {"type": "removed", "room_code": room["code"]})
    conn = hub.conns(room["code"]).get(player_id)
    if conn:
        asyncio.create_task(conn.ws.close(code=4404, reason="Bạn đã bị chủ phòng chặn khỏi phòng này."))
    return {"ok": True, "room": (await detail_out(room, player)).model_dump(mode="json")}


@router.get("/rooms/{code}/members")
async def list_members(code: str, request: Request):
    room = await find_room(code)
    player = await optional_player(request)
    if not player:
        raise HTTPException(status_code=401, detail="Bạn cần tạo nhân vật trước.")
    await active_member(room, player)
    detail = await detail_out(room, player)
    return {"members": [m.model_dump(mode="json") for m in detail.members]}
