/**
 * MIT License
 *
 * Copyright (c) 2019-2024 WenyanLiu (https://github.com/WenyanLiu/CCFrank4dblp)
 */

const filter = {
  currentFilter: "ALL",
  processedEntries: new Set(),
  MAX_PROCESSED_ENTRIES: 1000,
  _idCounter: 0,

  init() {
    if (!window.location.hostname.startsWith("dblp")) {
      return;
    }

    this.createFilterButtons();
    this.bindEvents();
    this.setupInfiniteScrollHandler();
    this.setupBadgeObserver();
  },

  createFilterButtons() {
    const filterDiv = document.createElement("div");
    filterDiv.className = "ccf-filter";
    filterDiv.innerHTML = `
      <button data-rank="ALL" class="active">ALL</button>
      <button data-rank="A">CCF A</button>
      <button data-rank="B">CCF B</button>
      <button data-rank="C">CCF C</button>
    `;
    document.body.appendChild(filterDiv);
  },

  setupInfiniteScrollHandler() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          this.applyFilter(true);
        }
      });
    });

    const trigger = document.querySelector("#completesearch-publs");
    if (trigger) {
      observer.observe(trigger);
    }

    window.addEventListener(
      "scroll",
      this.debounce(() => {
        this.applyFilter(true);
      }, 200),
    );
  },

  /**
   * Badges arrive asynchronously (dblp API lookups). Re-evaluate affected
   * entries as soon as a badge is inserted, instead of waiting for the user
   * to toggle the filter once.
   */
  setupBadgeObserver() {
    const container = document.querySelector("#completesearch-publs");
    if (!container) return;
    const observer = new MutationObserver((mutations) => {
      let badgeAdded = false;
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (
            node.classList.contains("ccf-rank") ||
            node.querySelector(".ccf-rank")
          ) {
            badgeAdded = true;
            break;
          }
        }
        if (badgeAdded) break;
      }
      if (badgeAdded) this.applyFilter(true);
    });
    observer.observe(container, { childList: true, subtree: true });
  },

  /** Stable id: the publication link, never innerHTML (which contains badges). */
  entryId(entry) {
    const link = entry.querySelector("a[href]");
    if (link) return link.href;
    if (!entry.dataset.ccfId) {
      entry.dataset.ccfId = "ccf-" + ++this._idCounter;
    }
    return entry.dataset.ccfId;
  },

  applyFilter(preserveExisting = false) {
    const entries = document.querySelectorAll(
      "#completesearch-publs > div > ul > li",
    );
    entries.forEach((entry) => {
      const badge = entry.querySelector(".ccf-rank");
      const entryId = this.entryId(entry);
      // Only entries that already have a badge count as "processed"; an
      // entry still waiting for its async badge is re-evaluated every pass.
      if (preserveExisting && badge && this.processedEntries.has(entryId)) {
        return;
      }
      if (badge) {
        this.processedEntries.add(entryId);
        if (this.processedEntries.size > this.MAX_PROCESSED_ENTRIES) {
          const firstKey = this.processedEntries.values().next().value;
          this.processedEntries.delete(firstKey);
        }
      }

      const match = badge ? badge.className.match(/\bccf-([abcp])\b/) : null;
      const rank = match ? match[1].toUpperCase() : "";

      let shouldShow = false;
      if (this.currentFilter === "ALL") {
        shouldShow = true;
      } else if (this.currentFilter === rank) {
        shouldShow = true;
      }

      const currentlyVisible = entry.style.display !== "none";
      if (currentlyVisible !== shouldShow || !preserveExisting) {
        entry.style.display = shouldShow ? "" : "none";
      }
    });
  },

  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  },

  bindEvents() {
    document.querySelector(".ccf-filter").addEventListener("click", (e) => {
      if (e.target.tagName === "BUTTON") {
        document.querySelectorAll(".ccf-filter button").forEach((btn) => {
          btn.classList.remove("active");
        });
        e.target.classList.add("active");

        this.currentFilter = e.target.dataset.rank;
        this.applyFilter(false);
      }
    });
  },
};
