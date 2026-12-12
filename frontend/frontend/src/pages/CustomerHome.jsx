import { Link } from "react-router-dom";
import Mascot from "../components/Mascot";

export default function CustomerHome() {
  return (
    <div className="page">
      <Mascot size={110} />
      <h1>Customer</h1>
      <p className="tagline">Scan a merchant's QR with your phone camera to pay.</p>

      <Link to="/merchant/new" className="btn btn-primary">🥥 Create a demo payment request</Link>
      <Link to="/customer/history" className="btn">🧾 View transaction history</Link>
      <Link to="/" className="btn">Back home</Link>
    </div>
  );
}