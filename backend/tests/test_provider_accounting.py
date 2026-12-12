from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from app import main


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(main, 'DB', str(tmp_path / 'test.db'))
    with TestClient(main.app) as c:
        yield c


def intent(client, amount=100):
    response = client.post('/api/payment-intents', json={
        'merchant_name': 'Synthetic test merchant',
        'merchant_country': 'SG', 'currency': 'SGD', 'amount': amount
    })
    assert response.status_code == 201
    iid = response.json()['id']
    assert client.post(f'/api/payment-intents/{iid}/quote').status_code == 200
    return iid


def confirm(client, iid):
    return client.post(f'/api/payment-intents/{iid}/confirm')


def test_reservation_and_completion(client, monkeypatch):
    iid = intent(client)
    response = confirm(client, iid)
    assert response.status_code == 200
    tid = response.json()['transaction_id']
    with main.db() as c:
        p = main.require(c, 'provider', 'SIM_B')
        assert p['available_minor'] == {'SGD': 990000, 'INR': 62500000}
        assert p['pending'] == 1
        assert main.require(c, 'reservation', tid)['status'] == 'RESERVED'
    assert confirm(client, iid).json() == response.json()
    future = main.now() + timedelta(seconds=3)
    monkeypatch.setattr(main, 'now', lambda: future)
    for _ in range(2):
        assert client.get(f'/api/transactions/{tid}').json()['status'] == 'COMPLETED'
    with main.db() as c:
        p = main.require(c, 'provider', 'SIM_B')
        assert p['pending'] == 0
        assert p['available_minor']['SGD'] == 990000
        assert main.require(c, 'reservation', tid)['status'] == 'CONSUMED'
        assert c.execute("SELECT COUNT(*) FROM records WHERE kind='reservation'").fetchone()[0] == 1


def test_insufficient_liquidity(client):
    iid = intent(client, 10001)
    assert confirm(client, iid).status_code == 503
    with main.db() as c:
        assert c.execute("SELECT COUNT(*) FROM records WHERE kind='reservation'").fetchone()[0] == 0
        assert main.read(c, 'confirmation', iid) is None


def test_concurrent_confirmations(client):
    ids = [intent(client, 10000) for _ in range(3)]
    with ThreadPoolExecutor(max_workers=3) as pool:
        responses = list(pool.map(lambda iid: confirm(client, iid), ids))
    assert sorted(r.status_code for r in responses) == [200, 200, 503]
    with main.db() as c:
        for name in ('SIM_A', 'SIM_B'):
            assert main.require(c, 'provider', name)['available_minor']['SGD'] == 0
        assert c.execute("SELECT COUNT(*) FROM records WHERE kind='reservation'").fetchone()[0] == 2


def test_concurrent_duplicate_confirmation(client):
    iid = intent(client)
    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(lambda _: confirm(client, iid), range(4)))
    assert all(r.status_code == 200 for r in responses)
    assert len({r.json()['transaction_id'] for r in responses}) == 1
    with main.db() as c:
        assert main.require(c, 'provider', 'SIM_B')['available_minor']['SGD'] == 990000
        assert c.execute("SELECT COUNT(*) FROM records WHERE kind='reservation'").fetchone()[0] == 1
