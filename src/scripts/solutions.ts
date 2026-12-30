/**
 * Solutions. On desktop the problems are a list and one solution shows at a time,
 * changing every 9 s or when the visitor points at, clicks or focuses another. On a phone, or
 * with prefers-reduced-motion, they are all shown one below the other.
 * `data-playing` runs the animation of an example, only while it is on screen.
 */
import { Rotator } from '@/lib/rotator';
import { pauseOnFocus, pauseOnHover, reducedMotion } from '@/scripts/auto-pause';

const root = document.querySelector<HTMLElement>('[data-solutions]');
const items = [...(root?.querySelectorAll<HTMLElement>('[data-solution]') ?? [])];

if (root && items.length > 1 && 'IntersectionObserver' in window) {
  const wide = window.matchMedia('(min-width: 56.25rem)');
  const motion = reducedMotion();
  const asList = () => wide.matches && !motion.matches;
  const picks = items.map((item) => item.querySelector<HTMLButtonElement>('[data-solution-pick]'));
  const scenes = items.map((item) => item.querySelector<HTMLElement>('[data-solution-scene]'));
  const videos = items.map((item) => item.querySelector('video'));
  const onScreen = new Set<Element>();

  const play = () =>
    scenes.forEach((scene, i) => {
      const shown = !asList() || i === rotator.index;
      const playing = shown && !motion.matches && scene !== null && onScreen.has(scene);
      const video = videos[i];
      if (video && playing !== scene?.hasAttribute('data-playing')) {
        if (playing) {
          video.currentTime = 0;
          // Rejected when the browser blocks it (e.g. power saving): the first frame stays.
          video.play().catch(() => {});
        } else video.pause();
      }
      scene?.toggleAttribute('data-playing', playing);
    });

  const rotator: Rotator = new Rotator({
    count: items.length,
    // A video stays until it ends.
    interval: (index) => (videos[index]?.duration || 9) * 1000,
    autoplay: asList(),
    onChange: (index) => {
      items.forEach((item, i) => item.toggleAttribute('data-active', i === index));
      markCurrent();
      play();
    },
    onPausedChange: (paused) => root.toggleAttribute('data-paused', paused),
  });

  const markCurrent = () =>
    picks.forEach((pick, i) => {
      if (!pick) return;
      pick.disabled = !asList();
      if (asList() && i === rotator.index) pick.setAttribute('aria-current', 'true');
      else pick.removeAttribute('aria-current');
    });

  items.forEach((_, i) => {
    const choose = () => {
      if (asList() && rotator.index !== i) rotator.go(i);
    };
    picks[i]?.addEventListener('click', choose);
    picks[i]?.addEventListener('focus', choose);
    picks[i]?.closest<HTMLElement>('.solution-head')?.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') choose();
    });
  });

  // The length of a video is known once its metadata arrives: the wait starts over with it.
  videos.forEach((video, i) =>
    video?.addEventListener('loadedmetadata', () => {
      if (i === rotator.index) rotator.setAutoplay(asList());
    }),
  );

  rotator.pause('offscreen');
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) onScreen.add(entry.target);
        else onScreen.delete(entry.target);
      }
      if (onScreen.size > 0) rotator.resume('offscreen');
      else rotator.pause('offscreen');
      play();
    },
    { threshold: 0.25 },
  );
  scenes.forEach((scene) => scene && observer.observe(scene));

  const layoutChanged = () => {
    rotator.setAutoplay(asList());
    markCurrent();
    play();
  };
  wide.addEventListener('change', layoutChanged);
  motion.addEventListener('change', layoutChanged);

  pauseOnHover(root, rotator);
  pauseOnFocus(root, rotator);
  markCurrent();
}
