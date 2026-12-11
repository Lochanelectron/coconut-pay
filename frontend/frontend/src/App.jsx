import { Routes, Route } from "react-router-dom";
import SimulationBanner from "./components/SimulationBanner";
import Landing from "./pages/Landing";
import Merchant from "./pages/Merchant";
import Pay from "./pages/Pay";
import Result from "./pages/Result";
import Operator from "./pages/Operator";

export default function App() {
  return (
    <>
      <SimulationBanner />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/merchant" element={<Merchant />} />
        <Route path="/pay/:intentId" element={<Pay />} />
        <Route path="/result/:transactionId" element={<Result />} />
        <Route path="/operator" element={<Operator />} />
      </Routes>
    </>
  );
}