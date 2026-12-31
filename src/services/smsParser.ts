export interface ParsedSmsDraft {
  draftType: 'EXPENSE' | 'SALARY' | 'INCOME';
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

  // Stop at the words banks put after the name, such as "on 31-12-26", "Ref 1234" or "UPI"
  const merchantMatch = smsBody.match(
    /\b(?:to|at|for)\s+(?!rs\b|inr\b|a\/c\b|your\b)([A-Za-z0-9][A-Za-z0-9 &_-]{1,40}?)(?=\s+(?:on|via|ref|upi|using|from|avl|bal|thru|dated)\b|[.,;:()@/\n]|\s*$)/i,
  );
  const merchantOrTitle = merchantMatch
    ? merchantMatch[1].trim()
    : !isDebit
      ? 'Salary / Bank Credit'
      : 'UPI / Card Spend';

  const masked = smsBody.replace(/\b\d{4,}\b/g, 'XXXX').slice(0, 180);

  return {
    // "Debited ... credited to merchant" is still a payment, so debit wording wins
    draftType: isDebit ? 'EXPENSE' : /salary/i.test(smsBody) ? 'SALARY' : 'INCOME',
    amount,
    merchantOrTitle,
    rawMaskedSnippet: masked,
  };
}
