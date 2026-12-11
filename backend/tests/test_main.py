from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_home():
    response = client.get("/")

    assert response.status_code == 200
    assert response.json()["name"] == "Coconut Pay"


def test_health():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "healthy"
    assert response.json()["real_payments_enabled"] is False


def test_corridors():
    response = client.get("/api/corridors")

    assert response.status_code == 200

    corridors = response.json()["corridors"]

    assert len(corridors) == 2

    for corridor in corridors:
        assert "QR" in corridor["acceptance_methods"]
        assert "NFC" in corridor["acceptance_methods"]
