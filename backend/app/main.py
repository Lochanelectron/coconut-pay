import os
import sqlite3
import json
from contextlib import contextmanager
from datetime import datetime, timezone, timedelta
from decimal import Decimal, ROUND_HALF_UP
from uuid import uuid4
from typing import Literal
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title='Coconut Pay', version='0.2.0')
app.add_middleware(CORSMiddleware, allow_origins=os.getenv('CORS_ORIGINS','http://localhost:5173,http://127.0.0.1:5173').split(','), allow_methods=['GET','POST'], allow_headers=['*'])
DB = os.getenv('COCONUT_DB','coconut.db')
RATE = Decimal('62.5')

def now(): return datetime.now(timezone.utc)
def money(x): return Decimal(x).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
def num(x): return float(x)

@contextmanager
def db():
    con = sqlite3.connect(DB, timeout=15)
    try:
        con.execute('CREATE TABLE IF NOT EXISTS records (kind TEXT, id TEXT, body TEXT NOT NULL, PRIMARY KEY(kind,id))')
        con.commit()
        con.execute('BEGIN IMMEDIATE')
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise
    finally: con.close()

def read(c,k,i):
    row=c.execute('SELECT body FROM records WHERE kind=? AND id=?',(k,i)).fetchone()
    return json.loads(row[0]) if row else None

def save(c,k,i,obj):
    c.execute('INSERT INTO records VALUES (?,?,?) ON CONFLICT(kind,id) DO UPDATE SET body=excluded.body',(k,i,json.dumps(obj)))

def require(c,k,i):
    obj=read(c,k,i)
    if obj is None: raise HTTPException(404,'Record not found')
    return obj


# Synthetic provider balances are separate for each destination currency.
def providers(c):
    result=[]
    for name, online, fee, capacity in [('SIM_A',True,'0.003',100),('SIM_B',True,'0.002',60),('SIM_C',False,'0.001',40)]:
        p=read(c,'provider',name)
        if p is None:
            p={'id':name,'online':online,'fee_rate':fee,'capacity':capacity,'pending':0,
               'available_minor':{'SGD':1000000,'INR':62500000},
               'provenance':'synthetic','updated_at':now().isoformat()}
            save(c,'provider',name,p)
        result.append(p)
    return result

def reserve_provider(c,payment,tid):
    currency=payment['currency']
    amount=int(money(str(payment['amount']))*100)
    eligible=[p for p in providers(c) if p['online'] and p['pending']<p['capacity']
              and p['available_minor'][currency]>=amount]
    if not eligible: raise HTTPException(503,'No eligible simulated provider')
    policy=os.getenv('COCONUT_ROUTING_POLICY','cheapest')
    if policy not in ('cheapest','ml_assisted'):
        raise HTTPException(503,'Invalid routing configuration')
    candidates=[]
    for route in eligible:
        queue=route['pending']/route['capacity']
        ratio=amount/route['available_minor'][currency]
        candidates.append({'provider':route['id'],'fee':float(route['fee_rate']),
                           'features':[queue,ratio,1+8*queue]})
    if policy=='ml_assisted':
        from .intelligence import model
        probabilities=model().predict_proba([r['features'] for r in candidates])[:,1]
        for route,probability in zip(candidates,probabilities):
            route['predicted_success']=float(probability)
            route['score']=route['fee']*100+route['features'][2]*.02+1-float(probability)
        selected=min(candidates,key=lambda r:(r['score'],r['provider']))
    else:
        selected=min(candidates,key=lambda r:(r['fee'],r['provider']))
    p=next(route for route in eligible if route['id']==selected['provider'])
    save(c,'routing_decision',tid,{'policy':policy,'selected':p['id'],
         'candidates':candidates,'provenance':'synthetic','created_at':now().isoformat()})
    p['available_minor'][currency]-=amount
    p['pending']+=1
    p['updated_at']=now().isoformat()
    save(c,'provider',p['id'],p)
    save(c,'reservation',tid,{'provider':p['id'],'currency':currency,'amount_minor':amount,'status':'RESERVED'})
    return p['id'],Decimal(p['fee_rate'])

def finish_reservation(c,tid,status):
    if status not in ('COMPLETED','FAILED'): raise ValueError('Nonterminal reservation outcome')
    reservation=read(c,'reservation',tid)
    if not reservation or reservation['status']!='RESERVED': return
    p=require(c,'provider',reservation['provider'])
    p['pending']-=1
    if status=='FAILED':
        p['available_minor'][reservation['currency']]+=reservation['amount_minor']
    reservation['status']='CONSUMED' if status=='COMPLETED' else 'RELEASED'
    p['updated_at']=now().isoformat()
    save(c,'provider',p['id'],p)
    save(c,'reservation',tid,reservation)


class Intent(BaseModel):
    merchant_name: str = Field(min_length=1,max_length=100)
    merchant_country: Literal['SG','IN']
    amount: Decimal = Field(gt=0,max_digits=12,decimal_places=2)
    currency: Literal['SGD','INR']

@app.get('/')
def home(): return {'name':'Coconut Pay','message':'The coconut is alive!','version':'0.2.0'}
@app.get('/health')
def health(): return {'status':'healthy','mode':'simulation','real_payments_enabled':False}
@app.get('/api/corridors')
def corridors():
    return {'corridors':[{'source':a,'destination':b,'source_currency':x,'destination_currency':y,'acceptance_methods':['QR','NFC']} for a,b,x,y in [('India','Singapore','INR','SGD'),('Singapore','India','SGD','INR')]]}

@app.post('/api/payment-intents',status_code=201)
def create(p:Intent, request: Request):
    if p.currency != {'SG':'SGD','IN':'INR'}[p.merchant_country]: raise HTTPException(400,'Country and currency mismatch')
    if not p.merchant_name.strip(): raise HTTPException(400,'Merchant name required')
    from .accounts import current_user
    merchant=current_user(request, required=True) if os.getenv('COCONUT_GOOGLE_CLIENT_ID') else None
    i=str(uuid4()); obj={**p.model_dump(mode='json'),'merchant_name':p.merchant_name.strip(),'amount':num(p.amount),'id':i,'status':'CREATED'}
    if merchant: obj['merchant_user_id']=merchant['id']
    with db() as c: save(c,'intent',i,obj)
    return {k:v for k,v in obj.items() if k != 'merchant_user_id'}

@app.get('/api/payment-intents/{id}')
def get_intent(id:str):
    with db() as c:
        p=require(c,'intent',id)
        return {k:v for k,v in p.items() if k != 'merchant_user_id'}

@app.post('/api/payment-intents/{id}/quote')
def quote(id:str):
    with db() as c:
        p=require(c,'intent',id)
        if read(c,'confirmation',id): raise HTTPException(409,'Already confirmed')
        mode=os.getenv('COCONUT_FX_MODE','fixed')
        reference=RATE
        provenance={'mode':'fixed','reference_rate':num(RATE)}
        if mode=='observed':
            snapshot=read(c,'fx_snapshot','SGD-INR')
            if not snapshot:
                raise HTTPException(503,'FX observations unavailable')
            age=(now().date()-datetime.fromisoformat(snapshot['latest_date']).date()).days
            reference=Decimal(str(snapshot['latest_rate']))
            if not 0<=age<=7 or not reference.is_finite() or reference<=0:
                raise HTTPException(503,'FX observations invalid or stale')
            provenance={'mode':'observed','reference_rate':num(reference),
                        'source':snapshot['source'],'date':snapshot['latest_date']}
        elif mode!='fixed':
            raise HTTPException(503,'Invalid FX configuration')
        rate=reference if p['currency']=='SGD' else 1/reference
        converted=money(Decimal(str(p['amount']))*rate)
        if converted<=0: raise HTTPException(400,'Amount too small after conversion')
        fee=money(converted*Decimal('0.004'))
        q={'intent_id':id,'merchant_name':p['merchant_name'],'merchant_amount':p['amount'],'merchant_currency':p['currency'],'source_currency':'INR' if p['currency']=='SGD' else 'SGD','exchange_rate':num(rate),'converted_amount':num(converted),'service_fee':num(fee),'total_payable':num(converted+fee),'expires_at':(now()+timedelta(minutes=5)).isoformat()}
        save(c,'quote',id,q); save(c,'quote_fx',id,provenance); return q

@app.post('/api/payment-intents/{id}/confirm')
def confirm(id:str, request: Request):
    from .accounts import current_user
    customer=current_user(request, required=True) if os.getenv('COCONUT_GOOGLE_CLIENT_ID') else None
    with db() as c:
        p=require(c,'intent',id)
        old=read(c,'confirmation',id)
        if old:
            existing=require(c,'transaction',old['transaction_id'])
            if customer and existing.get('customer_user_id') != customer['id']:
                raise HTTPException(403,'Payment already confirmed by another customer')
            return old
        q=read(c,'quote',id)
        if not q or datetime.fromisoformat(q['expires_at'])<=now(): raise HTTPException(409,'Request a fresh quote before confirming')
        if customer and p.get('merchant_user_id') == customer['id']:
            raise HTTPException(403,'Cannot pay your own request')
        all_transactions(c)
        tid=str(uuid4())
        provider,cost_rate=reserve_provider(c,p,tid)
        t={'id':tid,'intent_id':id,'merchant_name':p['merchant_name'],'source_amount':q['total_payable'],'source_currency':q['source_currency'],'dest_amount':p['amount'],'dest_currency':p['currency'],'exchange_rate':q['exchange_rate'],'service_fee':q['service_fee'],'provider':provider,'status':'PROCESSING','created_at':now().isoformat()}
        if customer: t['customer_user_id']=customer['id']
        if p.get('merchant_user_id'): t['merchant_user_id']=p['merchant_user_id']
        outcome=os.getenv('COCONUT_SIM_OUTCOME','success')
        if outcome not in ('success','failure','timeout_success','timeout_failure'):
            raise HTTPException(503,'Invalid simulation configuration')
        save(c,'provider_execution',tid,{'outcome':outcome})
        save(c,'transaction',tid,t)
        fx=read(c,'quote_fx',id)
        if fx: save(c,'transaction_fx',tid,fx)
        save(c,'cost',tid,{'amount':num(money(Decimal(str(q['converted_amount']))*cost_rate))})
        result={'transaction_id':tid,'status':'PROCESSING'}
        save(c,'confirmation',id,result); p['status']='PROCESSING'; save(c,'intent',id,p)
        return result

def advance(c,t):
    if t['status'] in ('PROCESSING','SETTLING','UNKNOWN'):
        elapsed=(now()-datetime.fromisoformat(t['created_at'])).total_seconds()
        execution=read(c,'provider_execution',t['id'])
        outcome=execution['outcome'] if execution else 'success'
        status=t['status']
        if outcome.startswith('timeout_'):
            if status=='UNKNOWN' and elapsed>=8:
                status='COMPLETED' if outcome=='timeout_success' else 'FAILED'
            elif elapsed>=2:
                status='UNKNOWN'
        elif elapsed>=2:
            status='FAILED' if outcome=='failure' else 'COMPLETED'
        elif elapsed>=1 and outcome=='success':
            status='SETTLING'
        if status in ('COMPLETED','FAILED'):
            finish_reservation(c,t['id'],status)
        if status!=t['status']:
            t['status']=status
            save(c,'transaction',t['id'],t)
            p=require(c,'intent',t['intent_id'])
            p['status']=status
            save(c,'intent',p['id'],p)
    return t

def all_transactions(c):
    rows=c.execute("SELECT body FROM records WHERE kind='transaction'").fetchall()
    return sorted([advance(c,json.loads(r[0])) for r in rows],key=lambda t:t['created_at'],reverse=True)

@app.get('/api/transactions/{id}')
def transaction(id:str, request: Request):
    user = None
    if os.getenv('COCONUT_GOOGLE_CLIENT_ID'):
        from .accounts import current_user
        user = current_user(request)
    with db() as c:
        t=require(c,'transaction',id)
        if user and user['id'] not in (t.get('customer_user_id'),t.get('merchant_user_id')):
            raise HTTPException(403,'Transaction belongs to another account')
        t=advance(c,t)
        return {k:v for k,v in t.items() if k not in ('customer_user_id','merchant_user_id')}
@app.get('/api/transactions')
def transactions(merchant_name: str | None = None):
    with db() as c:
        ts=all_transactions(c)
        return [t for t in ts if t['merchant_name']==merchant_name] if merchant_name is not None else ts
@app.get('/api/analytics/summary')
def analytics():
    with db() as c:
        ts=all_transactions(c); done=[t for t in ts if t['status']=='COMPLETED']
        def sgd(value,currency): return Decimal(str(value))/(RATE if currency=='INR' else 1)
        volume=sum((sgd(t['dest_amount'],t['dest_currency']) for t in done),Decimal(0))
        fees=sum((sgd(t['service_fee'],t['source_currency']) for t in done),Decimal(0))
        costs=sum((sgd(require(c,'cost',t['id'])['amount'],t['source_currency']) for t in done),Decimal(0))
        return {'total_transactions':len(ts),'successful_transactions':len(done),'failed_transactions':sum(t['status']=='FAILED' for t in ts),'total_volume_sgd':num(money(volume)),'service_fee_revenue_sgd':num(money(fees)),'provider_costs_sgd':num(money(costs)),'contribution_margin_sgd':num(money(fees-costs))}

@app.get('/api/intelligence/benchmark')
def intelligence_benchmark():
    from .intelligence import benchmark
    return benchmark()

@app.get('/api/intelligence/simulate')
def intelligence_simulate(scenario: Literal['normal','rush','outage','shortage']='normal', source: Literal['synthetic','checkout']='synthetic'):
    from .digital_twin import simulate
    if source=='synthetic': return simulate(scenario)
    with db() as c:
        snapshot=[{'name':p['id'],'fee':float(p['fee_rate']),
                   'liquidity':p['available_minor']['SGD']/100,
                   'pending':p['pending'],'capacity':p['capacity'],'online':p['online']}
                  for p in providers(c)]
    return simulate(scenario,snapshot=snapshot)

@app.get('/api/intelligence/fx-stress')
def intelligence_fx_stress(amount: float=Query(1000,gt=0,le=1000000), horizon: int=Query(1,ge=1,le=30)):
    from .fx_stress import stress
    return stress(amount,horizon)

# Register identity endpoints on the API app for both tests and deployment.
from . import accounts  # noqa: E402,F401
