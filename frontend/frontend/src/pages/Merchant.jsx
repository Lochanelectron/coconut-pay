import { useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { createPaymentIntent } from "../services/apiClient";

export default function Merchant() {
  const [name, setName] = useState("Kopi Corner");
  const [country, setCountry] = useState("SG");
  const [amount, setAmount] = useState("15");
  const [intent, setIntent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const currency = country === "SG" ? "SGD" : "INR";
  const payUrl = intent ? `${window.location.origin}/pay/${intent.id}` : "";
  const nfcSupported = "NDEFReader" in window;

  async function handleGenerate() {
    setError("");
    if (!name.trim() || !(Number(amount) > 0)) {
      setError("Enter a merchant name and an amount greater than 0.");
      return;
    }
    setLoading(true);
    try {
      const result = await createPaymentIntent({
        merchant_name: name.trim(),
        merchant_country: country,
        amount: Number(amount),
        currency,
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
        <select value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="SG">Singapore (SGD)</option>
          <option value="IN">India (INR)</option>
        </select>

        <label>Requested amount ({currency})</label>
        <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />

        <button className="btn btn-primary" onClick={handleGenerate} disabled={loading}>
          {loading ? "Cracking open…" : "Generate payment request"}
        </button>
        {error && <p className="error-text">{error}</p>}
      </div>

      {intent && (
        <div className="card">
          <h3>Scan to pay {currency} {intent.amount.toFixed(2)}</h3>
          <div className="qr-box">
            <QRCodeSVG value={payUrl} size={200} />
          </div>
          <p className="url-text">{payUrl}</p>
          <button className="btn" onClick={copyUrl}>{copied ? "Copied ✓" : "Copy payment URL"}</button>
          <Link to={`/pay/${intent.id}`} className="btn btn-primary">Open as customer</Link>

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

      <Link to="/" className="btn">Back home</Link>
    </div>
  );
}