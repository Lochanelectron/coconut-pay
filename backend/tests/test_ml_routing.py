"""AI router tests using a deterministic fake predictor, not real provider success."""
import numpy as np
from fastapi.testclient import TestClient
from app import main, intelligence

def test_ml_routes_away_from_congestion(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB", str(tmp_path / "routing.db"))
    monkeypatch.setenv("COCONUT_ROUTING_POLICY", "ml_assisted")
    monkeypatch.setenv("COCONUT_SIM_OUTCOME", "success")
    class Predictor:
        def predict_proba(self, features):
            # Higher reliability for idle providers.
            return np.array([[min(0.99, queue), 1-min(0.99, queue)] for queue, _, _ in features])
    monkeypatch.setattr(intelligence, "model", lambda: Predictor())
    with main.db() as c:
        ps=main.providers(c)
        b=next(p for p in ps if p["id"] == "SIM_B")
        b["pending"]=59
        main.save(c,"provider",b["id"],b)
    with TestClient(main.app) as client:
        resp=client.post("/api/payment-intents",json={
            "merchant_name":"Synthetic cafe", "merchant_country":"SG",
            "currency":"SGD", "amount":100
        })
        assert resp.status_code == 201
        iid=resp.json()["id"]
        assert client.post(f"/api/payment-intents/{iid}/quote").status_code==200
        paid=client.post(f"/api/payment-intents/{iid}/confirm")
        assert paid.status_code==200
        tid=paid.json()["transaction_id"]
        assert client.get(f"/api/transactions/{tid}").json()["provider"]=="SIM_A"
        with main.db() as c:
            audit=main.require(c,"routing_decision",tid)
            assert audit["policy"]=="ml_assisted"
            assert audit["selected"]=="SIM_A"
            assert len(audit["candidates"])==2
            assert all("predicted_success" in p for p in audit["candidates"])
            assert main.require(c,"provider","SIM_C")["online"] is False
            assert main.require(c,"reservation",tid)["provider"]=="SIM_A"
