"""Restricted synthetic demo entry point."""
import os
import secrets
import base64
from pathlib import Path
from fastapi import Request
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from .main import app

password = os.environ.get("COCONUT_DEMO_PASSWORD", "")
if len(password) < 16:
    raise RuntimeError("Set COCONUT_DEMO_PASSWORD to at least 16 characters")
expected = "Basic " + base64.b64encode(("demo:" + password).encode()).decode()
dist = Path(__file__).resolve().parents[2] / "frontend" / "frontend" / "dist"
if not (dist / "index.html").is_file():
    raise RuntimeError("Build frontend first")

@app.middleware("http")
async def demo_access(request: Request, call_next):
    if not secrets.compare_digest(request.headers.get("authorization", "").encode(), expected.encode()):
        return PlainTextResponse("Demo authentication required", status_code=401,
                                 headers={"WWW-Authenticate": 'Basic realm="Coconut Pay Demo"'})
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
