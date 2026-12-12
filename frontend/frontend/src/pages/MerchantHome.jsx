import { Link } from "react-router-dom";
import Mascot from "../components/Mascot";

export default function MerchantHome() {
  return (
    <div className="page">
      <Mascot size={110} />
      <h1>Merchant</h1>
      <p className="tagline">Create payment requests and see what came in.</p>

      <Link to="/merchant/new" className="btn btn-primary">➕ Create payment request</Link>
      <Link to="/merchant/history" className="btn">🧾 View transaction history</Link>
      <Link to="/" className="btn">Back home</Link>
    </div>
  );
}