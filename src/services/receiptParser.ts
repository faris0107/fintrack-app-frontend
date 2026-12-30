export interface ParsedReceipt {
  detectedAmount: number | null;
  detectedDate: string | null;
  detectedMerchant: string | null;
}

export function parseReceiptLocally(rawOcrText: string): ParsedReceipt {
  const amountMatch = rawOcrText.match(
    /(?:total|amount|rs\.?|₹)\s*[:\-]?\s*([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)/i,
  );
  const dateMatch = rawOcrText.match(/(\d{2}[\/\-]\d{2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2})/);
  const lines = rawOcrText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return {
    detectedAmount: amountMatch ? Number.parseFloat(amountMatch[1].replace(/,/g, '')) : null,
    detectedDate: dateMatch ? dateMatch[1] : null,
    detectedMerchant: lines[0] ?? null,
  };
}
