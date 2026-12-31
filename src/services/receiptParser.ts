export interface OcrLine {
  text: string;
  frame?: { left: number; top: number; width: number; height: number };
}

export interface ParsedReceipt {
  amount: number | null;
  /** YYYY-MM-DD */
  date: string | null;
  merchant: string | null;
}

/**
 * Text recognition returns the item and price columns separately, so put pieces at the same height
 * back into one row: "TOTAL" and "450.00" become "TOTAL 450.00".
 */
export function toRows(lines: OcrLine[]): string[] {
  const placed = lines
    .filter((l): l is Required<OcrLine> => !!l.frame && !!l.text.trim())
    .map((l) => ({ ...l, middle: l.frame.top + l.frame.height / 2 }))
    .sort((a, b) => a.middle - b.middle);

  const rows: Array<typeof placed> = [];
  for (const line of placed) {
    const row = rows[rows.length - 1];
    const previous = row?.[row.length - 1];
    // Generous enough for a slightly tilted photo; pieces above each other are never one row
    const tolerance = previous ? Math.min(previous.frame.height, line.frame.height) * 0.75 : 0;
    const beside = (other: typeof line) =>
      line.frame.left >= other.frame.left + other.frame.width ||
      other.frame.left >= line.frame.left + line.frame.width;
    if (previous && line.middle - previous.middle <= tolerance && row.every(beside)) row.push(line);
    else rows.push([line]);
  }
  return rows.map((row) =>
    row
      .sort((a, b) => a.frame.left - b.frame.left)
      .map((l) => l.text.trim())
      .join(' '),
  );
}

const MONEY = /(?<![\d.,:/-])(\d{1,3}(?:,\d{2,3})+|\d{1,7})(\.\d{1,2})?(?![\d:/%-]|[.,]\d)/g;

function amountsIn(row: string): Array<{ value: number; decimals: boolean }> {
  // Recognition sometimes adds a space inside a number: "1, 509.26" or "1,425. 00"
  const joined = row.replace(/(\d),\s+(?=\d{2,3}(?!\d))/g, '$1,').replace(/(\d)\.\s+(?=\d{2}(?!\d))/g, '$1.');
  return [...joined.matchAll(MONEY)]
    .map((m) => ({ value: Number(m[1].replace(/,/g, '') + (m[2] ?? '')), decimals: !!m[2] }))
    .filter((a) => a.value > 0);
}

/** Most reliable label first. */
const TOTAL_LABELS = [
  /grand\s*total|net\s*(?:payable|amount|total)|amount\s*(?:payable|due|paid)|total\s*(?:payable|due|paid|amount)|bill\s*(?:total|amount)|balance\s*due/i,
  /\btotal\b/i,
  /\bamount\b/i,
];
const NOT_THE_TOTAL =
  /sub\s*-?\s*total|total\s*(?:items?|qty|quantity|savings?|discount|tax|gst|cgst|sgst)|(?:tax|gst|discount|savings?)\s*(?:total|amount)|you\s*saved|taxable/i;

function findAmount(rows: string[]): number | null {
  for (const label of TOTAL_LABELS) {
    // The final total is printed last
    for (let i = rows.length - 1; i >= 0; i -= 1) {
      if (!label.test(rows[i]) || NOT_THE_TOTAL.test(rows[i])) continue;
      const here = amountsIn(rows[i]);
      if (here.length) return here[here.length - 1].value;
      const below = rows[i + 1] ?? '';
      if (/^[^A-Za-z]*(?:rs\.?|inr)?[^A-Za-z]*$/i.test(below)) {
        const next = amountsIn(below);
        if (next.length) return next[next.length - 1].value;
      }
    }
  }
  // Without a label, only trust figures written like prices
  const prices = rows
    .filter((r) => !NOT_THE_TOTAL.test(r))
    .flatMap(amountsIn)
    .filter((a) => a.decimals)
    .map((a) => a.value);
  return prices.length ? Math.max(...prices) : null;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n: number) => String(n).padStart(2, '0');

function validDay(year: number, month: number, day: number, today: string): string | null {
  const fullYear = year < 100 ? 2000 + year : year;
  const date = new Date(Date.UTC(fullYear, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  const iso = `${fullYear}-${pad(month)}-${pad(day)}`;
  // A receipt from the future or many years ago was misread
  return iso <= today && fullYear >= Number(today.slice(0, 4)) - 5 ? iso : null;
}

function findDate(rows: string[], today: string): string | null {
  for (const row of rows) {
    const ymd = row.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
    const dmy = row.match(/\b(\d{1,2})\s?[-/.]\s?(\d{1,2})\s?[-/.]\s?(\d{4}|\d{2})\b/);
    const named = row.match(/\b(\d{1,2})(?:st|nd|rd|th)?[\s\-/.]*([A-Za-z]{3})[a-z]*[\s\-/.,']*(\d{4}|\d{2})\b/);
    const namedFirst = row.match(/\b([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/);
    const month = (name: string) => MONTHS.indexOf(name.toLowerCase()) + 1;
    const found =
      (ymd && validDay(+ymd[1], +ymd[2], +ymd[3], today)) ||
      (dmy &&
        (validDay(+dmy[3], +dmy[2], +dmy[1], today) || validDay(+dmy[3], +dmy[1], +dmy[2], today))) ||
      (named && month(named[2]) && validDay(+named[3], month(named[2]), +named[1], today)) ||
      (namedFirst &&
        month(namedFirst[1]) &&
        validDay(+namedFirst[3], month(namedFirst[1]), +namedFirst[2], today));
    if (found) return found;
  }
  return null;
}

const NOT_A_SHOP =
  /invoice|receipt|\bbill\b|cash\s*memo|gst|\btax\b|phone|\btel\b|mobile|\bdate\b|\btime\b|welcome|thank|original|duplicate|\bcopy\b|www\.|@|order\s*(?:no|id)|token|table|cashier/i;

function findMerchant(rows: string[]): string | null {
  const row = rows
    .slice(0, 8)
    .find((r) => (r.match(/[A-Za-z]/g) ?? []).length >= 3 && !NOT_A_SHOP.test(r));
  return row?.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9.)]+$/g, '').slice(0, 80) || null;
}

export function parseReceipt(rows: string[], today: string): ParsedReceipt {
  return { amount: findAmount(rows), date: findDate(rows, today), merchant: findMerchant(rows) };
}
