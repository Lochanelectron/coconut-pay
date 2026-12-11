import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { quotePaymentIntent, confirmPaymentIntent } from "../services/apiClient";
import { formatMoney, formatRate } from "../utils/format";

export default function Pay() {
  const { intentId } = useParams();
  const navigate = useNavigate();
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    quotePaymentIntent(intentId)
      .then(setQuote)
      .catch((err) => setError(err.message));
  }, [intentId]);

  async function handleConfirm() {
    setConfirming(true);
    setError("");
    try {
      const result = await confirmPaymentIntent(intentId);
      navigate(`/result/${result.transaction_id}`);
    } catch (err) {
      setError(err.message);
      setConfirming(false);
    }
  }

  if (error && !quote) {
    return (
      <div className="page">
        <h1>Oops 🥥</h1>
        <p className="error-text">{error}</p>
        <Link to="/" className="btn">Back home</Link>
      </div>
    );
  }
  if (!quote) {
    return <div className="page"><p>Cracking open your quote…</p></div>;
  }

  return (
    <div className="page">
      <h1>Confirm payment</h1>
      <p className="tagline">Simulated: no real money moves</p>

      <div className="card">
        <div className="row"><span>Merchant</span><strong>{quote.merchant_name}</strong></div>
        <div className="row"><span>Merchant amount</span><strong>{formatMoney(quote.merchant_amount, quote.merchant_currency)}</strong></div>
        <div className="row"><span>Exchange rate (simulated)</span><strong>1 {quote.merchant_currency} = {formatRate(quote.exchange_rate)} {quote.source_currency}</strong></div>
        <div className="row"><span>Converted</span><strong>{formatMoney(quote.converted_amount, quote.source_currency)}</strong></div>
        <div className="row"><span>Service fee</span><strong>{formatMoney(quote.service_fee, quote.source_currency)}</strong></div>
        <div className="row total"><span>Total payable</span><strong>{formatMoney(quote.total_payable, quote.source_currency)}</strong></div>
      </div>

      <button className="btn btn-primary" onClick={handleConfirm} disabled={confirming}>
        {confirming ? "Processing…" : "Confirm simulated payment"}
      </button>
      {error && <p className="error-text">{error}</p>}
      <Link to="/" className="btn">Cancel</Link>
    </div>
  );
}