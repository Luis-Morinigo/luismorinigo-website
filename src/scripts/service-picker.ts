/**
 * "Services of interest" in the contact form: a dropdown of checkboxes with
 * "Select all". It closes with Done, Escape, a tap outside or when the focus
 * leaves it. The checkboxes stay in the form, so they are sent as before.
 */
import { pickerSummary, selectAllState } from '@/lib/service-picker';

const root = document.querySelector<HTMLElement>('[data-service-picker]');
const toggle = root?.querySelector<HTMLButtonElement>('[data-picker-toggle]');
const summary = root?.querySelector<HTMLElement>('[data-picker-summary]');
const options = root?.querySelector<HTMLElement>('[data-picker-options]');
const all = root?.querySelector<HTMLInputElement>('[data-picker-all]');
const boxes = [...(root?.querySelectorAll<HTMLInputElement>('[name="servicios"]') ?? [])];

if (root && toggle && summary && options && all) {
  const setOpen = (open: boolean) => {
    options.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };
  const close = () => {
    setOpen(false);
    toggle.focus();
  };

  const sync = () => {
    const chosen = boxes.filter((box) => box.checked).map((box) => box.value);
    summary.textContent = pickerSummary(chosen, boxes.length, {
      empty: root.dataset.empty ?? '',
      all: root.dataset.all ?? '',
    });
    Object.assign(all, selectAllState(chosen.length, boxes.length));
  };

  toggle.addEventListener('click', () => setOpen(options.hidden !== false));
  root.querySelector('[data-picker-done]')?.addEventListener('click', close);
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !options.hidden) close();
  });
  document.addEventListener('pointerdown', (event) => {
    if (event.target instanceof Node && !root.contains(event.target)) setOpen(false);
  });
  root.addEventListener('focusout', (event) => {
    if (event.relatedTarget instanceof Node && !root.contains(event.relatedTarget)) setOpen(false);
  });

  all.addEventListener('change', () => {
    for (const box of boxes) box.checked = all.checked;
    sync();
  });
  for (const box of boxes) box.addEventListener('change', sync);

  // The values are cleared right after the event.
  root.closest('form')?.addEventListener('reset', () =>
    setTimeout(() => {
      setOpen(false);
      sync();
    }),
  );
  sync(); // the browser may restore the checkboxes when going back
}
