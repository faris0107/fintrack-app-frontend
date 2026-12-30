import { formatCurrency } from '../src/utils/currency';

describe('formatCurrency', () => {
  it('formats INR with en-IN grouping by default', () => {
    expect(formatCurrency(35000)).toBe('₹35,000.00');
    expect(formatCurrency(125000.5)).toBe('₹1,25,000.50');
  });

  it('formats negative balances cleanly', () => {
    expect(formatCurrency(-500)).toBe('-₹500.00');
  });
});
