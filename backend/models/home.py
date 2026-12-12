"""Pydantic models for home layouts (house interior + yard decoration)."""

import uuid
from datetime import datetime, timezone

from pydantic import BaseModel, Field, field_validator


class PlacedItem(BaseModel):
    item_id: str
    x: float
    z: float
    rot_y: float = 0.0
    area: str  # interior | exterior

    @field_validator("area")
    @classmethod
    def area_rules(cls, v: str) -> str:
        if v not in ("interior", "exterior"):
            raise ValueError("Khu vực đồ phải là 'interior' hoặc 'exterior'.")
        return v


class HomeLayoutIn(BaseModel):
    items: list[PlacedItem]


class HomeLayoutOut(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    room_id: str
    player_id: str
    items: list[PlacedItem] = []
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


def layout_out(doc: dict) -> HomeLayoutOut:
    updated = doc.get("updated_at")
    if updated is not None and updated.tzinfo is None:
        updated = updated.replace(tzinfo=timezone.utc)
    return HomeLayoutOut(
        id=doc["id"],
        room_id=doc["room_id"],
        player_id=doc["player_id"],
        items=doc.get("items", []),
        updated_at=updated or datetime.now(timezone.utc),
    )
