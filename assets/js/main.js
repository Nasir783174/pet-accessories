/* ==========================================================================
   Pet Accessories – site script (no libraries, loaded with "defer")

   Everything here is optional behaviour: the pages already work as plain
   HTML. Each block only runs if its elements exist on the page.
     1. Mobile menu            4. Article contents + reading progress
     2. Search popup           5. Contact form
     3. Copy-link button
   ========================================================================== */
(() => {
  "use strict";

  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const root = document.documentElement;
  const isDesktop = matchMedia("(min-width: 961px)");   // same breakpoint as the mobile menu in style.css


  /* ---------- 1. Mobile menu ---------- */
  const menuButton = $(".nav-toggle");
  const nav = $("#primary-nav");

  if (menuButton && nav) {
    const setMenu = (open) => {
      nav.classList.toggle("is-open", open);
      root.classList.toggle("nav-open", open);
      menuButton.setAttribute("aria-expanded", open);
      menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };
    menuButton.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("click", (e) => {
      if (!nav.contains(e.target) && !menuButton.contains(e.target)) setMenu(false);
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
    isDesktop.addEventListener("change", (e) => { if (e.matches) setMenu(false); });
  }


  /* ---------- 2. Search popup ----------
     The popup is built here on first use, so it is not repeated in every HTML page.
     Results come from /search-index.json: one entry per article
     (t = title, u = url, c = category, e = excerpt). */
  let searchBox = null;
  let searchIndex = null;
  let returnFocusTo = null;

  const loadSearchIndex = () => {
    if (searchIndex) return Promise.resolve(searchIndex);
    return fetch("/search-index.json")
      .then((r) => r.json())
      .catch(() => [])
      .then((data) => (searchIndex = data));
  };

  const showSearchMessage = (text) => {
    const results = $("#search-results");
    results.innerHTML = "";
    const div = document.createElement("div");
    div.className = "search-empty";
    div.textContent = text;
    results.append(div);
  };

  const runSearch = (query) => {
    query = query.trim().toLowerCase();
    if (query.length < 2) return showSearchMessage("Type at least two letters to search.");

    const words = query.split(/\s+/);
    const hits = [];
    for (const post of searchIndex) {
      const title = post.t.toLowerCase();
      const rest = `${post.e} ${post.c}`.toLowerCase();
      let score = 0;
      // Every word must appear somewhere; a match in the title counts more
      const matchesAll = words.every((word) => {
        const inTitle = title.includes(word);
        if (!inTitle && !rest.includes(word)) return false;
        score += inTitle ? 3 : 1;
        return true;
      });
      if (matchesAll) hits.push({ post, score });
    }
    if (!hits.length) return showSearchMessage(`No articles found for “${query}”.`);

    hits.sort((a, b) => b.score - a.score);
    const results = $("#search-results");
    results.innerHTML = "";
    for (const { post } of hits.slice(0, 8)) {
      const link = document.createElement("a");
      link.href = post.u;
      link.innerHTML = "<strong></strong><small></small>";
      link.firstChild.textContent = post.t;
      link.lastChild.textContent = post.c;
      results.append(link);
    }
  };

  const buildSearchBox = () => {
    searchBox = document.createElement("div");
    searchBox.className = "search-overlay";
    searchBox.hidden = true;
    searchBox.setAttribute("role", "dialog");
    searchBox.setAttribute("aria-modal", "true");
    searchBox.setAttribute("aria-label", "Search articles");
    searchBox.innerHTML = `
      <div class="search-box">
        <form role="search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>
          <input type="search" id="search-input" placeholder="Search guides and reviews…" autocomplete="off" aria-label="Search">
          <button type="button" class="search-close">ESC</button>
        </form>
        <div class="search-results" id="search-results" aria-live="polite"></div>
      </div>`;
    document.body.append(searchBox);

    const input = $("#search-input", searchBox);
    $("form", searchBox).addEventListener("submit", (e) => e.preventDefault());
    $(".search-close", searchBox).addEventListener("click", closeSearch);
    searchBox.addEventListener("click", (e) => { if (e.target === searchBox) closeSearch(); });
    input.addEventListener("input", () => loadSearchIndex().then(() => runSearch(input.value)));
  };

  const openSearch = () => {
    if (!searchBox) buildSearchBox();
    returnFocusTo = document.activeElement;
    searchBox.hidden = false;
    root.style.overflow = "hidden";
    showSearchMessage("Start typing to search our guides.");
    $("#search-input").focus();
    loadSearchIndex();
  };

  function closeSearch() {
    searchBox.hidden = true;
    root.style.overflow = "";
    if (returnFocusTo) returnFocusTo.focus();
  }

  $$("[data-search-open]").forEach((button) => button.addEventListener("click", openSearch));

  document.addEventListener("keydown", (e) => {
    const isOpen = searchBox && !searchBox.hidden;
    if (e.key === "Escape" && isOpen) return closeSearch();

    if (e.key === "Tab" && isOpen) {                       // keep keyboard focus inside the popup
      const items = $$("input, button, a[href]", searchBox);
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      return;
    }

    // "/" opens search, unless the visitor is typing in a field
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (e.key === "/" && !isOpen && !typing) { e.preventDefault(); openSearch(); }
  });


  /* ---------- 3. Copy-link button (share bar in articles) ---------- */
  const copyButton = $("[data-copy-link]");

  if (copyButton) {
    copyButton.addEventListener("click", () => {
      const url = location.href.split("#")[0];
      navigator.clipboard.writeText(url).then(() => {
        copyButton.classList.add("copied");
        copyButton.setAttribute("aria-label", "Link copied");
        setTimeout(() => {
          copyButton.classList.remove("copied");
          copyButton.setAttribute("aria-label", "Copy link");
        }, 1800);
      });
    });
  }


  /* ---------- 4. Article contents list + reading progress bar ----------
     The list is open on desktop (sticky sidebar) and closed on mobile.
     While scrolling, the heading being read is marked with aria-current. */
  const toc = $(".reading-side .toc");

  if (toc) {
    toc.open = isDesktop.matches;
    isDesktop.addEventListener("change", () => { toc.open = isDesktop.matches; });

    const tocLinks = $$('a[href^="#"]', toc);
    const headings = tocLinks.map((link) => document.getElementById(link.getAttribute("href").slice(1)));
    const progressBar = $(".reading-progress");
    const text = $(".reading-content");
    let waiting = false;

    const update = () => {
      waiting = false;
      const offset = isDesktop.matches ? 145 : 120;       // distance from top that counts as "reached"

      let active = -1;
      headings.forEach((heading, i) => {
        if (heading && heading.getBoundingClientRect().top <= offset) active = i;
      });
      tocLinks.forEach((link, i) => {
        if (i === active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });

      if (progressBar && text) {
        const box = text.getBoundingClientRect();
        const done = (offset - box.top) / Math.max(1, box.height - innerHeight + offset);
        progressBar.style.setProperty("--reading-progress", `${Math.min(1, Math.max(0, done)) * 100}%`);
      }
    };
    const scheduleUpdate = () => {
      if (!waiting) { waiting = true; requestAnimationFrame(update); }
    };

    addEventListener("scroll", scheduleUpdate, { passive: true });
    addEventListener("resize", scheduleUpdate, { passive: true });
    update();
  }


  /* ---------- 5. Contact form ----------
     To receive messages, put a form-service URL (Formspree, Web3Forms, ...)
     in the form's data-endpoint attribute in contact-us.html. */
  const form = $("#contact-form");

  if (form) {
    const status = $("#form-status");
    const submit = $("button[type=submit]", form);
    const fields = {
      name: { ok: (v) => v.length >= 2, error: "Please enter your name." },
      email: { ok: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), error: "Please enter a valid email address." },
      message: { ok: (v) => v.length >= 10, error: "Please write at least a short sentence (10 characters)." },
    };

    const showStatus = (type, text) => {
      status.className = `form-status show ${type}`;
      status.textContent = text;
    };
    const setError = (name, text) => {
      $(`[data-error-for="${name}"]`, form).textContent = text;
      if (text) form.elements[name].setAttribute("aria-invalid", "true");
      else form.elements[name].removeAttribute("aria-invalid");
    };
    const isValid = () => {
      let firstBad = null;
      for (const [name, rule] of Object.entries(fields)) {
        const good = rule.ok(form.elements[name].value.trim());
        setError(name, good ? "" : rule.error);
        if (!good && !firstBad) firstBad = form.elements[name];
      }
      if (firstBad) firstBad.focus();
      return !firstBad;
    };

    for (const name of Object.keys(fields)) {
      form.elements[name].addEventListener("input", () => setError(name, ""));
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      status.className = "form-status";
      if (!isValid()) return;

      // Spam trap: only bots fill the hidden field. Pretend it worked, send nothing.
      if (form.elements._gotcha.value) {
        showStatus("ok", "Thank you! Your message has been sent.");
        return form.reset();
      }

      const endpoint = form.dataset.endpoint.trim();
      if (!endpoint) {
        showStatus("ok", "Preview mode: the form works, but no form endpoint is connected yet, so nothing was sent.");
        return form.reset();
      }

      const label = submit.textContent;
      submit.disabled = true;
      submit.textContent = "Sending…";
      fetch(endpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
        .then((response) => {
          if (!response.ok) throw new Error("bad status");
          showStatus("ok", "Thank you! Your message has been sent.");
          form.reset();
        })
        .catch(() => showStatus("err", "Sorry, something went wrong and your message was not sent. Please try again in a moment."))
        .finally(() => { submit.disabled = false; submit.textContent = label; });
    });
  }
})();
