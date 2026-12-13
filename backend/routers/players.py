
"""Player accounts: register, login, profile, avatar update and logout."""

import uuid

from fastapi import APIRouter, HTTPException, Request, Response

from lib.db import db
from lib.dates import utc_now
from lib.session import (
    COOKIE_NAME,
    clear_session_cookie,
    current_player,
    hash_password,
    set_session_cookie,
    verify_password,
)
from models.player import (
    AvatarUpdate,
    PlayerCreate,
    PlayerLogin,
    PlayerOut,
    PlayerPasswordChange,
    player_out,
)

router = APIRouter()


async def create_session(player_id: str, response: Response) -> None:
    token = str(uuid.uuid4())
    await db.sessions.insert_one({
        "token": token,
        "player_id": player_id,
        "created_at": utc_now(),
    })
    set_session_cookie(response, token)


@router.post("/players", response_model=PlayerOut)
async def create_player(body: PlayerCreate, response: Response):
    key = body.nickname.strip().lower()

    existing = await db.players.find_one({"nickname_key": key})
    if existing:
        raise HTTPException(
            status_code=409,
            detail="Tên nhân vật này đã có người dùng. Nếu là của bạn, hãy đăng nhập.",
        )

    # A reserved nickname can only be claimed by creating an account
    # with a password. The password protects the owner account.
    reserved = await db.rooms.find_one({
        "owner_nickname_key": key,
        "owner_player_id": None,
    })

    doc = {
        "id": str(uuid.uuid4()),
        "nickname": body.nickname.strip(),
        "nickname_key": key,
        "avatar": body.avatar.model_dump(),
        "password_hash": hash_password(body.password),
        "created_at": utc_now(),
        "last_seen": utc_now(),
    }

    await db.players.insert_one(doc)
    await create_session(doc["id"], response)

    if reserved:
        await db.rooms.update_one(
            {"code": reserved["code"], "owner_player_id": None},
            {"$set": {"owner_player_id": doc["id"]}},
        )
        await db.room_members.update_one(
            {"room_id": reserved["id"], "player_id": doc["id"]},
            {
                "$set": {
                    "role": "owner",
                    "nickname": doc["nickname"],
                    "avatar": doc["avatar"],
                }
            },
            upsert=True,
        )

    return player_out(doc)


@router.post("/players/login", response_model=PlayerOut)
async def login(body: PlayerLogin, response: Response):
    key = body.nickname.strip().lower()
    player = await db.players.find_one({"nickname_key": key})

    if not player:
        raise HTTPException(
            status_code=401,
            detail="Sai tên nhân vật hoặc mật khẩu.",
        )

    # New accounts use password_hash.
    password_hash = player.get("password_hash")
    if password_hash:
        valid = verify_password(body.password, password_hash)

    # Legacy accounts can still sign in with their old PIN.
    # On successful login, migrate the stored hash to password_hash.
    else:
        legacy_hash = player.get("pin_hash")
        valid = bool(
            legacy_hash and verify_password(body.password, legacy_hash)
        )
        if valid:
            await db.players.update_one(
                {"id": player["id"]},
                {
                    "$set": {"password_hash": legacy_hash},
                    "$unset": {"pin_hash": ""},
                },
            )
            player["password_hash"] = legacy_hash
            player.pop("pin_hash", None)

    if not valid:
        raise HTTPException(
            status_code=401,
            detail="Sai tên nhân vật hoặc mật khẩu.",
        )

    await create_session(player["id"], response)
    await db.players.update_one(
        {"id": player["id"]},
        {"$set": {"last_seen": utc_now()}},
    )

    return player_out(player)


@router.post("/players/me/password")
async def change_password(
    body: PlayerPasswordChange,
    request: Request,
):
    player = await current_player(request)

    stored_hash = player.get("password_hash") or player.get("pin_hash")

    if not stored_hash or not verify_password(
        body.current_password, stored_hash
    ):
        raise HTTPException(
            status_code=400,
            detail="Mật khẩu hiện tại không chính xác.",
        )

    token = request.cookies.get(COOKIE_NAME)

    await db.players.update_one(
        {"id": player["id"]},
        {
            "$set": {"password_hash": hash_password(body.new_password)},
            "$unset": {"pin_hash": ""},
        },
    )

    # Keep the current session; revoke other sessions.
    await db.sessions.delete_many({
        "player_id": player["id"],
        "token": {"$ne": token},
    })

    return {"ok": True}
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

    await db.players.update_one(
        {"id": player["id"]},
        {"$set": {"avatar": avatar}},
    )

    await db.room_members.update_many(
        {"player_id": player["id"]},
        {"$set": {"avatar": avatar}},
    )

    player["avatar"] = avatar
    return player_out(player)


@router.post("/players/logout")
async def logout(response: Response, request: Request):
    token = request.cookies.get(COOKIE_NAME)

    if token:
        await db.sessions.delete_one({"token": token})

    clear_session_cookie(response)
    return {"ok": True}
