"""Pydantic models for rooms, memberships and join requests."""

import uuid
from datetime import datetime, timezone

from pydantic import BaseModel, Field


class MemberOut(BaseModel):
    player_id: str
    nickname: str
    avatar: dict
    role: str  # owner | member | pending
    online: bool = False
    house_index: int | None = None


class RoomSummaryOut(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    code: str
    name: str
    description: str = ""
    access: str  # open | invite
    owner_nickname: str | None = None
    member_count: int = 0
    online_count: int = 0
    my_role: str | None = None  # owner | member | pending | None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class RoomDetailOut(RoomSummaryOut):
    members: list[MemberOut] = []
    pending_count: int = 0
    invite_code: str | None = None  # only exposed to the owner


class JoinIn(BaseModel):
    invite_code: str | None = None


class JoinOut(BaseModel):
    status: str  # member | pending | already
    room: RoomDetailOut


class RoomCreateIn(BaseModel):
    name: str
    description: str = ""
    access: str = "open"  # open | invite
    invite_code: str | None = None

    class Config:
        json_schema_extra = {}


def summary_out(room: dict, member_count: int, online_count: int, my_role: str | None) -> RoomSummaryOut:
    created = room.get("created_at")
    if created is not None and created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    return RoomSummaryOut(
        id=room["id"],
        code=room["code"],
        name=room["name"],
        description=room.get("description", ""),
        access=room["access"],
        owner_nickname=room.get("owner_nickname"),
        member_count=member_count,
        online_count=online_count,
        my_role=my_role,
        created_at=created or datetime.now(timezone.utc),
    )
