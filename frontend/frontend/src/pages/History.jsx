import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getAccountHistory } from "../services/apiClient";
import { formatMoney } from "../utils/format";

export default function History({ role }) {
  const navigate = useNavigate();
  const isMerchant = role === "merchant";
  const [txns, setTxns] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getAccountHistory(role)
      .then((results) => { if (active) setTxns(results); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [role]);

  const done = (txns || []).filter((t) => t.status === "COMPLETED");
  const homePath = isMerchant ? "/merchant" : "/customer";

  return (
    <div className="page">
      <h1>{isMerchant ? "Incoming payments" : "My payments"}</h1>
      <p className="tagline">All simulated: no real money</p>

      {error && <p className="error-text">{error}</p>}
      {!txns && !error && <p>Loading…</p>}


      {txns && (
        <>
          <div className="stat-grid">
            <div className="stat"><div className="stat-label">Transactions</div><div className="stat-value">{txns.length}</div></div>
            <div className="stat"><div className="stat-label">Completed</div><div className="stat-value">{done.length}</div></div>
          </div>

          {txns.length === 0 && (
            <p className="muted">
              {isMerchant
                ? "No received payments yet. Create a request and have a customer scan its QR code."
                : "No payments from this account yet."}
            </p>
          )}

          {txns.map((t) => (
            <div key={t.id} className="card hist-item" onClick={() => navigate(`/result/${t.id}`)}>
              <div className="row">
                <strong>{isMerchant ? formatMoney(t.dest_amount, t.dest_currency) : formatMoney(t.source_amount, t.source_currency)}</strong>
                <span className={`badge badge-${t.status}`}>{t.status}</span>
              </div>
              <div className="hist-sub">
                {isMerchant ? "Received" : `Paid to ${t.merchant_name}`} · {new Date(t.created_at).toLocaleString()}
              </div>
              <div className="hist-sub">{t.id}</div>
            </div>
          ))}
        </>
      )}

      <Link to={homePath} className="btn">Back</Link>
    </div>
  );
}