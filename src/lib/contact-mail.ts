import type { ContactMessage } from '@/lib/contact-form';

export interface ContactMail {
  subject: string;
  text: string;
  html: string;
}

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

/** The mail Luis receives (always in Spanish), with the visitor's language in the subject. */
export function renderContactMail(message: ContactMessage): ContactMail {
  const rows: [string, string][] = [
    ['Nombre', message.name],
    ['Correo', message.email],
    ['Teléfono', message.telefono || '—'],
    ['Servicios', message.servicios.join(', ') || '—'],
    ['Idioma', message.idioma.toUpperCase()],
  ];
  const subject = `Nuevo mensaje desde luismorinigo.com (${message.idioma.toUpperCase()})`;
  const text = [...rows.map(([k, v]) => `${k}: ${v}`), '', 'Mensaje:', message.mensaje].join('\n');
  const cell = 'padding:6px 12px;border-bottom:1px solid #eee;vertical-align:top';
  const html = `<!doctype html>
<html lang="es"><body style="font-family:system-ui,sans-serif;color:#1a1a1a;line-height:1.5">
<h1 style="font-size:18px">${escapeHtml(subject)}</h1>
<table style="border-collapse:collapse">${rows
    .map(
      ([k, v]) =>
        `<tr><th style="${cell};text-align:left">${k}</th><td style="${cell}">${escapeHtml(v)}</td></tr>`,
    )
    .join('')}</table>
<h2 style="font-size:16px;margin-top:24px">Mensaje</h2>
<p style="white-space:pre-wrap">${escapeHtml(message.mensaje)}</p>
<p style="color:#666;font-size:13px">Respondé este correo para escribirle a ${escapeHtml(message.name)}.</p>
</body></html>`;
  return { subject, text, html };
}

/** "Name <a@b.c>" → { name, email }; a bare address has no name. */
export function parseAddress(value: string): { name?: string; email: string } {
  const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(value);
  if (!match) return { email: value.trim() };
  return match[1] ? { name: match[1], email: match[2].trim() } : { email: match[2].trim() };
}

export interface MailerConfig {
  /** Resend key; empty sends to the local Mailpit instead (development only). */
  resendApiKey?: string;
  production: boolean;
  from: string;
  to: string;
  mailpitUrl: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export const developmentFrom = 'Luis Morinigo Web <web@localhost>';

/** Sends a contact message through Resend, or through Mailpit when there is no key. */
export function createMailer(config: MailerConfig): (message: ContactMessage) => Promise<void> {
  const request = config.fetch ?? fetch;
  const timeout = config.timeoutMs ?? 10_000;
  const key = config.resendApiKey?.trim() ?? '';
  if (key === '' && config.production) {
    throw new Error('RESEND_API_KEY is required with PUBLIC_ENV=production (principle 3)');
  }

  const post = async (url: string, headers: Record<string, string>, body: unknown) => {
    const response = await request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(`${url} answered ${response.status}: ${detail.slice(0, 300)}`);
    }
  };

  return async (message) => {
    const mail = renderContactMail(message);
    const replyTo = { name: message.name, email: message.email };
    if (key !== '') {
      await post(
        'https://api.resend.com/emails',
        { Authorization: `Bearer ${key}` },
        {
          from: config.from,
          to: [config.to],
          reply_to: `${replyTo.name} <${replyTo.email}>`,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
        },
      );
      return;
    }
    const from = parseAddress(config.from);
    await post(
      `${config.mailpitUrl.replace(/\/+$/, '')}/api/v1/send`,
      {},
      {
        From: { Email: from.email, Name: from.name ?? '' },
        To: [{ Email: config.to }],
        ReplyTo: [{ Email: replyTo.email, Name: replyTo.name }],
        Subject: mail.subject,
        Text: mail.text,
        HTML: mail.html,
      },
    );
  };
}
