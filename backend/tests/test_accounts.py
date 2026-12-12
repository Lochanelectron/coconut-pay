"""Account ownership tests using mocked Google verification, never accepting client-provided identity."""
from fastapi.testclient import TestClient
from app import main, accounts
from google.oauth2 import id_token

def test_one_user_both_roles_and_private_history(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "DB", str(tmp_path / "google.db"))
    monkeypatch.setenv("COCONUT_GOOGLE_CLIENT_ID", "test-client-id")
    monkeypatch.setenv("COCONUT_SESSION_SECRET", "test-session-secret-with-at-least-32-chars")
    monkeypatch.setenv("COCONUT_ROUTING_POLICY", "cheapest")
    def verify(token, request, audience):
        assert audience == "test-client-id"
        return {"iss":"https://accounts.google.com", "sub":token,
                "name": "User " + token, "email":token + "@example.test", "email_verified":True}
    monkeypatch.setattr(id_token, "verify_oauth2_token", verify)
    with TestClient(main.app, base_url="https://testserver") as alice, TestClient(main.app, base_url="https://testserver") as bob:
        for client, user in [(alice, "alice-token-with-20-chars"), (bob, "bobby-token-with-20-chars")]:
            response=client.post("/api/auth/google",json={"credential":user})
            assert response.status_code == 200
            assert response.cookies.get("coconut_session")
        payment=alice.post("/api/payment-intents",json={
            "merchant_name":"Alice Shop","merchant_country":"SG",
            "currency":"SGD","amount":30,
        })
        assert payment.status_code==201
        iid=payment.json()["id"]
        assert alice.post(f"/api/payment-intents/{iid}/quote").status_code==200
        assert alice.post(f"/api/payment-intents/{iid}/confirm").status_code==403
        result=bob.post(f"/api/payment-intents/{iid}/confirm")
        assert result.status_code==200
        tid=result.json()["transaction_id"]
        assert alice.get("/api/account/history?role=merchant").json()[0]["id"]==tid
        assert alice.get("/api/account/history?role=customer").json()==[]
        assert bob.get("/api/account/history?role=customer").json()[0]["id"]==tid
        assert bob.get("/api/account/history?role=merchant").json()==[]
        assert alice.get(f"/api/transactions/{tid}").status_code==200
        assert bob.get(f"/api/transactions/{tid}").status_code==200
        assert alice.post(f"/api/payment-intents/{iid}/confirm").status_code==403
        assert bob.post(f"/api/payment-intents/{iid}/confirm").json()["transaction_id"]==tid

def test_missing_login_rejected(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "DB", str(tmp_path / "nologin.db"))
    monkeypatch.setenv("COCONUT_GOOGLE_CLIENT_ID", "test-client-id")
    monkeypatch.setenv("COCONUT_SESSION_SECRET", "test-session-secret-with-at-least-32-chars")
    with TestClient(main.app) as c:
        assert c.get("/api/account/history?role=merchant").status_code==401
        assert c.post("/api/payment-intents",json={
            "merchant_name":"Shop","merchant_country":"SG",
            "currency":"SGD","amount":30,
        }).status_code==401
