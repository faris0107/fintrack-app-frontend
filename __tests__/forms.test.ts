import { dayTimeToIso, dayToIso, equalShare, FormField, localDay, parseNames, validateFields } from '../src/utils/forms';

const fields: FormField[] = [
  { key: 'title', label: 'Title', type: 'text' },
  { key: 'amount', label: 'Amount', type: 'amount' },
  { key: 'time', label: 'Time', type: 'time', optional: true },
  { key: 'extra', label: 'Extra', type: 'amount', visibleWhen: (v) => v.title === 'show' },
];

describe('form helpers', () => {
  it('accepts valid values and ignores hidden fields', () => {
    expect(validateFields(fields, { title: 'Rent', amount: '1500.50', time: '09:30' })).toEqual({});
  });

  it.each(['0', '-5', 'abc', '1,000', '1.234', '1e3'])('rejects amount %s', (amount) => {
    expect(validateFields(fields, { title: 'Rent', amount })).toHaveProperty('amount');
  });

  it('requires visible fields and rejects bad times', () => {
    expect(Object.keys(validateFields(fields, { title: 'show', amount: '1', time: '25:00' }))).toEqual(['time', 'extra']);
    expect(validateFields(fields, { title: '  ', amount: '1' })).toHaveProperty('title');
  });

  it('keeps dates on the chosen day and rolls over months', () => {
    expect(dayToIso('2027-01-05')).toBe('2027-01-05T12:00:00.000Z');
    expect(localDay(1, new Date(2026, 11, 31))).toBe('2027-01-01');
    expect(new Date(dayTimeToIso('2027-01-05', '09:30')).getHours()).toBe(9);
  });

  it('never splits more than the total', () => {
    expect(equalShare(1800, 2)).toBe(600);
    expect(equalShare(100, 2)).toBe(33.33);
    expect(parseNames(' Alex, ,Priya ')).toEqual(['Alex', 'Priya']);
  });
});
