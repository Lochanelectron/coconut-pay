from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from app import main


@pytest.mark.parametrize('outcome,terminal', [
    ('failure','FAILED'),
    ('timeout_failure','FAILED'),
    ('timeout_success','COMPLETED'),
])
def test_reconciliation(tmp_path, monkeypatch, outcome, terminal):
    monkeypatch.setattr(main, 'DB', str(tmp_path / 'test.db'))
    monkeypatch.setenv('COCONUT_SIM_OUTCOME', outcome)
    start = main.now()
    monkeypatch.setattr(main, 'now', lambda: start)
    with TestClient(main.app) as client:
        iid = client.post('/api/payment-intents', json={
            'merchant_name':'Test Cafe','merchant_country':'SG',
            'currency':'SGD','amount':100
        }).json()['id']
        assert client.post(f'/api/payment-intents/{iid}/quote').status_code == 200
        url = f'/api/payment-intents/{iid}/confirm'
        result = client.post(url).json()
        tid = result['transaction_id']
        tx = f'/api/transactions/{tid}'
        monkeypatch.setenv('COCONUT_SIM_OUTCOME','success')
        monkeypatch.setattr(main, 'now', lambda: start + timedelta(seconds=3))
        if outcome.startswith('timeout'):
            assert client.get(tx).json()['status'] == 'UNKNOWN'
            assert client.post(url).json() == result
            with main.db() as c:
                assert main.require(c,'reservation',tid)['status'] == 'RESERVED'
                assert main.require(c,'provider','SIM_B')['pending'] == 1
                assert main.require(c,'provider','SIM_B')['available_minor']['SGD'] == 990000
            monkeypatch.setattr(main, 'now', lambda: start + timedelta(seconds=9))
        for _ in range(2):
            assert client.get(tx).json()['status'] == terminal
        assert client.get(f'/api/payment-intents/{iid}').json()['status'] == terminal
        assert client.post(url).json() == result
        with main.db() as c:
            p = main.require(c,'provider','SIM_B')
            assert p['pending'] == 0
            assert p['available_minor']['SGD'] == (1000000 if terminal=='FAILED' else 990000)
            assert main.require(c,'reservation',tid)['status'] == ('RELEASED' if terminal=='FAILED' else 'CONSUMED')
            assert c.execute("SELECT COUNT(*) FROM records WHERE kind='reservation'").fetchone()[0] == 1
