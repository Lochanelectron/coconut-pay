"""Restricted synthetic demo entry point."""
import os
import secrets
import base64
import time
from collections import deque
from pathlib import Path
from fastapi import Request
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from .main import app
from . import accounts  # Register Google login and account-owned history endpoints

public_demo = os.environ.get("COCONUT_PUBLIC_DEMO", "false").lower() == "true"
password = os.environ.get("COCONUT_DEMO_PASSWORD", "")
if not public_demo and len(password) < 16:
    raise RuntimeError("Set COCONUT_DEMO_PASSWORD to at least 16 characters")
expected = "Basic " + base64.b64encode(("demo:" + password).encode()).decode()
post_windows = {}
global_posts = deque()
dist = Path(__file__).resolve().parents[2] / "frontend" / "frontend" / "dist"
if not (dist / "index.html").is_file():
    raise RuntimeError("Build frontend first")

@app.middleware("http")
async def demo_access(request: Request, call_next):
    if not public_demo and not secrets.compare_digest(request.headers.get("authorization", "").encode(), expected.encode()):
        return PlainTextResponse("Demo authentication required", status_code=401,
                                 headers={"WWW-Authenticate": 'Basic realm="Coconut Pay Demo"'})
    # Public demo exposes only the necessary checkout surface; keep experimental
    # endpoints and schema browsers private until proper authorization exists.
    if public_demo and (request.url.path == "/api/transactions" or
                        request.url.path.startswith("/api/intelligence/") or
                        request.url.path.startswith("/api/analytics/") or
                        request.url.path in ("/docs", "/redoc", "/openapi.json")):
        return PlainTextResponse("Not available on public demo", status_code=404)
    if public_demo and request.method == "POST":
        tick = time.monotonic()
        while global_posts and global_posts[0] < tick - 60:
            global_posts.popleft()
        if len(global_posts) >= 120:
            return PlainTextResponse("Demo busy, retry shortly", status_code=429)
        global_posts.append(tick)
        # In-process limits are a basic abuse guard, not distributed protection.
    if request.method not in ("GET", "HEAD", "OPTIONS"):
        origin = request.headers.get("origin")
        host = request.headers.get("host")
        if origin and origin not in (f"https://{host}", f"http://{host}"):
            return PlainTextResponse("Invalid origin", status_code=403)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response

app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

@app.get("/")
def frontend_home():
    return FileResponse(dist / "index.html")

# Existing API root is registered first; replace it with the frontend route.
app.router.routes[:] = [r for r in app.router.routes if not (getattr(r,"path",None)=="/" and getattr(r,"endpoint",None).__name__=="home")]

@app.get("/{path:path}")
def frontend_route(path: str):
    if path.startswith("api/"):
        return PlainTextResponse("Not found", status_code=404)
    target = (dist / path).resolve()
    if target.is_relative_to(dist) and target.is_file():
        return FileResponse(target)
    return FileResponse(dist / "index.html")
