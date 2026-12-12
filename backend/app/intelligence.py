"""Synthetic payment network experiment; never executes or authorizes funds."""
import random
from functools import lru_cache
from sklearn.ensemble import RandomForestClassifier

def workload(seed, count):
    rng = random.Random(seed)
    for _ in range(count):
        amount = rng.uniform(5, 500)
        routes = []
        for name, fee in [('SIM_A', .003), ('SIM_B', .002), ('SIM_C', .001)]:
            queue = rng.uniform(0, 1)
            liquidity = rng.uniform(0, 1000)
            outage = rng.random() < .08
            latency = 1 + 8 * queue
            eligible = not outage and liquidity >= amount
            risk = min(.95, .025 + .65 * queue**2 + .15 * (amount / max(liquidity, amount)))
            success = rng.random() >= risk
            routes.append(dict(provider=name, fee=fee, eligible=eligible, latency=latency,
                               features=[queue, amount / max(liquidity, amount), latency],
                               success=success))
        yield amount, routes

@lru_cache(maxsize=1)
def model():
    rows = [r for _, routes in workload(42, 2500) for r in routes if r['eligible']]
    return RandomForestClassifier(n_estimators=60, max_depth=6, min_samples_leaf=20,
                                  random_state=42, n_jobs=1).fit(
        [r['features'] for r in rows], [int(r['success']) for r in rows])

def benchmark(seed=2026, count=500):
    predictor = model()
    stats = {k: dict(attempted=0, completed=0, cost_sgd=0., latency_seconds=0.) for k in ('cheapest', 'ml_assisted')}
    predictions, labels = [], []
    for amount, routes in workload(seed, count):
        eligible = [r for r in routes if r['eligible']]
        if not eligible:
            continue
        probabilities = predictor.predict_proba([r['features'] for r in eligible])[:, 1]
        for r, p in zip(eligible, probabilities):
            r['predicted_success'] = float(p)
            predictions.append(float(p))
            labels.append(int(r['success']))
        choices = {'cheapest': min(eligible, key=lambda r:r['fee']),
                   'ml_assisted': min(eligible, key=lambda r: r['fee']*100 + r['latency']*.02 + (1-r['predicted_success']))}
        for key, route in choices.items():
            s = stats[key]
            s['attempted'] += 1
            s['completed'] += int(route['success'])
            s['cost_sgd'] += amount * route['fee']
            s['latency_seconds'] += route['latency']
    for s in stats.values():
        n = max(1, s['attempted'])
        s['completion_rate'] = round(s['completed']/n, 4)
        s['cost_sgd'] = round(s['cost_sgd'], 2)
        s['mean_latency_seconds'] = round(s.pop('latency_seconds')/n, 3)
    return {'mode':'synthetic_experiment', 'model':'RandomForestClassifier',
            'training_seed':42, 'evaluation_seed':seed, 'requests':count,
            'no_eligible_route':count-stats['cheapest']['attempted'],
            'brier_score':round(sum((p-y)**2 for p,y in zip(predictions,labels))/max(1,len(labels)),4),
            'strategies':stats,
            'limitations':'Independent synthetic requests; no live telemetry, settlement, or shared liquidity depletion.'}
