import { Routes, Route } from "react-router-dom";
import SimulationBanner from "./components/SimulationBanner";
import AccountGate from "./components/AccountGate";
import Landing from "./pages/Landing";
import CustomerHome from "./pages/CustomerHome";
import MerchantHome from "./pages/MerchantHome";
import Merchant from "./pages/Merchant";
import Pay from "./pages/Pay";
import Result from "./pages/Result";
import History from "./pages/History";

export default function App() {
  return (
    <>
      <SimulationBanner />
      <Routes>
        <Route path="/" element={<AccountGate><Landing /></AccountGate>} />
        <Route path="/customer" element={<AccountGate><CustomerHome /></AccountGate>} />
        <Route path="/customer/history" element={<AccountGate required><History role="customer" /></AccountGate>} />
        <Route path="/merchant" element={<AccountGate><MerchantHome /></AccountGate>} />
        <Route path="/merchant/new" element={<AccountGate required><Merchant /></AccountGate>} />
        <Route path="/merchant/history" element={<AccountGate required><History role="merchant" /></AccountGate>} />
        <Route path="/pay/:intentId" element={<AccountGate required><Pay /></AccountGate>} />
        <Route path="/result/:transactionId" element={<AccountGate required><Result /></AccountGate>} />
      </Routes>
    </>
  );
}