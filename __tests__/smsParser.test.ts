import { parseBankSmsLocally } from '../src/services/smsParser';

it.each([
  ['Rs.450.00 debited from A/c XX1234 to ZOMATO on 31-12-26. UPI Ref 412345678901', 450, 'ZOMATO'],
  ['INR 1,25,000 spent on HDFC Card xx9876 at Croma Retail. Avl limit INR 50,000', 125000, 'Croma Retail'],
  ['Sent Rs 99 to Ravi Kumar via UPI', 99, 'Ravi Kumar'],
  ['A/c XX12 debited by Rs 250; Swiggy credited. Ref 998877', 250, 'UPI / Card Spend'],
])('reads spending: %s', (sms, amount, merchantOrTitle) => {
  expect(parseBankSmsLocally(sms)).toMatchObject({ draftType: 'EXPENSE', amount, merchantOrTitle });
});

it('does not treat money received as spending', () => {
  expect(parseBankSmsLocally('Rs 500 credited to your A/c XX1234')?.draftType).toBe('INCOME');
  expect(parseBankSmsLocally('Salary of Rs 35,000 credited')?.draftType).toBe('SALARY');
});

it('ignores other messages and hides long numbers', () => {
  expect(parseBankSmsLocally('Your OTP is 123456')).toBeNull();
  expect(parseBankSmsLocally('Rs 10 paid from 123456789012 to Shop')?.rawMaskedSnippet).not.toContain('123456789012');
});
