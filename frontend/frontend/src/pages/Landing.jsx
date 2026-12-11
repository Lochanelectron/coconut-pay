import { Link } from "react-router-dom";
import Mascot from "../components/Mascot";
import BackendStatus from "../components/BackendStatus";
import CoconutRain from "../components/CoconutRain";

export default function Landing() {
  return (
    <>
      <CoconutRain />
      <div className="page landing">
        <Mascot size={150} />
        <h1>Coconut Pay</h1>
        <p className="tagline">Hard shell for your liquid cash? Coconut's got it.</p>

        <Link to="/pay/demo" className="btn btn-primary">🥥 Start payment</Link>
        <Link to="/merchant" className="btn">🏪 Merchant mode</Link>
        <Link to="/operator" className="btn btn-dark">📊 Operator dashboard</Link>

        <BackendStatus />
        <p style={{ fontSize: "0.85rem", color: "#4a2e16", fontWeight: 600 }}>Psst: drag the coconuts, or tap empty space for more.</p>
      </div>
    </>
  );
}