import pytest
from fastapi.testclient import TestClient
from app import main

client = TestClient(main.app)


@pytest.fixture(autouse=True)
def isolated_database(tmp_path, monkeypatch):
    monkeypatch.setattr(
        main, "DB", str(tmp_path / "test.db")
    )


def create_intent(country="SG", currency="SGD", amount=15):
    response = client.post(
        "/api/payment-intents",
        json={
            "merchant_name": "Coconut Cafe",
            "merchant_country": country,
            "amount": amount,
            "currency": currency,
        },
    )

    assert response.status_code == 201
    return response.json()["id"]


def test_create_payment_intent():
    intent_id = create_intent()

    response = client.get(
        f"/api/payment-intents/{intent_id}"
    )

    assert response.status_code == 200
    assert response.json()["status"] == "CREATED"


def test_india_to_singapore_quote():
    intent_id = create_intent()

    response = client.post(
        f"/api/payment-intents/{intent_id}/quote"
    )

    assert response.status_code == 200

    quote = response.json()

    assert quote["source_currency"] == "INR"
    assert quote["exchange_rate"] == 62.5
    assert quote["converted_amount"] == 937.5
    assert quote["service_fee"] == 3.75
    assert quote["total_payable"] == 941.25


def test_singapore_to_india_quote():
    intent_id = create_intent(
        country="IN",
        currency="INR",
        amount=625,
    )

    response = client.post(
        f"/api/payment-intents/{intent_id}/quote"
    )

    assert response.status_code == 200

    quote = response.json()

    assert quote["source_currency"] == "SGD"
    assert quote["converted_amount"] == 10
    assert quote["total_payable"] == 10.04


def test_idempotent_confirmation():
    intent_id = create_intent()

    client.post(
        f"/api/payment-intents/{intent_id}/quote"
    )

    first = client.post(
        f"/api/payment-intents/{intent_id}/confirm"
    )

    second = client.post(
        f"/api/payment-intents/{intent_id}/confirm"
    )

    assert first.status_code == 200
    assert second.status_code == 200

    assert (
        first.json()["transaction_id"]
        == second.json()["transaction_id"]
    )

    transactions = client.get(
        "/api/transactions"
    ).json()

    assert len(transactions) == 1


def test_confirmation_without_quote():
    intent_id = create_intent()

    response = client.post(
        f"/api/payment-intents/{intent_id}/confirm"
    )

    assert response.status_code == 409


def test_invalid_currency():
    response = client.post(
        "/api/payment-intents",
        json={
            "merchant_name": "Test Cafe",
            "merchant_country": "SG",
            "amount": 15,
            "currency": "INR",
        },
    )

    assert response.status_code == 400


def test_analytics():
    response = client.get(
        "/api/analytics/summary"
    )

    assert response.status_code == 200
    assert response.json()["total_transactions"] == 0
