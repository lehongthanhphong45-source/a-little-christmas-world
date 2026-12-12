"""Home layouts: every member of a room owns one house plot with an interior
and an exterior (yard) item list. Saving is owner-only; reading is member-only."""

from fastapi import APIRouter, HTTPException, Request

from lib.catalog import CATALOG, validate_layout
from lib.db import db
from lib.session import current_player
from models.home import HomeLayoutIn, layout_out
from routers.rooms import active_member, find_room

router = APIRouter()


@router.get("/catalog")
async def get_catalog():
    return {"items": CATALOG}


@router.get("/rooms/{code}/homes")
async def all_homes(code: str, request: Request):
    room = await find_room(code)
    player = await current_player(request)
    await active_member(room, player)
    members = await db.room_members.find(
        {"room_id": room["id"], "role": {"$in": ["owner", "member"]}}, {"player_id": 1}
    ).to_list(200)
    layouts = await db.home_layouts.find({"room_id": room["id"]}).to_list(300)
    by_player = {doc["player_id"]: layout_out(doc).model_dump(mode="json") for doc in layouts}
    homes = {}
    for m in members:
        homes[m["player_id"]] = by_player.get(m["player_id"]) or {
            "room_id": room["id"], "player_id": m["player_id"], "items": [], "id": "", "updated_at": None
        }
    return {"homes": homes}


@router.get("/rooms/{code}/homes/{player_id}")
async def get_home(code: str, player_id: str, request: Request):
    room = await find_room(code)
    player = await current_player(request)
    await active_member(room, player)
    doc = await db.home_layouts.find_one({"room_id": room["id"], "player_id": player_id})
    if not doc:
        return {"layout": {"room_id": room["id"], "player_id": player_id, "items": [], "id": "", "updated_at": None}}
    return {"layout": layout_out(doc).model_dump(mode="json")}


@router.put("/rooms/{code}/homes/me")
async def save_my_home(code: str, body: HomeLayoutIn, request: Request):
    room = await find_room(code)
    player = await current_player(request)
    await active_member(room, player)
    items = [i.model_dump() for i in body.items]
    error = validate_layout(items)
    if error:
        raise HTTPException(status_code=422, detail=error)
    now = layout_out({"room_id": room["id"], "player_id": player["id"]}).updated_at
    await db.home_layouts.update_one(
        {"room_id": room["id"], "player_id": player["id"]},
        {"$set": {"items": items, "updated_at": now}},
        upsert=True,
    )
    doc = await db.home_layouts.find_one({"room_id": room["id"], "player_id": player["id"]})
    return {"layout": layout_out(doc).model_dump(mode="json") if doc else {"items": items}}
