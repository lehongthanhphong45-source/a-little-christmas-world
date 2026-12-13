
"""Pydantic models for player accounts."""

import uuid
"""Pydantic models for player accounts."""

import uuid
from datetime import datetime, timezone

from pydantic import BaseModel, Field, field_validator
from datetime import datetime, timezone

from pydantic import BaseModel, Field, field_validator

NICKNAME_MIN = 2
NICKNAME_MAX = 16
PASSWORD_MIN = 8
PASSWORD_MAX = 128


class Avatar(BaseModel):
    body_color: str = "#C81E1E"
    hat: str = "santa"


class PlayerCreate(BaseModel):
    nickname: str
    avatar: Avatar = Field(default_factory=Avatar)
    password: str

    @field_validator("nickname")
    @classmethod
    def nickname_rules(cls, v: str) -> str:
        v = v.strip()
        if not (NICKNAME_MIN <= len(v) <= NICKNAME_MAX):
            raise ValueError(f"Tên nhân vật dài {NICKNAME_MIN}–{NICKNAME_MAX} ký tự.")
        return v

    @field_validator("password")
    @classmethod
    def password_rules(cls, v: str) -> str:
        if not (PASSWORD_MIN <= len(v) <= PASSWORD_MAX):
            raise ValueError(f"Mật khẩu phải dài {PASSWORD_MIN}–{PASSWORD_MAX} ký tự.")
        return v


class PlayerLogin(BaseModel):
    nickname: str
    password: str


class PlayerPasswordChange(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def password_rules(cls, v: str) -> str:
        if not (PASSWORD_MIN <= len(v) <= PASSWORD_MAX):
            raise ValueError(
                f"Mật khẩu phải dài {PASSWORD_MIN}–{PASSWORD_MAX} ký tự."
            )
        return v


class AvatarUpdate(BaseModel):
    body_color: str | None = None
    hat: str | None = None


class PlayerOut(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    nickname: str
    avatar: Avatar
    has_password: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


def player_out(doc: dict) -> PlayerOut:
    created = doc.get("created_at")
    if created is not None and created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)

    return PlayerOut(
        id=doc["id"],
        nickname=doc["nickname"],
        avatar=doc.get("avatar") or {"body_color": "#C81E1E", "hat": "santa"},
        has_password=bool(doc.get("password_hash") or doc.get("pin_hash")),
        created_at=created or datetime.now(timezone.utc),
    )
