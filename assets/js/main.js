/* Pet Accessories – site scripts (small, dependency-free, deferred). */
(function () {
  "use strict";

  var doc = document;
  var root = doc.documentElement;
  var $ = function (sel, ctx) { return (ctx || doc).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); };

  /* ---------- Mobile navigation ---------- */
  // Keep this width in sync with the nav breakpoint in style.css
  var desktopNav = window.matchMedia("(min-width: 961px)");
  var toggle = $(".nav-toggle");
  var nav = $("#primary-nav");

  function setNav(open) {
    nav.classList.toggle("is-open", open);
    root.classList.toggle("nav-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  if (toggle && nav) {
    toggle.addEventListener("click", function () { setNav(!nav.classList.contains("is-open")); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setNav(false); });
    doc.addEventListener("click", function (e) {
      if (nav.classList.contains("is-open") && !nav.contains(e.target) && !toggle.contains(e.target)) setNav(false);
    });
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape") setNav(false); });
    desktopNav.addEventListener("change", function (e) { if (e.matches) setNav(false); });
  }

  /* ---------- Copy link button ---------- */
  var copyBtn = $("[data-copy-link]");
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var url = location.href.split("#")[0];
      var done = function () {
        copyBtn.classList.add("copied");
        copyBtn.setAttribute("aria-label", "Link copied");
        setTimeout(function () {
          copyBtn.classList.remove("copied");
          copyBtn.setAttribute("aria-label", "Copy link");
        }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () {});
      } else {
        var t = doc.createElement("textarea");
        t.value = url; t.style.position = "fixed"; t.style.opacity = "0";
        doc.body.appendChild(t); t.select();
        try { doc.execCommand("copy"); done(); } catch (err) {}
        doc.body.removeChild(t);
      }
    });
  }

  /* ---------- Search ---------- */
  var overlay = $("#search-overlay");
  var input = $("#search-input");
  var results = $("#search-results");
  var index = null;
  var lastFocus = null;

  function loadIndex() {
    if (index) return Promise.resolve(index);
    return fetch("/search-index.json", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) { index = d; return d; })
      .catch(function () { index = []; return index; });
  }
  function message(text) {
    results.textContent = "";
    var d = doc.createElement("div");
    d.className = "search-empty";
    d.textContent = text;
    results.appendChild(d);
  }
  function render(q) {
    q = q.trim().toLowerCase();
    if (q.length < 2) { message("Type at least two letters to search."); return; }
    var words = q.split(/\s+/);
    var hits = [];
    (index || []).forEach(function (p) {
      var title = p.t.toLowerCase(), rest = (p.e + " " + p.c).toLowerCase(), score = 0;
      for (var i = 0; i < words.length; i++) {
        var inTitle = title.indexOf(words[i]) > -1, inRest = rest.indexOf(words[i]) > -1;
        if (!inTitle && !inRest) return;
        score += inTitle ? 3 : 1;
      }
      hits.push({ p: p, s: score });
    });
    hits.sort(function (a, b) { return b.s - a.s; });
    if (!hits.length) { message("No articles found for “" + q + "”."); return; }
    results.textContent = "";
    hits.slice(0, 8).forEach(function (h) {
      var a = doc.createElement("a");
      a.href = h.p.u;
      var s = doc.createElement("strong"); s.textContent = h.p.t;
      var m = doc.createElement("small"); m.textContent = h.p.c;
      a.appendChild(s); a.appendChild(m);
      results.appendChild(a);
    });
  }
  function openSearch() {
    lastFocus = doc.activeElement;
    overlay.hidden = false;
    root.style.overflow = "hidden";
    message("Start typing to search our guides.");
    loadIndex().then(function () { if (input.value) render(input.value); });
    input.focus();
  }
  function closeSearch() {
    overlay.hidden = true;
    root.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  if (overlay && input && results) {
    $$("[data-search-open]").forEach(function (b) { b.addEventListener("click", openSearch); });
    $$("[data-search-close]").forEach(function (b) { b.addEventListener("click", closeSearch); });
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeSearch(); });
    input.addEventListener("input", function () { loadIndex().then(function () { render(input.value); }); });
    doc.addEventListener("keydown", function (e) {
      var open = !overlay.hidden;
      if (e.key === "Escape" && open) { closeSearch(); return; }
      if (e.key === "Tab" && open) {
        // Keep keyboard focus inside the dialog
        var items = $$("input, button, a[href]", overlay);
        var first = items[0], last = items[items.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
        return;
      }
      var tag = (doc.activeElement && doc.activeElement.tagName) || "";
      if (e.key === "/" && !open && !/INPUT|TEXTAREA|SELECT/.test(tag) && !doc.activeElement.isContentEditable) {
        e.preventDefault(); openSearch();
      }
    });
  }

  /* ---------- Contact form ---------- */
  var form = $("#contact-form");
  if (form) {
    var status = $("#form-status");
    var btn = $("button[type=submit]", form);
    var showStatus = function (type, text) {
      status.className = "form-status show " + type;
      status.textContent = text;
    };
    var setError = function (name, text) {
      var field = form.elements[name];
      var out = $('[data-error-for="' + name + '"]', form);
      if (out) out.textContent = text || "";
      if (text) field.setAttribute("aria-invalid", "true"); else field.removeAttribute("aria-invalid");
    };
    var validate = function () {
      var ok = true, first = null;
      var checks = [
        ["name", form.elements.name.value.trim().length >= 2, "Please enter your name."],
        ["email", /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.elements.email.value.trim()), "Please enter a valid email address."],
        ["message", form.elements.message.value.trim().length >= 10, "Please write at least a short sentence (10 characters)."]
      ];
      checks.forEach(function (c) {
        setError(c[0], c[1] ? "" : c[2]);
        if (!c[1]) { ok = false; first = first || form.elements[c[0]]; }
      });
      if (first) first.focus();
      return ok;
    };
    ["name", "email", "message"].forEach(function (n) {
      form.elements[n].addEventListener("input", function () { setError(n, ""); });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      status.className = "form-status";
      if (!validate()) return;
      // Honeypot: bots fill this in. Pretend it worked and send nothing.
      if (form.elements._gotcha.value) { showStatus("ok", "Thank you! Your message has been sent."); form.reset(); return; }

      var endpoint = (form.getAttribute("data-endpoint") || "").trim();
      if (!endpoint) {
        // No form service connected yet: set the data-endpoint attribute on the form.
        showStatus("ok", "Preview mode: the form works, but no form endpoint is connected yet, so nothing was sent.");
        form.reset();
        return;
      }
      btn.disabled = true;
      var original = btn.textContent;
      btn.textContent = "Sending…";
      fetch(endpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
        .then(function (r) {
          if (!r.ok) throw new Error("bad status");
          showStatus("ok", "Thank you! Your message has been sent.");
          form.reset();
        })
        .catch(function () {
          showStatus("err", "Sorry, something went wrong and your message was not sent. Please try again in a moment.");
        })
        .then(function () { btn.disabled = false; btn.textContent = original; });
    });
  }
})();
