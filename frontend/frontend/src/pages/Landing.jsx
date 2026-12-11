import { Link } from "react-router-dom";
import Mascot from "../components/Mascot";
import BackendStatus from "../components/BackendStatus";

export default function Landing() {
  return (
    <div className="page">
      <Mascot />
      <h1>Coconut Pay</h1>
      <p className="tagline">Hard shell for your liquid cash? Coconut's got it.</p>
      <Link to="/pay/demo" className="btn btn-primary">Start payment</Link>
      <Link to="/merchant" className="btn">Merchant mode</Link>
      <Link to="/operator" className="btn btn-dark">Operator dashboard</Link>
      <BackendStatus />
    </div>
  );
}