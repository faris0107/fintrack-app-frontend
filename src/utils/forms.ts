export type FormValues = Record<string, string>;

interface BaseField {
  key: string;
  label: string;
  optional?: boolean;
  placeholder?: string;
  initial?: string;
  maxLength?: number;
  visibleWhen?: (values: FormValues) => boolean;
  /** Keyboard and masking for text fields that aren't plain sentences. */
  input?: 'password' | 'email' | 'code';
  /** Amounts must be above 0 unless this is set. */
  allowZero?: boolean;
}

export type FormField =
  | (BaseField & { type: 'text' | 'multiline' | 'amount' | 'date' | 'time' | 'toggle' })
  | (BaseField & { type: 'choice'; options: Array<{ value: string; label: string }> });

const pad = (n: number) => String(n).padStart(2, '0');

/** Calendar date on this device as YYYY-MM-DD, optionally offset by whole days. */
export function localDay(offsetDays = 0, from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offsetDays);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Noon UTC keeps a date-only value on the same calendar day in the backend and in the user's timezone. */
export function dayToIso(day: string): string {
  return `${day}T12:00:00.000Z`;
}

/** Calendar day of a stored timestamp on this device. */
export function isoToDay(iso: string): string {
  return localDay(0, new Date(iso));
}

/** The backend requires a reason of at least 3 characters when a loan is changed. */
export function validateReason(reason: string): Record<string, string> {
  return reason.trim().length < 3 ? { changeReason: 'Enter at least 3 characters' } : {};
}

/** The same rules the backend applies, so mistakes show next to the field. */
export function validateNewPassword(next: string, repeat: string): Record<string, string> {
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$/.test(next)) {
    return { next: 'Use 8 or more characters with upper and lower case letters, a number and a symbol' };
  }
  return next === repeat ? {} : { repeat: 'The passwords are different' };
}

/** A calendar month moved by whole months, for example December 2026 + 1 = January 2027. */
export function shiftMonth(year: number, month: number, by: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + by;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function dayTimeToIso(day: string, time: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min).toISOString();
}

export const optionalText = (value?: string): string | undefined => value?.trim() || undefined;

export function initialValues(fields: FormField[]): FormValues {
  return Object.fromEntries(fields.map((f) => [f.key, f.initial ?? (f.type === 'toggle' ? 'false' : '')]));
}

export function validateFields(fields: FormField[], values: FormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    if (f.visibleWhen && !f.visibleWhen(values)) continue;
    const value = (values[f.key] ?? '').trim();
    if (!value) {
      if (!f.optional) errors[f.key] = `${f.label} is required`;
    } else if (f.type === 'amount' && !(/^\d+(\.\d{1,2})?$/.test(value) && (f.allowZero || Number(value) > 0))) {
      errors[f.key] = f.allowZero
        ? 'Enter an amount with at most 2 decimals'
        : 'Enter an amount above 0, with at most 2 decimals';
    } else if (f.input === 'email' && !/^\S+@\S+\.\S+$/.test(value)) {
      errors[f.key] = 'Enter a valid email address';
    } else if (f.type === 'time' && !/^([01]?\d|2[0-3]):[0-5]\d$/.test(value)) {
      errors[f.key] = 'Use 24-hour time, for example 09:30';
    }
  }
  return errors;
}

export function parseNames(value: string): string[] {
  return value.split(',').map((n) => n.trim()).filter(Boolean);
}

/** Share for each other person; the user keeps their own part and any rounding remainder. */
export function equalShare(total: number, otherPeople: number): number {
  return Math.floor(Math.round(total * 100) / (otherPeople + 1)) / 100;
}
