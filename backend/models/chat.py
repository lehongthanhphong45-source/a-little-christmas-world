"""Pydantic models for chat messages (server-filtered, deletable by author or owner)."""

import uuid
from datetime import datetime, timezone

from pydantic import BaseModel, Field

MAX_TEXT = 240


class MessageOut(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    room_id: str
    player_id: str
    nickname: str
    text: str
    deleted: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


def message_out(doc: dict) -> MessageOut:
    created = doc.get("created_at")
    if created is not None and created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    return MessageOut(
        id=doc["id"],
        room_id=doc["room_id"],
        player_id=doc["player_id"],
        nickname=doc["nickname"],
        text=doc["text"],
        deleted=bool(doc.get("deleted")),
        created_at=created or datetime.now(timezone.utc),
    )


class BlockOut(BaseModel):
    player_id: str
    nickname: str
