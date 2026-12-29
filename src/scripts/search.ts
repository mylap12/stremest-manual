/**
 * Client-side search:
 *  - the dedicated /search/ page
 *  - the homepage hero combobox with instant suggestions
 * Both use the static /data/search-index.json generated at build time, which is
 * fetched lazily only when a visitor focuses or types in a search box.
 */
import {
  searchEntries,
  type SearchEntry,
  type SearchIndex
} from "../lib/search-index";

let cachedEntries: SearchEntry[] | null = null;
let indexPromise: Promise<SearchEntry[]> | null = null;

function loadIndex(): Promise<SearchEntry[]> {
  if (cachedEntries) return Promise.resolve(cachedEntries);
  if (indexPromise) return indexPromise;
  indexPromise = fetch("/data/search-index.json", { headers: { Accept: "application/json" } })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<SearchIndex>;
    })
    .then((data) => {
      cachedEntries = Array.isArray(data.entries) ? data.entries : [];
      return cachedEntries;
    })
    .catch((error) => {
      indexPromise = null;
      throw error;
    });
  return indexPromise;
}

/* -------------------------------------------------------------------------- */
/* Dedicated search page                                                      */
/* -------------------------------------------------------------------------- */

function initSearchPage(): void {
  const form = document.querySelector<HTMLFormElement>("[data-search-page-form]");
  const input = document.querySelector<HTMLInputElement>("[data-search-page-input]");
  const results = document.querySelector<HTMLElement>("[data-search-page-results]");
  const status = document.querySelector<HTMLElement>("[data-search-page-status]");
  const empty = document.querySelector<HTMLElement>("[data-search-page-empty]");
  if (!form || !input || !results || !status) return;

  let debounce = 0 as number;
  let requestId = 0;

  const renderResults = (query: string, entries: SearchEntry[]): void => {
    results.replaceChildren();
    const clean = query.trim();
    if (!clean) {
      status.textContent = "Type a team, league or event to search the StreamEast schedule.";
      if (empty) empty.hidden = true;
      return;
    }
    const matches = searchEntries(entries, clean, 40);
    status.textContent =
      matches.length === 0
        ? `No results found for “${clean}”. Try a team name, a league such as NBA, or an event title.`
        : `${matches.length} ${matches.length === 1 ? "result" : "results"} for “${clean}”`;
    if (empty) empty.hidden = matches.length !== 0;

    const fragment = document.createDocumentFragment();
    for (const entry of matches) {
      const link = document.createElement("a");
      link.className = "search-result";
      link.href = entry.url;

      const logoWrap = document.createElement("span");
      logoWrap.className = "search-result__logo";
      const img = document.createElement("img");
      img.src = entry.logo;
      img.alt = "";
      img.width = 44;
      img.height = 44;
      img.loading = "lazy";
      img.decoding = "async";
      logoWrap.append(img);

      const copy = document.createElement("span");
      copy.className = "search-result__copy";
      const kind = document.createElement("span");
      kind.className = `search-result__kind search-result__kind--${entry.type}`;
      kind.textContent = entry.type === "league" ? "League" : "Match";
      const title = document.createElement("strong");
      title.textContent = entry.title;
      const subtitle = document.createElement("span");
      subtitle.className = "search-result__sub";
      subtitle.textContent = entry.subtitle;
      copy.append(kind, title, subtitle);

      const arrow = document.createElement("span");
      arrow.className = "search-result__arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "→";

      link.append(logoWrap, copy, arrow);
      fragment.append(link);
    }
    results.append(fragment);
  };

  const run = (updateUrl: boolean): void => {
    const query = input.value.trim();
    const id = ++requestId;
    if (updateUrl) {
      const url = new URL(window.location.href);
      if (query) url.searchParams.set("q", query);
      else url.searchParams.delete("q");
      window.history.replaceState(null, "", url);
    }
    if (!query) {
      renderResults("", []);
      return;
    }
    if (!cachedEntries) {
      status.textContent = "Loading search…";
      results.replaceChildren();
      if (empty) empty.hidden = true;
    }
    loadIndex()
      .then((entries) => {
        if (id !== requestId) return;
        renderResults(query, entries);
      })
      .catch(() => {
        if (id !== requestId) return;
        results.replaceChildren();
        if (empty) empty.hidden = true;
        status.textContent = "Search is temporarily unavailable. Please try again or browse the leagues below.";
      });
  };

  const initial = new URLSearchParams(window.location.search).get("q") || "";
  if (initial) {
    input.value = initial;
    run(false);
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    run(true);
  });
  input.addEventListener("input", () => {
    window.clearTimeout(debounce);
    debounce = window.setTimeout(() => run(true), 140);
  });
  input.addEventListener("focus", () => {
    void loadIndex().catch(() => {
      // The error is rendered the next time the visitor types.
    });
  });
}

/* -------------------------------------------------------------------------- */
/* Homepage hero combobox                                                     */
/* -------------------------------------------------------------------------- */

function initHeroSearch(): void {
  const form = document.querySelector<HTMLFormElement>("[data-hero-search]");
  const input = form?.querySelector<HTMLInputElement>("[data-hero-input]");
  const panel = form?.querySelector<HTMLElement>("[data-hero-panel]");
  const listbox = form?.querySelector<HTMLElement>("[data-hero-listbox]");
  const label = form?.querySelector<HTMLElement>("[data-hero-label]");
  const emptyEl = form?.querySelector<HTMLElement>("[data-hero-empty]");
  const allLink = form?.querySelector<HTMLAnchorElement>("[data-hero-all]");
  if (!form || !input || !panel || !listbox || !label || !emptyEl || !allLink) return;

  let options: HTMLAnchorElement[] = [];
  let activeIndex = -1;
  let requestId = 0;
  let debounce = 0 as number;
  let indexFailed = false;

  const setAllLink = (query: string): void => {
    allLink.href = query ? `/search/?q=${encodeURIComponent(query)}` : "/search/";
  };

  const closePanel = (): void => {
    panel.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    activeIndex = -1;
  };

  const showMessage = (labelText: string, message: string): void => {
    label.textContent = labelText;
    options = [];
    activeIndex = -1;
    listbox.replaceChildren();
    listbox.hidden = true;
    emptyEl.textContent = message;
    emptyEl.hidden = false;
    panel.hidden = false;
    input.setAttribute("aria-expanded", "true");
    input.removeAttribute("aria-activedescendant");
  };

  const keepOptionVisible = (option: HTMLElement): void => {
    const listRect = listbox.getBoundingClientRect();
    const optionRect = option.getBoundingClientRect();
    if (optionRect.top < listRect.top) {
      listbox.scrollTop -= listRect.top - optionRect.top + 4;
    } else if (optionRect.bottom > listRect.bottom) {
      listbox.scrollTop += optionRect.bottom - listRect.bottom + 4;
    }
  };

  const syncActive = (): void => {
    options.forEach((option, index) => {
      const active = index === activeIndex;
      option.classList.toggle("is-active", active);
      option.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (activeIndex >= 0 && options[activeIndex]) {
      input.setAttribute("aria-activedescendant", options[activeIndex].id);
      keepOptionVisible(options[activeIndex]);
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  };

  const renderSuggestions = (query: string, entries: SearchEntry[]): void => {
    const matches = searchEntries(entries, query, 6);
    options = [];
    activeIndex = -1;
    listbox.replaceChildren();
    input.removeAttribute("aria-activedescendant");
    input.setAttribute("aria-expanded", "true");
    panel.hidden = false;

    if (!matches.length) {
      showMessage("No quick matches", `No quick matches for “${query}”. Press Enter to search all events.`);
      return;
    }

    label.textContent = matches.length === 1 ? "Quick result" : "Quick results";
    emptyEl.hidden = true;
    emptyEl.textContent = "";
    listbox.hidden = false;

    const fragment = document.createDocumentFragment();
    matches.forEach((entry, index) => {
      const option = document.createElement("a");
      option.className = "hero-suggestion";
      option.href = entry.url;
      option.id = `hero-suggestion-${index}`;
      option.tabIndex = -1;
      option.title = entry.title;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");

      const logo = document.createElement("span");
      logo.className = "hero-suggestion__logo";
      const img = document.createElement("img");
      img.src = entry.logo;
      img.alt = "";
      img.width = 38;
      img.height = 38;
      img.loading = "lazy";
      img.decoding = "async";
      logo.append(img);

      const copy = document.createElement("span");
      copy.className = "hero-suggestion__copy";
      const kind = document.createElement("span");
      kind.className = `hero-suggestion__kind hero-suggestion__kind--${entry.type}`;
      kind.textContent = entry.type === "league" ? "League" : "Match";
      const title = document.createElement("span");
      title.className = "hero-suggestion__title";
      title.textContent = entry.title;
      const sub = document.createElement("span");
      sub.className = "hero-suggestion__sub";
      sub.textContent = entry.subtitle;
      copy.append(kind, title, sub);

      const arrow = document.createElement("span");
      arrow.className = "hero-suggestion__arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "→";

      option.append(logo, copy, arrow);
      option.addEventListener("pointerenter", () => {
        activeIndex = index;
        syncActive();
      });
      fragment.append(option);
    });
    listbox.append(fragment);
    options = Array.from(listbox.querySelectorAll<HTMLAnchorElement>(".hero-suggestion"));
  };

  const update = (rawQuery: string): void => {
    window.clearTimeout(debounce);
    const query = rawQuery.trim();
    const id = ++requestId;
    setAllLink(rawQuery.trim());
    if (!query) {
      closePanel();
      return;
    }
    if (cachedEntries && !indexFailed) {
      renderSuggestions(query, cachedEntries);
      return;
    }
    showMessage("Searching…", "Loading suggestions…");
    loadIndex()
      .then((entries) => {
        if (id !== requestId || input.value.trim() !== query) return;
        indexFailed = false;
        renderSuggestions(query, entries);
      })
      .catch(() => {
        if (id !== requestId || input.value.trim() !== query) return;
        indexFailed = true;
        showMessage("Suggestions unavailable", "Press Enter to search, or try again in a moment.");
      });
  };

  input.addEventListener("input", () => {
    const value = input.value;
    window.clearTimeout(debounce);
    if (!value.trim()) {
      requestId += 1;
      setAllLink("");
      closePanel();
      return;
    }
    debounce = window.setTimeout(() => update(value), 70);
  });

  input.addEventListener("focus", () => {
    if (input.value.trim()) {
      update(input.value);
    } else {
      void loadIndex().catch(() => {
        // Handled by the next input or keyboard interaction.
      });
    }
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (panel.hidden) {
        if (input.value.trim()) update(input.value);
        return;
      }
      if (!options.length) return;
      event.preventDefault();
      if (event.key === "ArrowDown") {
        activeIndex = activeIndex < 0 ? 0 : (activeIndex + 1) % options.length;
      } else {
        activeIndex = activeIndex <= 0 ? options.length - 1 : activeIndex - 1;
      }
      syncActive();
      return;
    }
    if (event.key === "Enter") {
      if (!panel.hidden && activeIndex >= 0 && options[activeIndex]) {
        event.preventDefault();
        window.location.assign(options[activeIndex].href);
      }
      return;
    }
    if (event.key === "Escape") {
      if (!panel.hidden) {
        event.preventDefault();
        closePanel();
      }
      return;
    }
    if (event.key === "Tab") closePanel();
  });

  form.addEventListener("submit", () => {
    closePanel();
  });

  document.addEventListener("pointerdown", (event) => {
    if (!form.contains(event.target as Node)) closePanel();
  });
}

function initSearch(): void {
  initSearchPage();
  initHeroSearch();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initSearch, { once: true });
} else {
  initSearch();
}
