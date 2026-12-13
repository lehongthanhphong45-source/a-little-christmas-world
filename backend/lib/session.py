
"""Secure password hashing and cookie-based player sessions."""

import hashlib
import hmac
import os

from fastapi import HTTPException, Request, Response

from lib.db import db

COOKIE_NAME = "gcw_session"
MAX_AGE = 60 * 60 * 24 * 90  # 90 days
HASH_ITERATIONS = 100_000


def hash_password(password: str) -> str:
    salt = os.urandom(16).hex()
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode(), salt.encode(), HASH_ITERATIONS
    ).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, digest = stored.split("$", 1)
    except ValueError:
        return False

    check = hashlib.pbkdf2_hmac(
        "sha256", password.encode(), salt.encode(), HASH_ITERATIONS
    ).hex()
    return hmac.compare_digest(check, digest)


# Temporary compatibility for the old PIN login.
def hash_pin(pin: str) -> str:
    return hash_password(pin)


def verify_pin(pin: str, stored: str) -> bool:
    return verify_password(pin, stored)


def set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        COOKIE_NAME,
        token,
        httponly=True,
        samesite="lax",
        max_age=MAX_AGE,
        path="/",
        secure=os.getenv("COOKIE_SECURE", "false").lower() == "true",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/")


async def player_for_request(request: Request) -> dict | None:
    token = request.cookies.get(COOKIE_NAME)
    if not token:
        return None

    session = await db.sessions.find_one({"token": token})
    if not session:
        return None

    return await db.players.find_one({"id": session["player_id"]})


async def current_player(request: Request) -> dict:
    player = await player_for_request(request)
    if not player:
        raise HTTPException(
            status_code=401,
            detail="Bạn chưa đăng nhập. Hãy đăng nhập để vào làng nhé!",
        )
    return player


async def optional_player(request: Request) -> dict | None:
    return await player_for_request(request)


async def player_for_websocket(websocket) -> dict | None:
    token = websocket.cookies.get(COOKIE_NAME)
    if not token:
        return None

    session = await db.sessions.find_one({"token": token})
    if not session:
        return None

    return await db.players.find_one({"id": session["player_id"]})
