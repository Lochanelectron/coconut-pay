import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getTransaction } from "../services/apiClient";
import { formatMoney, formatRate } from "../utils/format";

const TERMINAL = ["COMPLETED", "FAILED", "REVERSED"];

const MESSAGES = {
  CREATED: "⏳ Payment created.",
  PROCESSING: "🥥 Cracking open your payment…",
  SETTLING: "💧 Settling the coconut water…",
  COMPLETED: "✅ Simulated payment complete!",
  FAILED: "❌ Payment failed.",
  REVERSED: "↩️ Payment reversed.",
  UNKNOWN: "🔎 Status unknown. We're reconciling. This does NOT mean the payment failed.",
};

export default function Result() {
  const { transactionId } = useParams();
  const [txn, setTxn] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let timer;
    async function load() {
      try {
        const t = await getTransaction(transactionId);
        if (cancelled) return;
        setTxn(t);
        if (!TERMINAL.includes(t.status)) timer = setTimeout(load, 1500);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }
    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [transactionId]);

  if (error) {
    return (
      <div className="page">
        <p className="error-text">{error}</p>
        <Link to="/" className="btn">Back home</Link>
      </div>
    );
  }
  if (!txn) return <div className="page"><p>Loading…</p></div>;

  return (
    <div className="page">
      <h1>Transaction</h1>
      <p className="status-message">{MESSAGES[txn.status] || txn.status}</p>

      <div className="card receipt">
        <p className="sim-tag">SIMULATED RECEIPT: NOT A REAL PAYMENT</p>
        <div className="row"><span>Transaction ID</span><strong>{txn.id}</strong></div>
        <div className="row"><span>Status</span><strong>{txn.status}</strong></div>
        <div className="row"><span>Merchant</span><strong>{txn.merchant_name}</strong></div>
        <div className="row"><span>You paid</span><strong>{formatMoney(txn.source_amount, txn.source_currency)}</strong></div>
        <div className="row"><span>Merchant receives</span><strong>{formatMoney(txn.dest_amount, txn.dest_currency)}</strong></div>
        <div className="row"><span>Rate</span><strong>1 {txn.dest_currency} = {formatRate(txn.exchange_rate)} {txn.source_currency}</strong></div>
        <div className="row"><span>Service fee</span><strong>{formatMoney(txn.service_fee, txn.source_currency)}</strong></div>
        <div className="row"><span>Provider</span><strong>{txn.provider || "Not supplied"}</strong></div>
        <div className="row"><span>Time</span><strong>{new Date(txn.created_at).toLocaleString()}</strong></div>
      </div>

      <Link to="/" className="btn btn-primary">Return home</Link>
    </div>
  );
}