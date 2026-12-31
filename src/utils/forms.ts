export type FormValues = Record<string, string>;

interface BaseField {
  key: string;
  label: string;
  optional?: boolean;
  placeholder?: string;
  initial?: string;
  maxLength?: number;
  visibleWhen?: (values: FormValues) => boolean;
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
    } else if (f.type === 'amount' && !(/^\d+(\.\d{1,2})?$/.test(value) && Number(value) > 0)) {
      errors[f.key] = 'Enter an amount above 0, with at most 2 decimals';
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
