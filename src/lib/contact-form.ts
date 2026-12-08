export const requiredFields = ['name', 'email', 'mensaje'] as const;
export type RequiredField = (typeof requiredFields)[number];
export type ContactField = RequiredField | 'telefono' | 'servicios' | 'idioma' | 'acepta';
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
    else if (field === 'email' && !emailPattern.test(value)) errors.email = 'email';
  }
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

  // A file never equals one of the options, so checking membership also rejects it.
  const servicios = form.getAll('servicios') as string[];
  if (
    servicios.some((s) => !services.includes(s)) ||
    new Set(servicios).size !== servicios.length
  ) {
    errors.servicios = 'invalid';
  }

  // Consent to the privacy policy (spec 87): the checkbox posts "on" when ticked.
  if (form.get('acepta') !== 'on') errors.acepta = 'required';

  const idioma = contactLocale(text('idioma'));
  if (!idioma) errors.idioma = 'invalid';

  if (Object.keys(errors).length > 0 || !idioma) return { ok: false, errors };
  return { ok: true, message: { ...values, telefono, servicios, idioma } };
}
