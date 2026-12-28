// Page behaviour: menu, section label, scroll reveals, word highlight, compare slider, copy email.
(() => {
  const doc = document.documentElement;
  doc.classList.add("settling");
  addEventListener("load", () => {
    setTimeout(() => { doc.classList.remove("settling"); doc.classList.add("loaded"); }, 150);
  });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  // Hero name: split into letters for the rise-in animation.
  const name = document.querySelector(".hero-name > span");
  if (name) {
    const text = name.textContent;
    name.textContent = "";
    [...text].forEach((c, i) => {
      const s = document.createElement("span");
      s.className = "ch";
      s.style.setProperty("--i", i);
      s.textContent = c;
      name.append(s);
    });
    name.parentElement.classList.add("split");
  }

  // Mobile menu.
  const nav = document.querySelector(".nav");
  const toggle = nav?.querySelector(".nav-toggle");
  const setMenu = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Close" : "Menu";
    document.body.style.overflow = open ? "hidden" : "";
  };
  toggle?.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
  nav?.addEventListener("click", (e) => { if (e.target.closest("a") && nav.classList.contains("is-open")) setMenu(false); });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav?.classList.contains("is-open")) { setMenu(false); toggle.focus(); }
  });
  matchMedia("(min-width: 861px)").addEventListener("change", (e) => { if (e.matches) setMenu(false); });

  // Current section: bottom-left label and nav highlight.
  const whereN = document.querySelector(".where-n");
  const whereT = document.querySelector(".where-t");
  const links = new Map([...document.querySelectorAll(".nav a[href^='#']")].map((a) => [a.getAttribute("href").slice(1), a]));
  const sections = [...document.querySelectorAll("[data-where]")];
  const pick = () => {
    if (!sections.length || !whereN) return;
    const line = innerHeight * 0.4;
    let cur = sections[0];
    for (const s of sections) if (s.getBoundingClientRect().top <= line) cur = s;
    const [n, t] = cur.dataset.where.split("|");
    if (whereN.textContent !== n) { whereN.textContent = n; whereT.textContent = t; }
    whereN.parentElement.classList.toggle("is-hidden", n === "00");
    links.forEach((a, id) => a.classList.toggle("is-on", id === cur.id));
  };

  // Statement: light words up as it scrolls through the viewport.
  const statement = document.querySelector(".statement[data-words]");
  let words = [];
  if (statement) {
    const wrap = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(part); return; }
            const s = document.createElement("span");
            s.className = "w";
            s.textContent = part;
            frag.append(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) wrap(n);
      });
    };
    wrap(statement);
    words = [...statement.querySelectorAll(".w")];
  }
  const marks = statement ? [...statement.querySelectorAll("mark")] : [];
  const light = () => {
    if (!words.length) return;
    if (reduce.matches) {
      words.forEach((w) => { w.style.setProperty("--a", 1); w.classList.add("on"); });
      marks.forEach((m) => m.classList.add("on"));
      return;
    }
    const r = statement.getBoundingClientRect();
    const start = innerHeight * 0.9;
    const span = r.height + innerHeight * 0.3;
    const p = Math.min(1, Math.max(0, (start - r.top) / span));
    // Continuous: each word fades in over a short window, so the sweep is smooth, not a step per word.
    const head = p * (words.length + 3);
    words.forEach((w, i) => {
      const a = Math.min(1, Math.max(0, (head - i) / 3));
      w.style.setProperty("--a", a.toFixed(3));
      w.classList.toggle("on", a > 0.6);
    });
    marks.forEach((m) => m.classList.toggle("on", [...m.querySelectorAll(".w")].every((w) => w.classList.contains("on"))));
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { pick(); light(); ticking = false; });
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  // Reveal blocks once as they enter.
  const reveals = document.querySelectorAll(".reveal");
  // Stagger siblings that enter together.
  reveals.forEach((el) => {
    const sibs = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
    const i = sibs.indexOf(el);
    if (i > 0) el.style.setProperty("--d", Math.min(i, 6) * 0.07 + "s");
  });
  if ("IntersectionObserver" in window && !reduce.matches) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  } else reveals.forEach((el) => el.classList.add("is-in"));

  // Before / after slider.
  document.querySelectorAll(".compare").forEach((fig) => {
    const range = fig.querySelector(".compare-range");
    const set = () => fig.style.setProperty("--pos", range.value + "%");
    range.addEventListener("input", set);
    set();
  });

  // Copy email.
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    const msg = btn.parentElement.querySelector(".copy-msg");
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        msg.textContent = "Copied";
      } catch {
        msg.textContent = "Copy failed: select the address instead";
      }
      clearTimeout(btn._t);
      btn._t = setTimeout(() => (msg.textContent = ""), 2400);
    });
  });

  const year = document.querySelector("[data-year]");
  if (year) year.textContent = new Date().getFullYear();

  // On narrow screens the heatmap scrolls sideways: start at the most recent weeks.
  const heat = document.querySelector(".heat-wrap");
  if (heat) heat.scrollLeft = heat.scrollWidth;

  // Scroll progress line along the top.
  const bar = document.createElement("div");
  bar.className = "progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.append(bar);
  let progQueued = false;
  const progress = () => {
    progQueued = false;
    const max = doc.scrollHeight - innerHeight;
    bar.style.setProperty("--p", max > 0 ? Math.min(1, scrollY / max).toFixed(4) : 0);
  };
  addEventListener("scroll", () => { if (!progQueued) { progQueued = true; requestAnimationFrame(progress); } }, { passive: true });
  addEventListener("resize", progress);
  progress();

  // Red ring cursor that trails the mouse (mouse and pen only; CSS hides it on touch and reduced motion).
  if (matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) {
    const ring = document.createElement("div");
    ring.className = "cursor";
    ring.setAttribute("aria-hidden", "true");
    document.body.append(ring);
    let x = -100, y = -100, cx = x, cy = y, running = false;
    const step = () => {
      cx += (x - cx) * 0.22; cy += (y - cy) * 0.22;
      ring.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      if (Math.abs(x - cx) + Math.abs(y - cy) > 0.3) requestAnimationFrame(step); else running = false;
    };
    addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      x = e.clientX; y = e.clientY;
      if (!ring.classList.contains("on")) { cx = x; cy = y; ring.classList.add("on"); }
      ring.classList.toggle("big", !!e.target.closest("a, button, input, label, .compare"));
      if (!running) { running = true; requestAnimationFrame(step); }
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => ring.classList.remove("on"));
  }

  doc.classList.add("ready");
})();
