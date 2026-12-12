import { getMerchantName, setMerchantName } from "../utils/session";
import { useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { createPaymentIntent } from "../services/apiClient";
import AmountPad from "@/components/kokonutui/amount-pad";

const COUNTRIES = {
  SG: { currency: "SGD", symbol: "S$", label: "Singapore", presets: [5, 15, 50] },
  IN: { currency: "INR", symbol: "₹", label: "India", presets: [100, 500, 1000] },
};

export default function Merchant() {
const [name, setName] = useState(getMerchantName() || "Kopi Corner");
  const [country, setCountry] = useState("SG");
  const [intent, setIntent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const cfg = COUNTRIES[country];
  const payUrl = intent ? `${window.location.origin}/pay/${intent.id}` : "";
  const nfcSupported = "NDEFReader" in window;

  async function handleGenerate(amount) {
    setError("");
    if (!name.trim()) {
      setError("Enter a merchant name.");
      return;
    }
    setMerchantName(name.trim());
    setLoading(true);
    try {
      const result = await createPaymentIntent({
        merchant_name: name.trim(),
        merchant_country: country,
        amount: Number(amount),
        currency: cfg.currency,
      });
      setIntent(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function copyUrl() {
    await navigator.clipboard.writeText(payUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="page">
      <h1>Merchant</h1>
      <p className="tagline">Create a payment request</p>

      <div className="card form">
        <label>Merchant name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} />

        <label>Merchant country</label>
        <select
          value={country}
          onChange={(e) => {
            setCountry(e.target.value);
            setIntent(null);
          }}
        >
          <option value="SG">Singapore (SGD)</option>
          <option value="IN">India (INR)</option>
        </select>
      </div>

      {/* key={country} resets the pad when the currency changes */}
      <AmountPad
        key={country}
        recipient={{ name: name || "Merchant", handle: cfg.label }}
        currency={cfg.symbol}
        presets={cfg.presets}
        max={10000}
        onSend={handleGenerate}
      />
      {loading && <p>Cracking open your request…</p>}
      {error && <p className="error-text">{error}</p>}

      {intent && (
        <div className="card">
          <h3>Scan to pay {cfg.currency} {intent.amount.toFixed(2)}</h3>
          <div className="qr-box">
            <QRCodeSVG value={payUrl} size={200} />
          </div>
          <p className="url-text">{payUrl}</p>
          <button className="btn" onClick={copyUrl}>{copied ? "Copied ✓" : "Copy payment URL"}</button>
          <p className="muted">Ask your customer to scan the QR code or share the payment URL.</p>

          <div className="nfc-box">
            <strong>NFC (preview only)</strong>
            <p>
              A tag would store the URL above (NDEF URL record) and open the same payment page. This
              is not card emulation and nothing is written yet.
            </p>
            <p className="muted">
              {nfcSupported ? "This browser supports Web NFC." : "Web NFC not supported here, so use the QR code."}
            </p>
          </div>
        </div>
      )}

      <Link to="/merchant" className="btn">Back</Link>
    </div>
  );
}