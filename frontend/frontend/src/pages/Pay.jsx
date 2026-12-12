import { rememberTransaction } from "../utils/session";
import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { quotePaymentIntent, confirmPaymentIntent } from "../services/apiClient";
import { formatMoney, formatRate } from "../utils/format";

import SlideToConfirm from "@/components/kokonutui/slide-to-confirm";

export default function Pay() {
  const { intentId } = useParams();
  const navigate = useNavigate();
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    quotePaymentIntent(intentId)
      .then(setQuote)
      .catch((err) => setError(err.message));
  }, [intentId]);

  // Called when the customer slides. Throwing sends the thumb back to the start.
  async function handleConfirm() {
    setError("");
    try {
      const result = await confirmPaymentIntent(intentId);
      rememberTransaction(result.transaction_id);
      setTimeout(() => navigate(`/result/${result.transaction_id}`), 900); // let "Paid ✓" show
      return result;
    } catch (err) {
      setError(err.message);
      throw err;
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

      <SlideToConfirm
        label={`Slide to pay ${formatMoney(quote.total_payable, quote.source_currency)}`}
        confirmingLabel="Cracking open…"
        doneLabel="Paid ✓ (simulated)"
        onConfirm={handleConfirm}
        resetAfter={null}
      />
      {error && <p className="error-text">{error}</p>}
      <Link to="/" className="btn">Cancel</Link>
    </div>
  );
}