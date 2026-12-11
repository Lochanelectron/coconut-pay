import { useEffect, useState } from "react";
import { getHealth } from "../services/apiClient";

export default function BackendStatus() {
  const [state, setState] = useState("checking");

  useEffect(() => {
    getHealth()
      .then(() => setState("ok"))
      .catch((err) => { console.error("Health check failed:", err); setState("down"); });
  }, []);

  const label = { checking: "Checking backend…", ok: "🟢 Backend connected", down: "🔴 Backend unreachable" }[state];
  const cls = state === "ok" ? "status-ok" : state === "down" ? "status-bad" : "";
  return <div className={`status-pill ${cls}`}>{label}</div>;
}