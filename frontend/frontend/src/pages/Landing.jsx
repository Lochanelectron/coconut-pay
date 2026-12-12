import TypewriterTitle from "@/components/kokonutui/type-writer";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
  const [paymentLink, setPaymentLink] = useState("");
  const [error, setError] = useState("");
  function openPayment(event) {
    event.preventDefault();
    const match = paymentLink.trim().match(/^(?:https?:\/\/[^/]+)?\/pay\/([0-9a-f-]{36})\/?$/i) || paymentLink.trim().match(/^([0-9a-f-]{36})$/i);
    if (!match) { setError("Enter a merchant payment link or payment ID."); return; }
    navigate(`/pay/${match[1]}`);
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

        <form onSubmit={openPayment} style={{ pointerEvents: "auto", width: "100%" }}>
          <label htmlFor="payment-link">Pay a merchant</label>
          <input id="payment-link" value={paymentLink} onChange={e => { setPaymentLink(e.target.value); setError(""); }} placeholder="Paste merchant payment link or ID" required style={{ width: "100%", padding: "12px", margin: "8px 0" }} />
          <button type="submit" className="btn btn-primary">🥥 Open payment request</button>
          {error && <p className="error-text" role="alert">{error}</p>}
        </form>
        <p>Scan a merchant QR with your phone camera, tap a configured NFC tag, or paste the payment link. Settlement is simulated.</p>
        <Link to="/merchant" className="btn">🏪 Merchant mode</Link>
        <Link to="/operator" className="btn btn-dark">📊 Operator dashboard</Link>

        <BackendStatus />
        <p style={{ fontSize: "0.85rem", color: "#4a2e16", fontWeight: 600 }}>Psst: drag the coconuts, or tap empty space for more.</p>
      </div>
    </>
  );
}