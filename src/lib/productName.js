/**
 * Splits a product name at its first Latin letter or "(": the Persian part, then the
 * Latin part (model name, year…). ProductName renders both on one line.
 */
export function splitProductName(text = "") {
  const value = String(text || "");
  const match = value.match(/[a-zA-Z(].*/);
  if (!match) return { farsi: value.trim(), english: "" };
  return { farsi: value.slice(0, match.index).trim(), english: match[0].trim() };
}
