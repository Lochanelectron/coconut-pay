"""Google Identity Services login and persistent dual-role accounts (synthetic demo)."""
import os
from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
from pydantic import BaseModel, Field
from .main import app, db, now, read, save, advance

COOKIE = "coconut_session"
SESSION_AGE = 7 * 86400

def enabled():
    return bool(os.getenv("COCONUT_GOOGLE_CLIENT_ID"))

def signer():
    key = os.getenv("COCONUT_SESSION_SECRET", "")
    if len(key) < 32:
        raise RuntimeError("COCONUT_SESSION_SECRET must be at least 32 characters when Google sign-in is enabled")
    return URLSafeTimedSerializer(key, salt="coconut-login-v1")

def current_user(request: Request, required=True):
    if not enabled():
        if required:
            raise HTTPException(503, "Google sign-in not configured")
        return None
    token = request.cookies.get(COOKIE)
    if token:
        try:
            sub = signer().loads(token, max_age=SESSION_AGE)
            if isinstance(sub, str) and sub:
                with db() as c:
                    user = read(c, "user", sub)
                    if user:
                        return user
        except (BadSignature, SignatureExpired):
            pass
    if required:
        raise HTTPException(401, "Sign in with Google to continue")
    return None

class GoogleCredential(BaseModel):
    credential: str = Field(min_length=20, max_length=10000)

@app.get("/api/auth/config")
def auth_config():
    return {"enabled": enabled(), "client_id": os.getenv("COCONUT_GOOGLE_CLIENT_ID", "")}

@app.post("/api/auth/google")
def google_login(body: GoogleCredential):
    if not enabled():
        raise HTTPException(503, "Google sign-in not configured")
    from google.oauth2 import id_token
    from google.auth.transport import requests
    try:
        claims = id_token.verify_oauth2_token(
            body.credential, requests.Request(), os.environ["COCONUT_GOOGLE_CLIENT_ID"]
        )
    except Exception as exc:
        # Google SDK may raise network errors; do not leak token or diagnostics.
        raise HTTPException(401, "Google identity verification failed") from exc
    if claims.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        raise HTTPException(401, "Unexpected identity issuer")
    if claims.get("email_verified") is not True:
        raise HTTPException(401, "A verified Google email is required")
    sub = claims.get("sub")
    if not isinstance(sub, str) or not sub:
        raise HTTPException(401, "Missing Google subject")
    user = {"id": sub, "name": claims.get("name", ""),
            "email": claims.get("email", ""), "picture": claims.get("picture", ""),
            "email_verified": bool(claims.get("email_verified")),
            "updated_at": now().isoformat()}
    with db() as c:
        old = read(c, "user", sub)
        user["created_at"] = old["created_at"] if old else now().isoformat()
        save(c, "user", sub, user)
    response = JSONResponse({"user": user})
    response.set_cookie(COOKIE, signer().dumps(sub), max_age=SESSION_AGE,
                        httponly=True, secure=True, samesite="lax", path="/")
    return response

@app.get("/api/auth/me")
def auth_me(request: Request):
    return {"enabled": enabled(), "user": current_user(request, required=False)}

@app.post("/api/auth/logout")
def auth_logout():
    response = JSONResponse({"ok": True})
    response.delete_cookie(COOKIE, path="/", secure=True, httponly=True, samesite="lax")
    return response

@app.get("/api/account/history")
def account_history(request: Request, role: str = "customer"):
    user = current_user(request)
    if role not in ("customer", "merchant"):
        raise HTTPException(400, "Role must be customer or merchant")
    with db() as c:
        rows = c.execute("SELECT body FROM records WHERE kind='transaction'").fetchall()
        import json
        owned = []
        for row in rows:
            t = json.loads(row[0])
            if t.get("customer_user_id" if role == "customer" else "merchant_user_id") == user["id"]:
                owned.append(advance(c, t))
        return sorted(({k: v for k, v in t.items() if k not in ("customer_user_id", "merchant_user_id")} for t in owned), key=lambda t:t["created_at"], reverse=True)
