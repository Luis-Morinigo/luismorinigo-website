import { describe, expect, it } from 'vitest';
import { contactLocale, maxLength, parseContact, validateContact } from './contact-form';

const valid = { name: 'Ana', email: 'ana@empresa.com', mensaje: 'Hola' };

describe('validateContact', () => {
  it('accepts a complete form', () => {
    expect(validateContact(valid)).toEqual({});
  });

  it('marks every empty required field', () => {
    expect(validateContact({ name: ' ', email: '', mensaje: '' })).toEqual({
      name: 'required',
      email: 'required',
      mensaje: 'required',
    });
  });

  it('rejects a value over the maximum length', () => {
    expect(validateContact({ ...valid, name: 'a'.repeat(maxLength.name) })).toEqual({});
    expect(validateContact({ ...valid, name: 'a'.repeat(maxLength.name + 1) })).toEqual({
      name: 'tooLong',
    });
    expect(validateContact({ ...valid, mensaje: 'a'.repeat(maxLength.mensaje + 1) })).toEqual({
      mensaje: 'tooLong',
    });
    const longEmail = `${'a'.repeat(maxLength.email)}@x.com`;
    expect(validateContact({ ...valid, email: longEmail })).toEqual({ email: 'tooLong' });
  });

  it('measures the trimmed value', () => {
    expect(validateContact({ ...valid, name: `  ${'a'.repeat(maxLength.name)}  ` })).toEqual({});
  });

  it('treats missing fields as empty', () => {
    expect(validateContact({})).toEqual({
      name: 'required',
      email: 'required',
      mensaje: 'required',
    });
  });

  it('accepts an email with spaces around it', () => {
    expect(validateContact({ ...valid, email: ' ana@empresa.com ' })).toEqual({});
  });

  it('rejects text before or after the email', () => {
    expect(validateContact({ ...valid, email: 'ana empresa@x.com' })).toEqual({ email: 'email' });
    expect(validateContact({ ...valid, email: 'ana@empresa.com x' })).toEqual({ email: 'email' });
  });

  it('rejects a malformed email', () => {
    expect(validateContact({ ...valid, email: 'ana@empresa' })).toEqual({ email: 'email' });
    expect(validateContact({ ...valid, email: 'ana empresa.com' })).toEqual({ email: 'email' });
  });
});

describe('contactLocale', () => {
  it('accepts only es and en', () => {
    expect(contactLocale('es')).toBe('es');
    expect(contactLocale('en')).toBe('en');
    expect(contactLocale('pt')).toBeNull();
    expect(contactLocale(null)).toBeNull();
  });
});

describe('parseContact', () => {
  const services = ['Finanzas', 'Capacitación', 'SaaS a medida'];
  const form = (entries: [string, string][]) => {
    const data = new FormData();
    for (const [k, v] of entries) data.append(k, v);
    return data;
  };
  const base: [string, string][] = [
    ['name', ' Ana '],
    ['email', 'ana@empresa.com'],
    ['mensaje', 'Hola'],
    ['idioma', 'es'],
    ['acepta', 'on'],
  ];

  it('returns the trimmed message with its services and language', () => {
    expect(
      parseContact(
        form([
          ...base,
          ['telefono', '+54 11 6452-1396'],
          ['servicios', 'Finanzas'],
          ['servicios', 'SaaS a medida'],
        ]),
        services,
      ),
    ).toEqual({
      ok: true,
      message: {
        name: 'Ana',
        email: 'ana@empresa.com',
        mensaje: 'Hola',
        telefono: '+54 11 6452-1396',
        servicios: ['Finanzas', 'SaaS a medida'],
        idioma: 'es',
      },
    });
  });

  it('accepts no phone and no services', () => {
    const parsed = parseContact(form(base), services);
    expect(parsed).toMatchObject({ ok: true, message: { telefono: '', servicios: [] } });
  });

  it('reports every invalid field', () => {
    expect(
      parseContact(
        form([
          ['idioma', 'pt'],
          ['servicios', 'Otro'],
        ]),
        services,
      ),
    ).toEqual({
      ok: false,
      errors: {
        name: 'required',
        email: 'required',
        mensaje: 'required',
        servicios: 'invalid',
        idioma: 'invalid',
        acepta: 'required',
      },
    });
  });

  it('requires consent to the privacy policy', () => {
    const without = base.filter(([k]) => k !== 'acepta');
    expect(parseContact(form(without), services)).toEqual({
      ok: false,
      errors: { acepta: 'required' },
    });
    expect(parseContact(form([...without, ['acepta', 'yes']]), services)).toEqual({
      ok: false,
      errors: { acepta: 'required' },
    });
  });

  it('rejects a missing language', () => {
    expect(parseContact(form(base.filter(([k]) => k !== 'idioma')), services)).toEqual({
      ok: false,
      errors: { idioma: 'invalid' },
    });
  });

  it('rejects a repeated service', () => {
    expect(
      parseContact(form([...base, ['servicios', 'Finanzas'], ['servicios', 'Finanzas']]), services),
    ).toEqual({ ok: false, errors: { servicios: 'invalid' } });
  });

  it('rejects a malformed or too long phone', () => {
    expect(parseContact(form([...base, ['telefono', 'llamame']]), services)).toEqual({
      ok: false,
      errors: { telefono: 'invalid' },
    });
    expect(parseContact(form([...base, ['telefono', '12345']]), services)).toEqual({
      ok: false,
      errors: { telefono: 'invalid' },
    });
    expect(
      parseContact(form([...base, ['telefono', '1'.repeat(maxLength.telefono + 1)]]), services),
    ).toEqual({ ok: false, errors: { telefono: 'tooLong' } });
    expect(
      parseContact(form([...base, ['telefono', '1'.repeat(maxLength.telefono)]]), services),
    ).toMatchObject({ ok: true });
  });

  it('rejects text around a phone number', () => {
    for (const telefono of ['abc 1234567', '1234567 abc']) {
      expect(parseContact(form([...base, ['telefono', telefono]]), services)).toEqual({
        ok: false,
        errors: { telefono: 'invalid' },
      });
    }
  });

  it('rejects a file sent as a service', () => {
    const data = form(base);
    data.append('servicios', new Blob(['Finanzas']), 'Finanzas');
    expect(parseContact(data, services)).toEqual({
      ok: false,
      errors: { servicios: 'invalid' },
    });
  });

  it('treats a file in a text field as empty', () => {
    const data = form(base.filter(([k]) => k !== 'name'));
    data.append('name', new Blob(['x']), 'x.txt');
    expect(parseContact(data, services)).toEqual({ ok: false, errors: { name: 'required' } });
  });
});
