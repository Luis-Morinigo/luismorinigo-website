/**
 * Contact form: validates each field in the page language, waits for the
 * Turnstile token and sends to /api/contacto with fetch, showing success or
 * error without leaving the page. The form needs JavaScript: without it the
 * page shows a notice with the direct channels instead (spec 86).
 */
import { requiredFields, validateContact, type FieldError } from '@/lib/contact-form';
import { lazyTurnstile } from '@/scripts/turnstile';

type ErrorField = 'name' | 'email' | 'mensaje' | 'telefono' | 'acepta';
const errorFields: readonly ErrorField[] = ['name', 'email', 'telefono', 'mensaje', 'acepta'];

const form = document.querySelector<HTMLFormElement>('[data-contact-form]');
const submit = form?.querySelector<HTMLButtonElement>('[data-submit]');
const status = form?.querySelector<HTMLElement>('[data-status]');
const captcha = form?.querySelector<HTMLElement>('[data-turnstile]');

if (form && submit && status && captcha) {
  form.noValidate = true;
  const msg = form.dataset;
  const submitLabel = submit.textContent ?? '';
  const widget = lazyTurnstile(form, captcha);

  const fieldMessage: Record<FieldError, string> = {
    required: msg.msgRequired ?? '',
    email: msg.msgEmail ?? '',
    tooLong: msg.msgTooLong ?? '',
    invalid: msg.msgInvalid ?? '',
  };

  const control = (field: ErrorField) =>
    form.elements.namedItem(field) as HTMLInputElement | HTMLTextAreaElement;
  const consent = control('acepta') as HTMLInputElement;
  const messageFor = (field: ErrorField, error: FieldError) =>
    field === 'acepta' ? (msg.msgConsent ?? '') : fieldMessage[error];
  const errorFor = (field: ErrorField) =>
    form.querySelector<HTMLElement>(`[data-error-for="${field}"]`);

  const setError = (field: ErrorField, text: string | null) => {
    const input = control(field);
    const error = errorFor(field);
    if (text) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    if (error) {
      error.textContent = text ?? '';
      error.classList.toggle('hidden', !text);
    }
  };

  /** Shows the errors by field and focuses the first one; false when there are none. */
  const showErrors = (errors: Partial<Record<string, FieldError>>) => {
    for (const field of errorFields) {
      const error = errors[field];
      setError(field, error ? messageFor(field, error) : null);
    }
    const first = errorFields.find((f) => errors[f]);
    if (first) control(first).focus();
    return first !== undefined;
  };

  const showStatus = (text: string) => {
    status.textContent = text;
    status.classList.remove('hidden');
  };

  for (const field of errorFields) {
    control(field).addEventListener(field === 'acepta' ? 'change' : 'input', () => {
      if (control(field).hasAttribute('aria-invalid')) setError(field, null);
    });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    status.classList.add('hidden');

    const values = Object.fromEntries(requiredFields.map((f) => [f, control(f).value]));
    const errors: Partial<Record<ErrorField, FieldError>> = validateContact(values);
    if (!consent.checked) errors.acepta = 'required';
    if (showErrors(errors)) return;

    submit.disabled = true;
    submit.textContent = msg.msgSending ?? submitLabel;
    try {
      await widget.ready();
      if ((await widget.waitForToken()) === '') {
        showStatus(msg.msgCaptcha ?? '');
        return;
      }
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new FormData(form),
      });
      const result = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        errors?: Partial<Record<string, FieldError>>;
      };
      if (response.ok && result.ok) {
        form.reset();
        showStatus(msg.msgSuccess ?? '');
      } else if (result.error === 'invalid' && result.errors && showErrors(result.errors)) {
        // Field errors are shown next to each field.
      } else if (result.error === 'rateLimited') {
        showStatus(msg.msgRateLimited ?? '');
      } else if (result.error === 'captcha') {
        showStatus(msg.msgCaptcha ?? '');
      } else {
        showStatus(msg.msgError ?? '');
      }
    } catch {
      showStatus(msg.msgError ?? '');
    } finally {
      widget.reset(); // tokens are single use
      submit.disabled = false;
      submit.textContent = submitLabel;
    }
  });
}
