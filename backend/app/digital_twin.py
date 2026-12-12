"""Stateful synthetic network simulation, isolated from checkout."""
import random
import heapq
from .intelligence import model

def simulate(scenario="normal", seed=2027, count=300, snapshot=None):
    initial = snapshot if snapshot is not None else [dict(name=f"SIM_{name}", fee=fee, liquidity=1000., pending=0, capacity=8, online=True) for name, fee in zip("ABC", (.003,.002,.001))]
    rng = random.Random(seed)
    demand = [(rng.uniform(5, 100), [rng.random() for _ in range(len(initial))]) for _ in range(count)]
    predictor = model()
    results = {}
    for strategy in ("cheapest", "ml_assisted"):
        providers = [dict(p, ceiling=p["liquidity"], reserved=0.) for p in initial]
        events = []
        completed = failed = blocked = 0
        cost = latency_sum = 0.
        trace = []
        def settle(until):
            nonlocal completed, failed
            while events and events[0][0] <= until:
                _, _, index, amount, success = heapq.heappop(events)
                p = providers[index]
                p["pending"] -= 1
                p["reserved"] -= amount
                if success:
                    completed += 1
                else:
                    failed += 1
                    p["liquidity"] += amount
        for i, (amount, draws) in enumerate(demand):
            t = i * (.35 if scenario == "rush" else 1.5)
            settle(t)
            # Scheduled synthetic replenishment, identical for both policies.
            if i and i % 20 == 0:
                for p in providers:
                    p["liquidity"] = min(max(0., p["ceiling"]-p["reserved"]), p["liquidity"] + (100 if scenario == "shortage" else 400))
            candidates = []
            for j,p in enumerate(providers):
                if not p["online"] or (scenario == "outage" and j == 1 and count//3 <= i < 2*count//3) or p["liquidity"] < amount or p["pending"] >= p["capacity"]:
                    continue
                queue = p["pending"]/p["capacity"]
                ratio = amount/p["liquidity"]
                latency = 1+8*queue
                prob = float(predictor.predict_proba([[queue,ratio,latency]])[0,1])
                candidates.append((j,p,queue,ratio,latency,prob))
            if not candidates:
                blocked += 1
            else:
                j,p,q,ratio,latency,prob = min(candidates,key=lambda x: x[1]["fee"] if strategy=="cheapest" else x[1]["fee"]*100+x[4]*.02+1-x[5])
                risk = min(.95,.025+.65*q*q+.15*ratio)
                success = draws[j] >= risk
                p["liquidity"] -= amount
                p["pending"] += 1
                p["reserved"] += amount
                cost += amount*p["fee"]
                latency_sum += latency
                heapq.heappush(events,(t+latency,i,j,amount,success))
            if i%20==0:
                trace.append({"request":i,"providers":[dict(p) for p in providers]})
        settle(float("inf"))
        results[strategy] = dict(completed=completed,failed=failed,blocked=blocked,
            completion_rate=round(completed/count,4),cost_sgd=round(cost,2),
            mean_latency_seconds=round(latency_sum/max(1,count-blocked),3),
            providers=providers,trace=trace)
    return dict(mode="stateful_synthetic_simulation",scenario=scenario,seed=seed,requests=count,
                snapshot_source="checkout" if snapshot is not None else "synthetic_default", initial_providers=initial,
                strategies=results,limitations="Synthetic SGD-equivalent balances, scheduled replenishment and modeled outcomes; no real settlement or telemetry.")
