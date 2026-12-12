"""Pydantic models for guest identity (players)."""

import uuid
from datetime import datetime, timezone

from pydantic import BaseModel, Field, field_validator

NICKNAME_MIN = 2
NICKNAME_MAX = 16


class Avatar(BaseModel):
    body_color: str = "#C81E1E"
    hat: str = "santa"  # santa | beanie | elf


class PlayerCreate(BaseModel):
    nickname: str
    avatar: Avatar = Field(default_factory=Avatar)
    pin: str | None = None

    @field_validator("nickname")
    @classmethod
    def nickname_rules(cls, v: str) -> str:
        v = v.strip()
        if not (NICKNAME_MIN <= len(v) <= NICKNAME_MAX):
            raise ValueError(f"Tên nhân vật dài {NICKNAME_MIN}–{NICKNAME_MAX} ký tự.")
        return v

    @field_validator("pin")
    @classmethod
    def pin_rules(cls, v: str | None) -> str | None:
        if v is None or v == "":
            return None
        v = v.strip()
        if not (4 <= len(v) <= 12) or not v.isdigit():
            raise ValueError("Mã PIN phải từ 4–12 chữ số.")
        return v


class PlayerLogin(BaseModel):
    nickname: str
    pin: str


class AvatarUpdate(BaseModel):
    body_color: str | None = None
    hat: str | None = None


class PlayerOut(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nickname: str
    avatar: Avatar
    has_pin: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


def player_out(doc: dict) -> PlayerOut:
    created = doc.get("created_at")
    if created is not None and created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    return PlayerOut(
        id=doc["id"],
        nickname=doc["nickname"],
        avatar=doc.get("avatar") or {"body_color": "#C81E1E", "hat": "santa"},
        has_pin=bool(doc.get("pin_hash")),
        created_at=created or datetime.now(timezone.utc),
    )
