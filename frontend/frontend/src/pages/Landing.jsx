import TypewriterTitle from "@/components/kokonutui/type-writer";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createPaymentIntent } from "../services/apiClient";
import Mascot from "../components/Mascot";
import BackendStatus from "../components/BackendStatus";
import CoconutRain from "../components/CoconutRain";

const TAGLINES = [
  { text: "Hard shell for your liquid cash?", deleteAfter: true, pauseAfter: 900 },
  { text: "Coconut's got it.", deleteAfter: true, pauseAfter: 1400 },
  { text: "Same tree, everywhere. So is Coconut Pay.", deleteAfter: false, pauseAfter: 2500 },
];

export default function Landing() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function startDemo() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const intent = await createPaymentIntent({ merchant_name: "Coconut Demo Cafe", merchant_country: "SG", amount: 15, currency: "SGD" });
      navigate(`/pay/${intent.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <CoconutRain />
      <div className="page landing">
        <Mascot size={150} />
        <h1>Coconut Pay</h1>
        <div className="tagline-slot">
          <TypewriterTitle sequences={TAGLINES} deleteMode="select" typos={0.03} typingSpeed={45} textClassName="tw-text" />
        </div>

        <button type="button" onClick={startDemo} disabled={busy} className="btn btn-primary">{busy ? "Creating demo…" : "🥥 Start demo payment"}</button>
        <p>Try a simulated SGD 15 payment, or scan a merchant QR to pay a specific request.</p>
        {error && <p className="error-text" role="alert">{error}</p>}
        <Link to="/merchant" className="btn">🏪 Merchant mode</Link>
        <Link to="/operator" className="btn btn-dark">📊 Operator dashboard</Link>

        <BackendStatus />
        <p style={{ fontSize: "0.85rem", color: "#4a2e16", fontWeight: 600 }}>Psst: drag the coconuts, or tap empty space for more.</p>
      </div>
    </>
  );
}