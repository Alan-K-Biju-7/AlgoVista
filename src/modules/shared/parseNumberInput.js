// Shared validation for numeric simulator inputs. Returns { value } or { error }.
const LIMIT = 999_999;

export function parseNumberInput(raw, { integer = false, label = 'a number' } = {}) {
  const text = String(raw ?? '').trim();
  if (text === '') return { error: `Enter ${label} first.` };
  const value = Number(text);
  if (!Number.isFinite(value)) return { error: `"${text}" is not ${label}.` };
  if (integer && !Number.isInteger(value)) return { error: `Use a whole number (no decimals) for ${label}.` };
  if (Math.abs(value) > LIMIT) return { error: `Keep values between -${LIMIT.toLocaleString()} and ${LIMIT.toLocaleString()} so they fit on screen.` };
  return { value };
}
