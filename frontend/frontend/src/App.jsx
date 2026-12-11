import { Routes, Route } from "react-router-dom";
import SimulationBanner from "./components/SimulationBanner";
import Landing from "./pages/Landing";
import Placeholder from "./pages/Placeholder";

export default function App() {
  return (
    <>
      <SimulationBanner />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/merchant" element={<Placeholder title="Merchant" />} />
        <Route path="/pay/:intentId" element={<Placeholder title="Customer payment" />} />
        <Route path="/result/:transactionId" element={<Placeholder title="Transaction result" />} />
        <Route path="/operator" element={<Placeholder title="Operator dashboard" />} />
      </Routes>
    </>
  );
}