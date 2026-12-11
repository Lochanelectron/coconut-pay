// ⚠️ MOCK DATA: a fake stand-in for the backend. Nothing here is real.
// Used only when VITE_USE_MOCK=true. Data is saved in your browser (localStorage).

const SGD_TO_INR = 62.5; // simulated rate
const FEE_RATE = 0.015; // simulated 1.5% service fee
const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

const load = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const newId = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
const round2 = (n) => Math.round(n * 100) / 100;

const DEMO_INTENT = {
  id: "demo",
  merchant_name: "Kopi Corner (demo)",
  merchant_country: "SG",
  amount: 15,
  currency: "SGD",
  status: "CREATED",
};

export async function createPaymentIntent(body) {
  await delay();
  const intents = load("coconut_mock_intents", {});
  const id = newId("pi");
  const intent = {
    id,
    merchant_name: body.merchant_name,
    merchant_country: body.merchant_country,
    amount: Number(body.amount),
    currency: body.currency,
    status: "CREATED",
  };
  intents[id] = intent;
  save("coconut_mock_intents", intents);
  return intent;
}

export async function getPaymentIntent(id) {
  await delay(150);
  if (id === "demo") return DEMO_INTENT;
  const intent = load("coconut_mock_intents", {})[id];
  if (!intent) throw new Error("Payment request not found");
  return intent;
}

export async function quotePaymentIntent(id) {
  const intent = await getPaymentIntent(id);
  const destCurrency = intent.currency;
  const sourceCurrency = destCurrency === "SGD" ? "INR" : "SGD";
  // exchange_rate = how many SOURCE units per 1 DEST unit
  const rate = destCurrency === "SGD" ? SGD_TO_INR : 1 / SGD_TO_INR;
  const converted = round2(intent.amount * rate);
  const fee = round2(converted * FEE_RATE);
  return {
    intent_id: id,
    merchant_name: intent.merchant_name,
    merchant_amount: intent.amount,
    merchant_currency: destCurrency,
    source_currency: sourceCurrency,
    exchange_rate: rate,
    converted_amount: converted,
    service_fee: fee,
    total_payable: round2(converted + fee),
    expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
  };
}

export async function confirmPaymentIntent(id) {
  const q = await quotePaymentIntent(id);
  await delay(500);
  const txns = load("coconut_mock_txns", []);
  const txn = {
    id: newId("tx"),
    intent_id: id,
    merchant_name: q.merchant_name,
    source_amount: q.total_payable,
    source_currency: q.source_currency,
    dest_amount: q.merchant_amount,
    dest_currency: q.merchant_currency,
    exchange_rate: q.exchange_rate,
    service_fee: q.service_fee,
    provider: "SimPay Alpha (simulated)",
    created_at: new Date().toISOString(),
  };
  txns.unshift(txn);
  save("coconut_mock_txns", txns);
  return { transaction_id: txn.id, status: "PROCESSING" };
}

// Fake lifecycle: PROCESSING -> SETTLING -> COMPLETED, based on age
function withStatus(t) {
  const age = Date.now() - Date.parse(t.created_at);
  const status = age < 2500 ? "PROCESSING" : age < 5000 ? "SETTLING" : "COMPLETED";
  return { ...t, status };
}

export async function getTransaction(id) {
  await delay(150);
  const t = load("coconut_mock_txns", []).find((x) => x.id === id);
  if (!t) throw new Error("Transaction not found");
  return withStatus(t);
}

export async function getTransactions() {
  await delay(150);
  return load("coconut_mock_txns", []).map(withStatus);
}

export async function getAnalyticsSummary() {
  const txns = await getTransactions();
  const toSgd = (amount, cur) => (cur === "SGD" ? amount : amount / SGD_TO_INR);
  const done = txns.filter((t) => t.status === "COMPLETED");
  return {
    total_transactions: txns.length,
    successful_transactions: done.length,
    failed_transactions: txns.filter((t) => t.status === "FAILED").length,
    total_volume_sgd: round2(done.reduce((s, t) => s + toSgd(t.dest_amount, t.dest_currency), 0)),
    service_fee_revenue_sgd: round2(done.reduce((s, t) => s + toSgd(t.service_fee, t.source_currency), 0)),
    provider_costs_sgd: null, // unavailable: shown as "Unavailable", never invented
    contribution_margin_sgd: null,
  };
}