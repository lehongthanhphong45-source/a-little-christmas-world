"""Guest identity: register (nickname + avatar + optional PIN), login with PIN,
me, avatar update, logout. Rooms whose owner nickname matches a new player are
claimed by that player (room 0605 belongs to the player named "Phong")."""

import uuid

from fastapi import APIRouter, HTTPException, Request, Response

from lib.db import db
from lib.dates import utc_now
from lib.session import (
    clear_session_cookie,
    current_player,
    hash_pin,
    set_session_cookie,
    verify_pin,
)
from models.player import (
    AvatarUpdate,
    PlayerCreate,
    PlayerLogin,
    PlayerOut,
    player_out,
)

router = APIRouter()


@router.post("/players", response_model=PlayerOut)
async def create_player(body: PlayerCreate, response: Response):
    key = body.nickname.strip().lower()

    existing = await db.players.find_one({"nickname_key": key})
    if existing:
        raise HTTPException(
            status_code=409,
            detail="Tên nhân vật này đã có người dùng. Nếu là của bạn, hãy đăng nhập bằng mã PIN nhé.",
        )

    # A reserved nickname (a room waiting for its owner) requires a PIN so nobody can impersonate the owner.
    reserved = await db.rooms.find_one({"owner_nickname_key": key, "owner_player_id": None})
    if reserved and not body.pin:
        raise HTTPException(
            status_code=422,
            detail=[{"msg": "Tên này được dành riêng cho chủ phòng. Bạn cần đặt mã PIN (4–12 chữ số) để nhận quyền chủ phòng."}],
        )

    doc = {
        "id": str(uuid.uuid4()),
        "nickname": body.nickname.strip(),
        "nickname_key": key,
        "avatar": body.avatar.model_dump(),
        "pin_hash": hash_pin(body.pin) if body.pin else None,
        "created_at": utc_now(),
        "last_seen": None,
    }
    await db.players.insert_one(doc)

    token = str(uuid.uuid4())
    await db.sessions.insert_one({"token": token, "player_id": doc["id"], "created_at": utc_now()})
    set_session_cookie(response, token)

    if reserved:
        await db.rooms.update_one({"code": reserved["code"]}, {"$set": {"owner_player_id": doc["id"]}})
        await db.room_members.update_one(
            {"room_id": reserved["id"], "player_id": doc["id"]},
            {"$set": {"role": "owner", "nickname": doc["nickname"], "avatar": doc["avatar"]}},
            upsert=True,
        )

    return player_out(doc)


@router.post("/players/login", response_model=PlayerOut)
async def login(body: PlayerLogin, response: Response):
    key = body.nickname.strip().lower()
    player = await db.players.find_one({"nickname_key": key})
    if not player or not player.get("pin_hash") or not verify_pin(body.pin, player["pin_hash"]):
        raise HTTPException(status_code=401, detail="Sai tên nhân vật hoặc mã PIN.")
    token = str(uuid.uuid4())
    await db.sessions.insert_one(
        {"token": token, "player_id": player["id"], "created_at": utc_now()}
    )
    set_session_cookie(response, token)
    await db.players.update_one({"id": player["id"]}, {"$set": {"last_seen": utc_now()}})
    return player_out(player)


@router.get("/players/me", response_model=PlayerOut)
async def me(request: Request):
    player = await current_player(request)
    return player_out(player)


@router.patch("/players/me", response_model=PlayerOut)
async def update_me(body: AvatarUpdate, request: Request):
    player = await current_player(request)
    avatar = player.get("avatar") or {}
    if body.body_color:
        avatar["body_color"] = body.body_color
    if body.hat:
        avatar["hat"] = body.hat
    await db.players.update_one({"id": player["id"]}, {"$set": {"avatar": avatar}})
    # keep the denormalized snapshot on memberships in sync
    await db.room_members.update_many(
        {"player_id": player["id"]}, {"$set": {"avatar": avatar}}
    )
    player["avatar"] = avatar
    return player_out(player)


@router.post("/players/logout")
async def logout(response: Response, request: Request):
    clear_session_cookie(response)
    return {"ok": True}
