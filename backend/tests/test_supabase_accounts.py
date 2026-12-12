"""Supabase account ownership tests, with the provider verification stubbed."""
import pytest
from fastapi.testclient import TestClient
from app import main, accounts

@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB", str(tmp_path / "auth.sqlite"))
    monkeypatch.setenv("SUPABASE_URL", "https://my-test-project.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
    monkeypatch.setenv("COCONUT_ROUTING_POLICY", "cheapest")
    monkeypatch.setenv("COCONUT_SIM_OUTCOME", "success")
    monkeypatch.setattr(accounts, "current_user", lambda request, **kwargs:
                        {"id": request.headers.get("X-Test-User")} if request.headers.get("X-Test-User") else None)
    with TestClient(main.app) as test:
        yield test

def intent(client, user="merchant1"):
    created=client.post("/api/payment-intents", json={
        "merchant_name": "Synthetic Merchant", "merchant_country": "SG",
        "currency": "SGD", "amount": 10,
    }, headers={"X-Test-User": user})
    assert created.status_code==201
    assert "merchant_user_id" not in created.json()
    iid=created.json()["id"]
    assert client.post(f"/api/payment-intents/{iid}/quote").status_code==200
    return iid

def test_dual_role_private_history_and_no_self_pay(client):
    iid=intent(client,"alice")
    assert client.post(f"/api/payment-intents/{iid}/confirm",
                       headers={"X-Test-User":"alice"}).status_code == 403
    paid=client.post(f"/api/payment-intents/{iid}/confirm",
                     headers={"X-Test-User":"bob"})
    assert paid.status_code==200
    tid=paid.json()["transaction_id"]
    assert client.get("/api/account/history?role=merchant",
                      headers={"X-Test-User":"alice"}).json()[0]["id"]==tid
    assert client.get("/api/account/history?role=customer",
                      headers={"X-Test-User":"bob"}).json()[0]["id"]==tid
    assert client.get("/api/account/history?role=merchant",
                      headers={"X-Test-User":"bob"}).json()==[]
    assert client.get("/api/account/history?role=customer",
                      headers={"X-Test-User":"alice"}).json()==[]
    assert client.get(f"/api/transactions/{tid}",
                      headers={"X-Test-User":"someone-else"}).status_code==403
    assert client.get(f"/api/transactions/{tid}",
                      headers={"X-Test-User":"alice"}).status_code==200
    assert client.post(f"/api/payment-intents/{iid}/confirm",
                       headers={"X-Test-User":"alice"}).status_code==403

def test_identity_from_verified_cookie_not_client_header(tmp_path, monkeypatch):
    monkeypatch.setattr(main,"DB",str(tmp_path/"none.sqlite"))
    monkeypatch.setenv("SUPABASE_URL","https://my-test-project.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY","sb_publishable_test")
    with TestClient(main.app) as test:
        assert test.get("/api/account/history").status_code == 401
        assert test.post("/api/payment-intents", json={
            "merchant_name":"Test", "merchant_country":"SG",
            "currency":"SGD", "amount":10
        }, headers={"X-Test-User":"fake"}).status_code == 401
