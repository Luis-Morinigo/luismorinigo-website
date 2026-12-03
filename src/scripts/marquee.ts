/**
 * Companies carousel (About): the movement is a CSS animation; this only wires
 * the pause button, so content that moves on its own can be stopped (WCAG 2.2.2).
 */
for (const root of document.querySelectorAll<HTMLElement>('[data-marquee]')) {
  const button = root.querySelector<HTMLButtonElement>('[data-pause-button]');
  button?.addEventListener('click', () => {
    const paused = root.dataset.paused !== 'true';
    root.dataset.paused = String(paused);
    button.dataset.state = paused ? 'paused' : 'playing';
    button.setAttribute(
      'aria-label',
      (paused ? button.dataset.playLabel : button.dataset.pauseLabel) ?? '',
    );
  });
}
