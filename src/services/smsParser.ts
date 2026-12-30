export interface ParsedSmsDraft {
  draftType: 'EXPENSE' | 'SALARY';
  amount: number;
  merchantOrTitle: string;
  rawMaskedSnippet: string;
}

/**
 * Parses Indian bank/UPI SMS alerts locally on-device.
 * Never transmits raw SMS inbox contents to the server.
 */
export function parseBankSmsLocally(smsBody: string): ParsedSmsDraft | null {
  const isDebit = /\b(debited|spent|paid|withdrawn|sent)\b/i.test(smsBody);
  const isCredit = /\b(credited|received|salary)\b/i.test(smsBody);
  if (!isDebit && !isCredit) return null;

  const amountMatch = smsBody.match(/(?:rs\.?|inr|₹)\s*([0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?)/i);
  if (!amountMatch) return null;

  const amount = Number.parseFloat(amountMatch[1].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const merchantMatch = smsBody.match(/(?:to|at|for)\s+([A-Za-z0-9\s._-]{2,32})/i);
  const merchantOrTitle = merchantMatch
    ? merchantMatch[1].trim()
    : isCredit
      ? 'Salary / Bank Credit'
      : 'UPI / Card Spend';

  const masked = smsBody.replace(/\b\d{4,}\b/g, 'XXXX').slice(0, 180);

  return {
    draftType: isCredit && /salary/i.test(smsBody) ? 'SALARY' : 'EXPENSE',
    amount,
    merchantOrTitle,
    rawMaskedSnippet: masked,
  };
}
