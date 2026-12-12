// Compose conditional CSS classes for Kokonut UI components.
// Lightweight helper; does not resolve conflicting Tailwind utilities.
export function cn(...inputs) {
  const classes = [];
  function append(value) {
    if (!value) return;
    if (typeof value === 'string' || typeof value === 'number') classes.push(String(value));
    else if (Array.isArray(value)) value.forEach(append);
    else if (typeof value === 'object') {
      for (const [key, enabled] of Object.entries(value)) if (enabled) classes.push(key);
    }
  }
  inputs.forEach(append);
  return classes.join(' ');
}
