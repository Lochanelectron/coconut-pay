import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAnalyticsSummary, getTransactions } from "../services/apiClient";
import { formatMoney } from "../utils/format";

function Stat({ label, value }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${value === "Unavailable" ? "muted" : ""}`}>{value}</div>
    </div>
  );
}

export default function Operator() {
  const [summary, setSummary] = useState(null);
  const [txns, setTxns] = useState([]);
  const [error, setError] = useState("");

  async function refresh() {
    try {
      const [s, t] = await Promise.all([getAnalyticsSummary(), getTransactions()]);
      setSummary(s);
      setTxns(t);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div className="page page-wide">
      <h1>Operator dashboard</h1>
      <p className="tagline">All figures are simulated.</p>
      <button className="btn btn-dark btn-inline" onClick={refresh}>Refresh</button>
      {error && <p className="error-text">{error}</p>}

      {summary && (
        <div className="stat-grid">
          <Stat label="Total transactions" value={summary.total_transactions ?? "Unavailable"} />
          <Stat label="Successful (simulated)" value={summary.successful_transactions ?? "Unavailable"} />
          <Stat label="Failed" value={summary.failed_transactions ?? "Unavailable"} />
          <Stat label="Volume" value={formatMoney(summary.total_volume_sgd, "SGD")} />
          <Stat label="Service fee revenue" value={formatMoney(summary.service_fee_revenue_sgd, "SGD")} />
          <Stat label="Provider costs" value={formatMoney(summary.provider_costs_sgd, "SGD")} />
          <Stat label="Contribution margin" value={formatMoney(summary.contribution_margin_sgd, "SGD")} />
        </div>
      )}

      <h3>Recent transactions</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>ID</th><th>Merchant</th><th>Paid</th><th>Received</th><th>Provider</th><th>Status</th></tr>
          </thead>
          <tbody>
            {txns.length === 0 && <tr><td colSpan="6">No transactions yet.</td></tr>}
            {txns.slice(0, 15).map((t) => (
              <tr key={t.id}>
                <td>{t.id}</td>
                <td>{t.merchant_name}</td>
                <td>{formatMoney(t.source_amount, t.source_currency)}</td>
                <td>{formatMoney(t.dest_amount, t.dest_currency)}</td>
                <td>{t.provider || "-"}</td>
                <td>{t.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Link to="/" className="btn">Back home</Link>
    </div>
  );
}