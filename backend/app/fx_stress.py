"""Historical scenario analysis, not a forecast or executable FX quote."""
import math
from decimal import Decimal
from .main import db, read, money, now
import json
from fastapi import HTTPException

def stress(amount=1000, horizon=1):
    with db() as c:
        snapshot=read(c,'fx_snapshot','SGD-INR')
        rows=[json.loads(r[0]) for r in c.execute("SELECT body FROM records WHERE kind='fx_observation'")]
    if not snapshot:
        raise HTTPException(503,'Ingest FX observations first')
    rows=sorted((r for r in rows if r['base']=='SGD' and r['quote']=='INR'),key=lambda r:r['date'])
    from datetime import date
    rates={date.fromisoformat(r['date']):r['rate'] for r in rows}
    from datetime import timedelta
    moves=sorted(rates[d+timedelta(days=horizon)]/v-1 for d,v in rates.items()
                 if d+timedelta(days=horizon) in rates)
    if len(moves)<30:
        raise HTTPException(503,'Insufficient FX history')
    reference=Decimal(str(snapshot['latest_rate']))
    notional=Decimal(str(amount))*reference
    def scenario(q):
        move=moves[math.ceil(q*len(moves))-1] if q else moves[0]
        return {'relative_change':move,'cost_inr':float(money(notional*(1+Decimal(str(move))))),
                'additional_cost_inr':float(money(notional*Decimal(str(move))))}
    return {'mode':'historical_scenario_analysis','amount_sgd':amount,'horizon_calendar_days':horizon,
            'reference_rate':float(reference),'reference_date':snapshot['latest_date'],
            'source':snapshot['source'],'observations':len(moves),'base_cost_inr':float(money(notional)),
            'scenarios':{name:scenario(q) for name,q in [('historical_min',0),('median',.5),('p95',.95),('historical_max',1)]},
            'limitations':'Overlapping historical calendar-day moves; not a probability forecast. Assumes unhedged fixed SGD obligation and no provider spread.'}
