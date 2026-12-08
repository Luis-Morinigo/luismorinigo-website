export const requiredFields = ['name', 'email', 'mensaje'] as const;
export type RequiredField = (typeof requiredFields)[number];
export type ContactField = RequiredField | 'telefono' | 'servicios' | 'idioma';
export type FieldError = 'required' | 'email' | 'tooLong' | 'invalid';
export type ContactLocale = 'es' | 'en';

/** Longest accepted value per field: the form's maxlength and the server's check. */
export const maxLength = { name: 100, email: 254, telefono: 40, mensaje: 5000 } as const;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[\d\s().-]{6,40}$/;

/** Errors of the required fields, by field. Empty when they can be sent. */
export function validateContact(
  values: Partial<Record<RequiredField, string>>,
): Partial<Record<RequiredField, FieldError>> {
  const errors: Partial<Record<RequiredField, FieldError>> = {};
  for (const field of requiredFields) {
    const value = values[field]?.trim() ?? '';
    if (value === '') errors[field] = 'required';
    else if (value.length > maxLength[field]) errors[field] = 'tooLong';
  }
  if (!errors.email && !emailPattern.test(values.email?.trim() ?? '')) errors.email = 'email';
  return errors;
}

export interface ContactMessage {
  name: string;
  email: string;
  telefono: string;
  servicios: string[];
  mensaje: string;
  idioma: ContactLocale;
}

export type ParsedContact =
  | { ok: true; message: ContactMessage }
  | { ok: false; errors: Partial<Record<ContactField, FieldError>> };

/** Reads the locale of a submission: 'es' or 'en', or null when it is anything else. */
export function contactLocale(value: unknown): ContactLocale | null {
  return value === 'es' || value === 'en' ? value : null;
}

/**
 * Server-side validation of a submission. `services` are the checkbox options of
 * the submission's language: any other value is rejected, not silently dropped.
 */
export function parseContact(form: FormData, services: readonly string[]): ParsedContact {
  const text = (name: string) => {
    const value = form.get(name);
    return typeof value === 'string' ? value.trim() : '';
  };
  const values = { name: text('name'), email: text('email'), mensaje: text('mensaje') };
  const errors: Partial<Record<ContactField, FieldError>> = validateContact(values);

  const telefono = text('telefono');
  if (telefono.length > maxLength.telefono) errors.telefono = 'tooLong';
  else if (telefono !== '' && !phonePattern.test(telefono)) errors.telefono = 'invalid';

  const servicios = form.getAll('servicios').map((v) => (typeof v === 'string' ? v : ''));
  if (
    servicios.some((s) => !services.includes(s)) ||
    new Set(servicios).size !== servicios.length
  ) {
    errors.servicios = 'invalid';
  }

  const idioma = contactLocale(text('idioma'));
  if (!idioma) errors.idioma = 'invalid';

  if (Object.keys(errors).length > 0 || !idioma) return { ok: false, errors };
  return { ok: true, message: { ...values, telefono, servicios, idioma } };
}

/**
 * JSON body for Web3Forms from the form entries: repeated names (the services
 * checkboxes) are joined, and the no-JavaScript redirect is left out.
 * Removed with Web3Forms in spec 86 T6.
 */
export function toPayload(entries: Iterable<[string, string]>): Record<string, string> {
  const payload: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (key === 'redirect') continue;
    payload[key] = key in payload ? `${payload[key]}, ${value}` : value;
  }
  return payload;
}
