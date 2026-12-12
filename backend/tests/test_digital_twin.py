from app.digital_twin import simulate

def test_stateful_simulation_accounting():
    for scenario in ("normal", "rush", "outage", "shortage"):
        result = simulate(scenario, count=40)
        for stats in result["strategies"].values():
            assert stats["completed"] + stats["failed"] + stats["blocked"] == 40
            assert 0 <= stats["completion_rate"] <= 1
            assert all(p["liquidity"] >= 0 and p["pending"] == 0 for p in stats["providers"])

def test_simulation_reproducible():
    assert simulate("rush", count=20) == simulate("rush", count=20)
