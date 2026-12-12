// The ONLY file that talks to the backend (or to the mock, in mock mode).
import * as mock from "../mocks/mockApi";

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "";
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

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

// Real endpoints that already exist on the backend
export const getHealth = () => request("/health");
export const getCorridors = () => request("/api/corridors");

// Proposed endpoints: use the mock until the backend implements them
export const createPaymentIntent = (body) =>
  USE_MOCK ? mock.createPaymentIntent(body)
    : request("/api/payment-intents", { method: "POST", body: JSON.stringify(body) });

export const getPaymentIntent = (id) =>
  USE_MOCK ? mock.getPaymentIntent(id) : request(`/api/payment-intents/${id}`);

export const quotePaymentIntent = (id) =>
  USE_MOCK ? mock.quotePaymentIntent(id)
    : request(`/api/payment-intents/${id}/quote`, { method: "POST" });

export const confirmPaymentIntent = (id) =>
  USE_MOCK ? mock.confirmPaymentIntent(id)
    : request(`/api/payment-intents/${id}/confirm`, { method: "POST" });

export const getTransaction = (id) =>
  USE_MOCK ? mock.getTransaction(id) : request(`/api/transactions/${id}`);

export const getTransactions = () =>
  USE_MOCK ? mock.getTransactions() : request("/api/transactions");

export const getAnalyticsSummary = () =>
  USE_MOCK ? mock.getAnalyticsSummary() : request("/api/analytics/summary");
// Both roles share one authenticated Google identity.
export const getAccountHistory = (role) => request(`/api/account/history?role=${encodeURIComponent(role)}`);
