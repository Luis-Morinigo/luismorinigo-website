/**
 * Cloudflare Turnstile, loaded only when the visitor nears the contact form or
 * focuses one of its fields, so the rest of the page does not pay for it.
 * The widget writes its token into the form (field `cf-turnstile-response`).
 */
interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  getResponse(widgetId: string): string | undefined;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const scriptUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading: Promise<TurnstileApi> | undefined;

function loadScript(): Promise<TurnstileApi> {
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.async = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile missing'));
    script.onerror = () => {
      loading = undefined;
      script.remove();
      reject(new Error('Turnstile could not load'));
    };
    document.head.append(script);
  });
  return loading;
}

export interface TurnstileWidget {
  /** Loads and renders the widget if it is not yet; resolves when it is on the page. */
  ready(): Promise<void>;
  /** Current token, or '' while the check is pending or failed. */
  token(): string;
  /** Resolves with the token once the check passes, or '' after `timeoutMs`. */
  waitForToken(timeoutMs?: number): Promise<string>;
  /** A token is single use: get a fresh one after each submission. */
  reset(): void;
}

export function lazyTurnstile(form: HTMLFormElement, container: HTMLElement): TurnstileWidget {
  let api: TurnstileApi | undefined;
  let widgetId: string | undefined;
  let rendering: Promise<void> | undefined;

  const ready = () => {
    rendering ??= loadScript().then(
      (loaded) => {
        api = loaded;
        widgetId = loaded.render(container, {
          sitekey: container.dataset.sitekey,
          language: container.dataset.lang,
          theme: 'auto',
          size: 'flexible',
          appearance: 'interaction-only',
        });
      },
      (error: unknown) => {
        rendering = undefined; // a later attempt can retry
        throw error;
      },
    );
    return rendering;
  };

  const start = () => void ready().catch(() => {});
  form.addEventListener('focusin', start, { once: true });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          start();
        }
      },
      { rootMargin: '200px 0px' },
    );
    observer.observe(form);
  }

  const token = () => (api && widgetId !== undefined ? (api.getResponse(widgetId) ?? '') : '');

  return {
    ready,
    token,
    waitForToken: (timeoutMs = 10_000) =>
      new Promise((resolve) => {
        const started = Date.now();
        const poll = () => {
          const value = token();
          if (value !== '' || Date.now() - started >= timeoutMs) resolve(value);
          else setTimeout(poll, 150);
        };
        poll();
      }),
    reset: () => {
      if (api && widgetId !== undefined) api.reset(widgetId);
    },
  };
}
