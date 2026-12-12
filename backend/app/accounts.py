"""Supabase email/password authentication. Checkout stays on our SQLite simulator.

Supabase owns passwords and verifies bearer tokens; the browser only receives
an opaque HttpOnly session cookie. Do not expose Supabase secret/service keys.
"""
import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, EmailStr, Field

from .main import app, db, now, read, save, advance

COOKIE = "coconut_session"
SESSION_SECONDS = 7 * 86400


def config():
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
    if not url or not key:
        return None
    parts = urlsplit(url)
    if parts.scheme != "https" or not parts.hostname or not parts.hostname.endswith(".supabase.co"):
        raise RuntimeError("SUPABASE_URL must be your Supabase project HTTPS API URL")
    return url, key


def call_auth(method, route, *, body=None, token=None):
    url, key = config() or (None, None)
    if not url:
        raise HTTPException(503, "Supabase Auth is not configured")
    headers = {"apikey": key, "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    try:
        with httpx.Client(timeout=8) as client:
            result = client.request(method, url + "/auth/v1/" + route,
                                    headers=headers, json=body)
    except httpx.RequestError as exc:
        raise HTTPException(503, "Authentication service temporarily unavailable") from exc
    if not result.is_success:
        if result.status_code in (400, 401, 403, 422):
            raise HTTPException(401 if token else 400, "Invalid credentials or authentication request")
        if result.status_code == 429:
            raise HTTPException(429, "Too many sign-in attempts. Try later.")
        raise HTTPException(503, "Authentication provider unavailable")
    return result.json()


class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


def public_user(user):
    return {"id": user["id"], "email": user.get("email", "")}


def session_key(token):
    return hashlib.sha256(token.encode()).hexdigest()


def issue_session(payload):
    user = payload.get("user") or {}
    if not user.get("id") or not payload.get("access_token") or not payload.get("refresh_token"):
        raise HTTPException(401, "Verify your email before signing in")
    # Force actual verification by the Supabase Auth server, not decoded claims.
    verified = call_auth("GET", "user", token=payload["access_token"])
    if verified.get("id") != user["id"]:
        raise HTTPException(401, "Could not verify the authenticated account")
    raw = secrets.token_urlsafe(48)
    now_ts = now().timestamp()
    record = {"user_id": verified["id"], "email": verified.get("email", ""),
              "access_token": payload["access_token"], "refresh_token": payload["refresh_token"],
              "expires_at": now_ts + max(30, int(payload.get("expires_in", 3600))),
              "valid_until": now_ts + SESSION_SECONDS}
    with db() as c:
        save(c, "session", session_key(raw), record)
    response = JSONResponse({"user": public_user(verified)})
    response.set_cookie(COOKIE, raw, max_age=SESSION_SECONDS, secure=True,
                        httponly=True, samesite="lax", path="/")
    return response


def current_user(request: Request, *, required=True):
    if not config():
        if required:
            raise HTTPException(503, "Authentication is not configured")
        return None
    raw = request.cookies.get(COOKIE)
    if not raw:
        if required:
            raise HTTPException(401, "Sign in to continue")
        return None
    key = session_key(raw)
    with db() as c:
        record = read(c, "session", key)
    if not record or record["valid_until"] <= now().timestamp():
        if required:
            raise HTTPException(401, "Session expired; sign in again")
        return None
    if record["expires_at"] - now().timestamp() < 60:
        try:
            updated = call_auth("POST", "token?grant_type=refresh_token",
                                body={"refresh_token": record["refresh_token"]})
        except HTTPException as exc:
            if exc.status_code != 503:
                with db() as c:
                    c.execute("DELETE FROM records WHERE kind='session' AND id=?", (key,))
                if required:
                    raise HTTPException(401, "Session expired; sign in again") from exc
                return None
            raise
        record["access_token"] = updated["access_token"]
        record["refresh_token"] = updated["refresh_token"]
        record["expires_at"] = now().timestamp() + updated.get("expires_in", 3600)
        with db() as c:
            save(c, "session", key, record)
    try:
        verified = call_auth("GET", "user", token=record["access_token"])
    except HTTPException as exc:
        if exc.status_code == 401:
            with db() as c:
                c.execute("DELETE FROM records WHERE kind='session' AND id=?", (key,))
        if not required and exc.status_code == 401:
            return None
        raise
    if verified.get("id") != record["user_id"]:
        raise HTTPException(401, "Account verification mismatch")
    return public_user(verified)


@app.get("/api/auth/config")
def auth_config():
    return {"enabled": bool(config())}


@app.post("/api/auth/signup")
def auth_signup(body: Credentials):
    data = call_auth("POST", "signup",
                     body={"email": str(body.email), "password": body.password})
    if data.get("access_token"):
        return issue_session(data)
    return {"confirmation_required": True,
            "message": "Check your email to confirm your account, then sign in."}


@app.post("/api/auth/login")
def auth_login(body: Credentials):
    data = call_auth("POST", "token?grant_type=password",
                     body={"email": str(body.email), "password": body.password})
    return issue_session(data)


@app.get("/api/auth/me")
def auth_me(request: Request):
    return {"enabled": bool(config()), "user": current_user(request, required=False)}


@app.post("/api/auth/logout")
def auth_logout(request: Request):
    raw = request.cookies.get(COOKIE)
    if raw:
        with db() as c:
            c.execute("DELETE FROM records WHERE kind='session' AND id=?", (session_key(raw),))
    result = JSONResponse({"ok": True})
    result.delete_cookie(COOKIE, path="/", secure=True, httponly=True, samesite="lax")
    return result


@app.get("/api/account/history")
def account_history(request: Request, role: str = "customer"):
    user = current_user(request)
    if role not in ("customer", "merchant"):
        raise HTTPException(400, "Unsupported role")
    import json
    owner_key = "customer_user_id" if role == "customer" else "merchant_user_id"
    with db() as c:
        rows = c.execute("SELECT body FROM records WHERE kind='transaction'").fetchall()
        owned = []
        for row in rows:
            transaction = json.loads(row[0])
            if transaction.get(owner_key) == user["id"]:
                updated = advance(c, transaction)
                owned.append({k: v for k, v in updated.items()
                              if k not in ("customer_user_id", "merchant_user_id")})
        return sorted(owned, key=lambda t: t["created_at"], reverse=True)
