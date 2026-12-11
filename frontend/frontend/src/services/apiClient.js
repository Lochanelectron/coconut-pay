// The ONLY file that talks to the backend.
const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) {
    throw new Error(`API error ${response.status}: ${await response.text()}`);
  }
  return response.json();
}

// Existing backend endpoints
export const getHealth = () => request("/health");
export const getCorridors = () => request("/api/corridors");

// Proposed endpoints (not implemented yet; confirm schemas with backend dev)
export const createPaymentIntent = (body) =>
  request("/api/payment-intents", { method: "POST", body: JSON.stringify(body) });
export const getPaymentIntent = (id) => request(`/api/payment-intents/${id}`);
export const quotePaymentIntent = (id) =>
  request(`/api/payment-intents/${id}/quote`, { method: "POST" });
export const confirmPaymentIntent = (id) =>
  request(`/api/payment-intents/${id}/confirm`, { method: "POST" });
export const getTransaction = (id) => request(`/api/transactions/${id}`);
export const getTransactions = () => request("/api/transactions");
export const getAnalyticsSummary = () => request("/api/analytics/summary");