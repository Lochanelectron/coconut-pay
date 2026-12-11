// Centralized Coconut Pay API client.
// Supports both backend integration and optional mock mode.

import * as mock from "../mocks/mockApi";

const BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || ""
).replace(/\/+$/, "");

export const USE_MOCK =
  import.meta.env.VITE_USE_MOCK === "true";

async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new Error(
      `API error ${response.status}: ${await response.text()}`
    );
  }

  return response.json();
}

// System endpoints

export const getHealth = () =>
  request("/health");

export const getCorridors = () =>
  request("/api/corridors");

// Payment intent endpoints

export const createPaymentIntent = (body) =>
  USE_MOCK
    ? mock.createPaymentIntent(body)
    : request("/api/payment-intents", {
        method: "POST",
        body: JSON.stringify(body),
      });

export const getPaymentIntent = (id) =>
  USE_MOCK
    ? mock.getPaymentIntent(id)
    : request(`/api/payment-intents/${id}`);

export const quotePaymentIntent = (id) =>
  USE_MOCK
    ? mock.quotePaymentIntent(id)
    : request(`/api/payment-intents/${id}/quote`, {
        method: "POST",
      });

export const confirmPaymentIntent = (id) =>
  USE_MOCK
    ? mock.confirmPaymentIntent(id)
    : request(`/api/payment-intents/${id}/confirm`, {
        method: "POST",
      });

// Transaction endpoints

export const getTransaction = (id) =>
  USE_MOCK
    ? mock.getTransaction(id)
    : request(`/api/transactions/${id}`);

export const getTransactions = () =>
  USE_MOCK
    ? mock.getTransactions()
    : request("/api/transactions");

// Analytics endpoints

export const getAnalyticsSummary = () =>
  USE_MOCK
    ? mock.getAnalyticsSummary()
    : request("/api/analytics/summary");
