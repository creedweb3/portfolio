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

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EMAIL = "dkpatel24@proton.me";
  const toast = (text) => {
    let t = document.querySelector(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
    t.textContent = text; t.classList.add("on");
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on"), 1800);
  };
  const copyEmail = async () => {
    try { await navigator.clipboard.writeText(EMAIL); toast("Email copied"); } catch { toast(EMAIL); }
  };

  // 1. Upscale: draw the picture blocky and red, then step up to sharp, like Anime4Nerd does to video.
  const ups = document.querySelectorAll("[data-upscale]");
  if (ups.length && !calm && "IntersectionObserver" in window) {
    const SIZES = [36, 18, 9, 5, 2];
    const pick = (el) => el.querySelector("img.compare-after") || el.querySelector("img");
    const draw = (el, b, tint) => {
      const img = pick(el);
      if (!img.complete || !img.naturalWidth) return false;
      let cv = el.querySelector("canvas.up");
      if (!cv) { cv = document.createElement("canvas"); cv.className = "up"; cv.setAttribute("aria-hidden", "true"); el.append(cv); }
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return false;
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / s, sh = h / s;
      const tw = Math.max(1, Math.round(w / b)), th = Math.max(1, Math.round(h / b));
      const tiny = el._tiny || (el._tiny = document.createElement("canvas"));
      tiny.width = tw; tiny.height = th;
      tiny.getContext("2d").drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, tw, th);
      const ctx = cv.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tiny, 0, 0, tw, th, 0, 0, cv.width, cv.height);
      ctx.fillStyle = `rgba(255, 59, 78, ${tint})`;
      ctx.fillRect(0, 0, cv.width, cv.height);
      return true;
    };
    const prep = (el) => {
      if (!draw(el, SIZES[0], .35)) { pick(el).addEventListener("load", () => prep(el), { once: true }); return; }
      el.querySelector("canvas.up").classList.remove("done");
    };
    const play = (el) => {
      if (el._playing) return;
      el._playing = true;
      prep(el);
      let i = 0;
      const step = () => {
        if (++i >= SIZES.length) { el.querySelector("canvas.up")?.classList.add("done"); el._playing = false; return; }
        draw(el, SIZES[i], .35 * (1 - i / (SIZES.length - 1)));
        setTimeout(step, 120);
      };
      setTimeout(step, 160);
    };
    const near = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { prep(e.target); near.unobserve(e.target); } }), { rootMargin: "300px 0px" });
    const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { play(e.target); seen.unobserve(e.target); } }), { threshold: .4 });
    ups.forEach((el) => {
      near.observe(el); seen.observe(el);
      el.addEventListener("mouseenter", () => { if (el.querySelector("canvas.up.done")) play(el); });
    });
  }

  // 2. Shell: a tiny terminal in the Proof window.
  const shell = document.querySelector(".shell");
  if (shell) {
    const out = shell.querySelector(".shell-out"), form = shell.querySelector("form"), input = form.querySelector("input");
    const line = (parts, cls) => {
      const p = document.createElement("p");
      if (cls) p.className = cls;
      [].concat(parts).forEach((part) => {
        if (typeof part === "string") p.append(part);
        else { const a = document.createElement("a"); a.href = part.href; a.textContent = part.text; if (/^https?:/.test(part.href)) a.rel = "noopener"; p.append(a); }
      });
      out.append(p);
    };
    const SECTIONS = ["about", "work", "proof", "stack", "experience", "contact"];
    const CMDS = {
      help: () => line("commands: whoami, projects, stack, ls, cd <section>, cv, contact, github, linkedin, copy, clear"),
      whoami: () => line("Deep Patel. Junior web developer in London. BSc Computer Science (2024), full right to work in the UK."),
      projects: () => {
        line(["Anime4Nerd   GPU video upscaling extension, 1,000+ users  ", { href: "https://anime4nerd.com", text: "anime4nerd.com" }]);
        line(["The Cart Room  Shopify theme, 667 automated checks  ", { href: "https://thecartroom.com", text: "thecartroom.com" }]);
        line("Minimalist Finance  iOS and Android expense and debt tracker");
        line("Cat Chaos   match-3 browser puzzle game, no framework");
      },
      stack: () => line("TypeScript, JavaScript, WebGL2 + GLSL, HTML5, CSS3, React, Node.js, Shopify Liquid, Playwright, Supabase"),
      ls: () => line(SECTIONS.join("   ")),
      cd: (arg) => {
        const id = SECTIONS.find((s) => s === (arg || "").replace(/^[~/.]+/, ""));
        if (!id) return line(`cd: no such section: ${arg || ""}. Try ls`, "err");
        document.getElementById(id).scrollIntoView({ behavior: calm ? "auto" : "smooth" });
        line(`moving to ${id}…`);
      },
      cv: () => line(["my CV: ", { href: "/cv/", text: "heydeep.dev/cv" }]),
      contact: () => line(["email: ", { href: `mailto:${EMAIL}`, text: EMAIL }, "  (type copy to copy it)"]),
      email: () => CMDS.contact(),
      copy: () => { copyEmail(); line("email copied to your clipboard"); },
      github: () => line([{ href: "https://github.com/creedweb3", text: "github.com/creedweb3" }]),
      linkedin: () => line([{ href: "https://www.linkedin.com/in/deep2412", text: "linkedin.com/in/deep2412" }]),
      sudo: () => line(["nice try. but you can hire me without sudo: ", { href: `mailto:${EMAIL}`, text: EMAIL }]),
      clear: () => out.replaceChildren(),
    };
    const history = []; let back = 0;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const raw = input.value.trim().slice(0, 60);
      input.value = "";
      if (!raw) return;
      history.push(raw); back = history.length;
      const [cmd, ...rest] = raw.split(/\s+/);
      const run = CMDS[cmd.toLowerCase()];
      if (cmd.toLowerCase() !== "clear") line(raw, "echo");
      if (run) run(rest.join(" ")); else line(`command not found: ${cmd}. Type help`, "err");
      out.scrollTop = out.scrollHeight;
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" && back > 0) { input.value = history[--back]; e.preventDefault(); }
      if (e.key === "ArrowDown") { back = Math.min(history.length, back + 1); input.value = history[back] || ""; e.preventDefault(); }
    });
  }

  // 4. Scatter the stack: click a card (or the button) and its items fly apart, then spring back.
  const rnd = (a, b) => a + Math.random() * (b - a);
  const scatter = (g) => {
    if (calm) return;
    g.querySelectorAll("li").forEach((li) => {
      li.style.setProperty("--sx", `${rnd(-140, 140).toFixed(0)}px`);
      li.style.setProperty("--sy", `${rnd(-90, 90).toFixed(0)}px`);
      li.style.setProperty("--sr", `${rnd(-45, 45).toFixed(0)}deg`);
    });
    g.classList.add("scatter");
    clearTimeout(g._s); g._s = setTimeout(() => g.classList.remove("scatter"), 420);
  };
  document.querySelectorAll(".stack .group").forEach((g) => g.addEventListener("click", () => scatter(g)));
  document.querySelector("[data-scatter]")?.addEventListener("click", () => document.querySelectorAll(".stack .group").forEach(scatter));

  // 5. Timeline marker hops to the entry nearest the middle of the screen.
  const tl = document.querySelector(".tl"), mark = tl?.querySelector(".tl-mark");
  if (tl && mark) {
    const items = [...tl.querySelectorAll(".timeline > li")];
    let cur = -1, queued = false;
    const place = () => {
      queued = false;
      const mid = innerHeight * .45;
      let best = 0, dist = Infinity;
      items.forEach((li, i) => { const r = li.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - mid); if (d < dist) { dist = d; best = i; } });
      if (best === cur) return;
      cur = best;
      const li = items[best];
      mark.style.setProperty("--y", `${(li.offsetTop + Math.min(30, li.offsetHeight / 2) - 6).toFixed(0)}px`);
      mark.classList.remove("hop"); void mark.offsetWidth; mark.classList.add("hop");
    };
    addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(place); } }, { passive: true });
    addEventListener("resize", () => { cur = -1; place(); });
    place();
  }

  // 6. Keyboard shortcuts: J / K jump between sections, C copies the email.
  const keys = document.createElement("div");
  keys.className = "keys"; keys.setAttribute("aria-hidden", "true");
  keys.innerHTML = "<kbd>J</kbd><kbd>K</kbd> sections · <kbd>C</kbd> copy email";
  document.body.append(keys);
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    if (e.target.closest && e.target.closest("input, textarea, select, [contenteditable]")) return;
    const k = e.key.toLowerCase();
    if (k === "c") { copyEmail(); return; }
    if (k !== "j" && k !== "k") return;
    const secs = [...document.querySelectorAll("main > section")];
    const now = secs.reduce((n, s, i) => (s.getBoundingClientRect().top <= 90 ? i : n), 0);
    const to = secs[Math.max(0, Math.min(secs.length - 1, now + (k === "j" ? 1 : -1)))];
    to.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
    e.preventDefault();
  });

  doc.classList.add("ready");
})();
