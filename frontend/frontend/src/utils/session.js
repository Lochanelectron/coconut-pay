// Remembers who "I" am on this device. Prototype only: there are no accounts.
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};

export function rememberTransaction(id) {
  const ids = read("coconut_my_txns", []);
  if (!ids.includes(id)) localStorage.setItem("coconut_my_txns", JSON.stringify([id, ...ids]));
}
export const getMyTransactionIds = () => read("coconut_my_txns", []);

export const setMerchantName = (name) => localStorage.setItem("coconut_merchant_name", JSON.stringify(name));
export const getMerchantName = () => read("coconut_merchant_name", "");