export function formatMoney(amount, currency) {
  if (amount === null || amount === undefined) return "Unavailable";
  const n = Number(amount).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency} ${n}`;
}

export function formatRate(rate) {
  const n = Number(rate);
  return n < 1 ? n.toFixed(4) : n.toFixed(2);
}