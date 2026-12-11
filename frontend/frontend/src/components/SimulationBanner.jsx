import { USE_MOCK } from "../services/apiClient";

export default function SimulationBanner() {
  return (
    <div className="sim-banner">
      🧪 SIMULATION MODE: no real money moves. INR ↔ SGD demo only.
      {USE_MOCK && " · Using MOCK data (no backend)."}
    </div>
  );
}