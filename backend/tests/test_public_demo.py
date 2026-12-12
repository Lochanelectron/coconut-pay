"""Public demo access regression checks."""
import importlib
import sys
from fastapi.testclient import TestClient

def load_deploy(monkeypatch, tmp_path, public):
    from app import main
    monkeypatch.setattr(main, "DB", str(tmp_path / "test.db"))
    monkeypatch.setenv("COCONUT_DEMO_PASSWORD", "a-demo-password-over-16-chars")
    monkeypatch.setenv("COCONUT_PUBLIC_DEMO", str(public).lower())
    sys.modules.pop("app.deploy", None)
    return importlib.import_module("app.deploy").app

def test_public_demo_login_not_required(monkeypatch, tmp_path):
    app=load_deploy(monkeypatch,tmp_path,True)
    client=TestClient(app)
    assert client.get("/").status_code == 200
    assert client.get("/health").status_code == 200
    assert client.get("/api/transactions").status_code == 404
    assert client.get("/api/intelligence/benchmark").status_code == 404
    assert client.get("/openapi.json").status_code == 404

def test_protected_mode_still_requires_password(monkeypatch,tmp_path):
    app=load_deploy(monkeypatch,tmp_path,False)
    assert TestClient(app).get("/health").status_code==401
