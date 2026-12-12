import TypewriterTitle from "@/components/kokonutui/type-writer";
import { Link } from "react-router-dom";
import Mascot from "../components/Mascot";
import BackendStatus from "../components/BackendStatus";
import CoconutRain from "../components/CoconutRain";

const TAGLINES = [
  { text: "Hard shell for your liquid cash?", deleteAfter: true, pauseAfter: 900 },
  { text: "Coconut's got it.", deleteAfter: true, pauseAfter: 1400 },
  { text: "Same tree, everywhere. So is Coconut Pay.", deleteAfter: false, pauseAfter: 2500 },
];

export default function Landing() {
  return (
    <>
      <CoconutRain />
      <div className="page landing">
        <Mascot size={150} />
        <h1>Coconut Pay</h1>
        <div className="tagline-slot">
  <TypewriterTitle
    sequences={TAGLINES}
    deleteMode="select"
    typos={0.03}
    typingSpeed={45}
    textClassName="tw-text"
  />
</div>

        <Link to="/pay/demo" className="btn btn-primary">🥥 Start payment</Link>
        <Link to="/merchant" className="btn">🏪 Merchant mode</Link>
        <Link to="/operator" className="btn btn-dark">📊 Operator dashboard</Link>

        <BackendStatus />
        <p style={{ fontSize: "0.85rem", color: "#4a2e16", fontWeight: 600 }}>Psst: drag the coconuts, or tap empty space for more.</p>
      </div>
    </>
  );
}