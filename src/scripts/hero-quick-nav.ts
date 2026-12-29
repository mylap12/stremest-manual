/**
 * Homepage quick links on small screens.
 *
 * The row is a native horizontal scroller (swipe/drag both ways). While it is
 * visible on a small screen, it also glides gently right-to-left, pauses, comes
 * back left-to-right, and repeats. It pauses immediately on touch, pointer,
 * wheel or keyboard focus so manual scrolling is never fought, and stays still
 * for visitors who prefer reduced motion.
 */
function initHeroQuickNav(): void {
  const scroller = document.querySelector<HTMLElement>(".home-hero .quick-nav__links");
  if (!scroller) return;

  const smallScreen = window.matchMedia("(max-width: 720px)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SPEED_PX_PER_SECOND = 30;
  const END_PAUSE_MS = 1300;
  const INTERACTION_PAUSE_MS = 2600;

  let direction = 1; // +1: content moves right-to-left (scrollLeft increases)
  let lastTimestamp = 0;
  // Give visitors a moment to see the first few links before the row starts gliding.
  let pausedUntil = performance.now() + 1800;
  let interacting = false;
  let inView = false;
  let pageVisible = document.visibilityState === "visible";

  const now = (): number => performance.now();
  const maxScroll = (): number => Math.max(0, scroller.scrollWidth - scroller.clientWidth);

  const pauseFor = (ms: number): void => {
    pausedUntil = Math.max(pausedUntil, now() + ms);
    lastTimestamp = 0;
  };

  const canAutoScroll = (): boolean =>
    smallScreen.matches &&
    !reducedMotion.matches &&
    inView &&
    pageVisible &&
    !interacting &&
    !scroller.contains(document.activeElement) &&
    now() >= pausedUntil &&
    maxScroll() > 8;

  const tick = (timestamp: number): void => {
    window.requestAnimationFrame(tick);
    if (!canAutoScroll()) {
      lastTimestamp = 0;
      return;
    }
    if (!lastTimestamp) {
      lastTimestamp = timestamp;
      return;
    }
    const delta = Math.min(timestamp - lastTimestamp, 64);
    lastTimestamp = timestamp;
    const max = maxScroll();

    if (direction > 0 && scroller.scrollLeft >= max - 0.5) {
      scroller.scrollLeft = max;
      direction = -1;
      pauseFor(END_PAUSE_MS);
      return;
    }
    if (direction < 0 && scroller.scrollLeft <= 0.5) {
      scroller.scrollLeft = 0;
      direction = 1;
      pauseFor(END_PAUSE_MS);
      return;
    }

    const step = (SPEED_PX_PER_SECOND * delta) / 1000;
    scroller.scrollLeft = Math.max(0, Math.min(max, scroller.scrollLeft + direction * step));
  };

  const beginInteraction = (): void => {
    interacting = true;
    lastTimestamp = 0;
  };
  const endInteraction = (): void => {
    if (!interacting) return;
    interacting = false;
    pauseFor(INTERACTION_PAUSE_MS);
  };

  scroller.addEventListener("pointerdown", beginInteraction, { passive: true });
  scroller.addEventListener("touchstart", beginInteraction, { passive: true });
  window.addEventListener("pointerup", endInteraction, { passive: true });
  window.addEventListener("pointercancel", endInteraction, { passive: true });
  window.addEventListener("touchend", endInteraction, { passive: true });
  window.addEventListener("touchcancel", endInteraction, { passive: true });
  scroller.addEventListener("wheel", () => pauseFor(INTERACTION_PAUSE_MS), { passive: true });
  scroller.addEventListener("focusin", () => pauseFor(INTERACTION_PAUSE_MS + 1500));
  scroller.addEventListener("focusout", () => {
    lastTimestamp = 0;
  });

  document.addEventListener("visibilitychange", () => {
    pageVisible = document.visibilityState === "visible";
    lastTimestamp = 0;
  });
  smallScreen.addEventListener?.("change", () => {
    lastTimestamp = 0;
  });
  reducedMotion.addEventListener?.("change", () => {
    lastTimestamp = 0;
  });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        inView = Boolean(entries[0]?.isIntersecting);
        lastTimestamp = 0;
      },
      { threshold: 0.2 }
    );
    observer.observe(scroller);
  } else {
    inView = true;
  }

  window.requestAnimationFrame(tick);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initHeroQuickNav, { once: true });
} else {
  initHeroQuickNav();
}
