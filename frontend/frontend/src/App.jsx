import { Routes, Route } from "react-router-dom";
import SimulationBanner from "./components/SimulationBanner";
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
        <Route path="/" element={<Landing />} />
        <Route path="/customer" element={<CustomerHome />} />
        <Route path="/customer/history" element={<History role="customer" />} />
        <Route path="/merchant" element={<MerchantHome />} />
        <Route path="/merchant/new" element={<Merchant />} />
        <Route path="/merchant/history" element={<History role="merchant" />} />
        <Route path="/pay/:intentId" element={<Pay />} />
        <Route path="/result/:transactionId" element={<Result />} />
      </Routes>
    </>
  );
}