/**
 * The long homepage guide uses content-visibility: auto so its ~4,400 words do
 * not delay the first paint. Before jumping to a heading from the sticky table
 * of contents, reveal the article so the anchor lands on the real heading
 * position rather than the placeholder estimate.
 */
function initArticleToc(): void {
  const article = document.getElementById("guide");
  if (!article) return;

  const reveal = (): void => {
    article.classList.add("is-revealed");
  };

  const targetFor = (hash: string): HTMLElement | null => {
    if (!hash || hash === "#") return null;
    let id = hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // Keep the raw id when it is not percent-encoded.
    }
    const target = document.getElementById(id);
    return target && article.contains(target) ? target : null;
  };

  const jump = (hash: string, updateUrl: boolean): boolean => {
    const target = targetFor(hash);
    if (!target) return false;
    reveal();
    if (updateUrl) {
      window.history.pushState(null, "", `#${target.id}`);
    }
    window.requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return true;
  };

  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      if (jump(link.hash, true)) event.preventDefault();
    });
  });

  window.addEventListener("hashchange", () => {
    jump(window.location.hash, false);
  });

  // Deep links (/ #heading) need the article revealed before the jump. The
  // browser's native hash scroll can fire before the revealed layout settles, so
  // snap to the target again on window load when a hash is present.
  const jumpOnLoad = (): void => {
    const target = targetFor(window.location.hash);
    if (!target) return;
    reveal();
    // Override `html { scroll-behavior: smooth }` for deep links so the reader
    // lands directly on the linked heading instead of animating through 4,000 words.
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    target.scrollIntoView({ block: "start" });
    root.style.scrollBehavior = previous;
  };
  if (window.location.hash) {
    reveal();
    window.requestAnimationFrame(jumpOnLoad);
    window.addEventListener("load", jumpOnLoad, { once: true });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initArticleToc, { once: true });
} else {
  initArticleToc();
}
