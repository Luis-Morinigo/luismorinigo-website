import { describe, expect, it, vi } from 'vitest';
import type { ContactMessage } from './contact-form';
import { createMailer, developmentFrom, parseAddress, renderContactMail } from './contact-mail';

const message: ContactMessage = {
  name: 'Ana <b>',
  email: 'ana@empresa.com',
  telefono: '+54 11 1234-5678',
  servicios: ['Finanzas', 'SaaS a medida'],
  mensaje: 'Hola,\n<script>alert(1)</script> & "más"',
  idioma: 'en',
};

describe('renderContactMail', () => {
  const mail = renderContactMail(message);

  it('puts the language in the subject', () => {
    expect(mail.subject).toBe('Nuevo mensaje desde luismorinigo.com (EN)');
  });

  it('lists every field in the plain text', () => {
    expect(mail.text).toBe(
      [
        'Nombre: Ana <b>',
        'Correo: ana@empresa.com',
        'Teléfono: +54 11 1234-5678',
        'Servicios: Finanzas, SaaS a medida',
        'Idioma: EN',
        '',
        'Mensaje:',
        message.mensaje,
      ].join('\n'),
    );
  });

  it('writes one table row per field, back to back', () => {
    expect(mail.html.match(/<tr>/g)).toHaveLength(5);
    expect(mail.html).toMatch(/<table[^>]*><tr>.*<\/tr><tr>.*<\/tr><\/table>/);
  });

  it('escapes the visitor input in the HTML', () => {
    expect(mail.html).toContain('Ana &lt;b&gt;');
    expect(mail.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;más&quot;');
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).not.toContain('<b>');
    expect(renderContactMail({ ...message, name: "O'Neil" }).html).toContain('O&#39;Neil');
  });

  it('shows a dash for an empty phone and no services', () => {
    const empty = renderContactMail({ ...message, telefono: '', servicios: [] });
    expect(empty.text).toContain('Teléfono: —\nServicios: —');
    expect(empty.html).toContain(
      '<td style="padding:6px 12px;border-bottom:1px solid #eee;vertical-align:top">—</td>',
    );
  });
});

describe('parseAddress', () => {
  it('splits a display name from the address', () => {
    expect(parseAddress('Luis Morinigo Web <web@localhost>')).toEqual({
      name: 'Luis Morinigo Web',
      email: 'web@localhost',
    });
  });

  it('trims the address inside the brackets', () => {
    expect(parseAddress('Web < web@localhost >')).toEqual({ name: 'Web', email: 'web@localhost' });
    expect(parseAddress('< web@localhost >')).toEqual({ email: 'web@localhost' });
  });

  it('allows spaces after the brackets but nothing else', () => {
    expect(parseAddress('Web <web@localhost>  ')).toEqual({ name: 'Web', email: 'web@localhost' });
    expect(parseAddress('Web <web@localhost> x')).toEqual({ email: 'Web <web@localhost> x' });
  });

  it('reads a value split across lines as a bare address', () => {
    expect(parseAddress('Bad\nWeb <web@localhost>')).toEqual({ email: 'Bad\nWeb <web@localhost>' });
  });

  it('parses the development sender', () => {
    expect(parseAddress(developmentFrom)).toEqual({
      name: 'Luis Morinigo Web',
      email: 'web@localhost',
    });
  });

  it('accepts a bare address, with or without brackets', () => {
    expect(parseAddress(' web@localhost ')).toEqual({ email: 'web@localhost' });
    expect(parseAddress('<web@localhost>')).toEqual({ email: 'web@localhost' });
  });
});

function fakeFetch(status = 200, body = '{}') {
  return vi.fn<typeof fetch>(async () => new Response(body, { status }));
}
const sentBody = (spy: ReturnType<typeof fakeFetch>) =>
  JSON.parse(String(spy.mock.calls[0][1]?.body));
const base = {
  production: false,
  from: 'Luis Morinigo Web <web@mail.luismorinigo.com>',
  to: 'consultas@luismorinigo.com',
  mailpitUrl: 'http://127.0.0.1:8045/',
};

describe('createMailer', () => {
  it('sends through Resend when there is a key', async () => {
    const spy = fakeFetch();
    await createMailer({ ...base, resendApiKey: ' re_123 ', fetch: spy })(message);
    const [url, init] = spy.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer re_123',
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    const mail = renderContactMail(message);
    expect(sentBody(spy)).toEqual({
      from: base.from,
      to: ['consultas@luismorinigo.com'],
      reply_to: 'Ana <b> <ana@empresa.com>',
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    });
  });

  it('sends through Mailpit without a key outside production', async () => {
    const spy = fakeFetch();
    await createMailer({ ...base, resendApiKey: '  ', fetch: spy })(message);
    expect(spy.mock.calls[0][0]).toBe('http://127.0.0.1:8045/api/v1/send');
    expect(spy.mock.calls[0][1]?.headers).toEqual({ 'Content-Type': 'application/json' });
    const mail = renderContactMail(message);
    expect(sentBody(spy)).toEqual({
      From: { Email: 'web@mail.luismorinigo.com', Name: 'Luis Morinigo Web' },
      To: [{ Email: 'consultas@luismorinigo.com' }],
      ReplyTo: [{ Email: 'ana@empresa.com', Name: 'Ana <b>' }],
      Subject: mail.subject,
      Text: mail.text,
      HTML: mail.html,
    });
  });

  it('drops every trailing slash of the Mailpit URL', async () => {
    const spy = fakeFetch();
    await createMailer({ ...base, mailpitUrl: 'http://127.0.0.1:8045//', fetch: spy })(message);
    expect(spy.mock.calls[0][0]).toBe('http://127.0.0.1:8045/api/v1/send');
  });

  it('fails with the status alone when the error body cannot be read', async () => {
    const unreadable = vi.fn<typeof fetch>(
      async () =>
        ({
          ok: false,
          status: 500,
          text: () => Promise.reject(new Error('x')),
        }) as unknown as Response,
    );
    await expect(createMailer({ ...base, fetch: unreadable })(message)).rejects.toThrow(
      /^http:\/\/127\.0\.0\.1:8045\/api\/v1\/send answered 500: $/,
    );
  });

  it('sends a bare from address to Mailpit with an empty name', async () => {
    const spy = fakeFetch();
    await createMailer({ ...base, from: 'web@localhost', fetch: spy })(message);
    expect(sentBody(spy).From).toEqual({ Email: 'web@localhost', Name: '' });
  });

  it('refuses to run without a key in production', () => {
    expect(() => createMailer({ ...base, production: true })).toThrow(/RESEND_API_KEY/);
    expect(() => createMailer({ ...base, production: true, resendApiKey: ' ' })).toThrow(
      /RESEND_API_KEY/,
    );
    expect(() => createMailer({ ...base, production: true, resendApiKey: 're_1' })).not.toThrow();
  });

  it('fails with the status and the start of the answer when the service rejects', async () => {
    const spy = fakeFetch(422, `{"message":"invalid from"}${'x'.repeat(400)}`);
    const send = createMailer({ ...base, resendApiKey: 're_1', fetch: spy });
    await expect(send(message)).rejects.toThrow(
      /^https:\/\/api\.resend\.com\/emails answered 422: \{"message":"invalid from"\}x+$/,
    );
    await expect(send(message)).rejects.toThrow(
      new RegExp(`^.{${'https://api.resend.com/emails answered 422: '.length + 300}}$`),
    );
  });

  it('aborts a request that takes longer than the timeout', async () => {
    const slow = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) =>
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason)),
        ),
    );
    const send = createMailer({ ...base, fetch: slow, timeoutMs: 20 });
    await expect(send(message)).rejects.toThrow();
  });
});
