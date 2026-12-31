import { parseReceipt, toRows } from '../src/services/receiptParser';
import { useReceiptStore } from '../src/store/receiptStore';

const today = '2026-12-31';
const read = (text: string) => parseReceipt(text.trim().split('\n'), today);

describe('receipt rows', () => {
  const line = (text: string, left: number, top: number, height = 20) => ({
    text,
    frame: { left, top, width: 100, height },
  });

  it('joins item and price columns, even on a slightly tilted photo', () => {
    // Recognition returns the left column first, then the right one
    const rows = toRows([
      line('Subtotal', 10, 100),
      line('GST', 10, 130),
      line('TOTAL', 10, 160),
      line('400.00', 300, 104),
      line('50.00', 300, 134),
      line('450.00', 300, 165),
    ]);
    expect(rows).toEqual(['Subtotal 400.00', 'GST 50.00', 'TOTAL 450.00']);
    expect(parseReceipt(rows, today).amount).toBe(450);
  });

  it('reads what a phone returned for a slightly tilted receipt', () => {
    // [text, left, top, width, height] in the order text recognition gave them
    const pieces: Array<[string, number, number, number, number]> = [
      ['Milk 1L', 89, 460, 133, 26],
      ['Date: 28/12/2026 18:45', 93, 281, 427, 34],
      ['Sub Total', 89, 539, 171, 30],
      ['Grand Total', 83, 779, 212, 29],
      ['Cash', 82, 859, 74, 27],
      ['TAX INVOICE', 396, 67, 211, 25],
      ['Fresh Mart Stores', 290, 125, 428, 40],
      ['60.00', 711, 474, 93, 23],
      ['1,485.00', 710, 553, 152, 29],
      ['*1, 509.26', 705, 793, 173, 29],
      ['2,000.00', 704, 873, 152, 29],
    ];
    const rows = toRows(
      pieces.map(([text, left, top, width, height]) => ({ text, frame: { left, top, width, height } })),
    );
    expect(rows).toContain('Milk 1L 60.00');
    expect(rows).toContain('Cash 2,000.00');
    expect(parseReceipt(rows, today)).toEqual({
      amount: 1509.26,
      date: '2026-12-28',
      merchant: 'Fresh Mart Stores',
    });
  });

  it('keeps tightly spaced lines apart', () => {
    expect(toRows([line('Rice', 10, 100), line('Milk', 10, 114)])).toEqual(['Rice', 'Milk']);
  });

  it('skips pieces without a position or text', () => {
    expect(toRows([{ text: 'x' }, line(' ', 0, 0), line('ok', 0, 0)])).toEqual(['ok']);
  });
});

describe('receipt details', () => {
  it('reads a supermarket bill', () => {
    expect(
      read(`
TAX INVOICE
Fresh Mart Pvt. Ltd.
GSTIN 29ABCDE1234F1Z5
Phone: 9876543210
Date: 28/12/2026 18:45
Rice 5kg 1 425.00 425.00
Milk 2 30.00 60.00
Sub Total 485.00
CGST 2.5% 12.13
SGST 2.5% 12.13
Total Items: 3
Grand Total Rs. 1,509.26
Cash 2000.00
Change 490.74`),
    ).toEqual({ amount: 1509.26, date: '2026-12-28', merchant: 'Fresh Mart Pvt. Ltd.' });
  });

  it.each([
    ['Subtotal 90.00\nTotal 100.00\nTotal Savings 25.00', 100],
    ['TOTAL\n₹ 1,25,000.00', 125000],
    ['Total: 450', 450],
    ['Amount Paid 75.50\nTotal 80.00', 75.5],
    ['Coffee 120.00\nCake 80.50', 120],
    ['Order No 12345\nCall 9876543210', null],
    ['Total Qty 4\nTotal 99.00', 99],
  ])('finds the total in %j', (text, amount) => {
    expect(read(text).amount).toBe(amount);
  });

  it.each([
    ['05-12-26', '2026-12-05'],
    ['2026-11-30 10:15', '2026-11-30'],
    ['Date 3 Dec 2026', '2026-12-03'],
    ['Dec 25, 2026', '2026-12-25'],
    ['12/25/2026', '2026-12-25'],
    ['31/02/2026', null],
    ['01/01/2027', null],
    ['01/01/1999', null],
    ['Item 12 abc 26', null],
  ])('reads the date in %j', (text, date) => {
    expect(read(text).date).toBe(date);
  });

  it('returns nothing for an unreadable photo', () => {
    expect(parseReceipt([], today)).toEqual({ amount: null, date: null, merchant: null });
  });
});

describe('receipt store', () => {
  const store = useReceiptStore.getState;
  const receipt = { amount: 1, date: null, merchant: null };

  it('keeps a finished scan and drops one that was cancelled or cleared by signing out', () => {
    const first = store().begin();
    store().finish(first, receipt);
    expect(store()).toMatchObject({ status: 'ready', receipt });

    const second = store().begin();
    store().clear();
    store().finish(second, receipt);
    expect(store()).toMatchObject({ status: 'idle', receipt: null });

    store().finish(store().begin(), null);
    expect(store().status).toBe('idle');
  });
});
