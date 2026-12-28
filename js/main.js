// Page behaviour: menu, section label, scroll reveals, word highlight, demo switch, copy email.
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

  // Anime4Nerd demo scene: scale the 380x240 drawing (its 14px margin cropped off) to its box, run the loop only on screen,
  // and hand over to the visitor once they click the switch.
  document.querySelectorAll(".scene").forEach((sc) => {
    const stage = sc.querySelector(".stage"), inner = sc.querySelector(".in"), sw = sc.querySelector(".sw3-hit");
    const fit = () => inner.style.setProperty("--s", String(stage.clientWidth / 352));
    addEventListener("resize", fit); fit();
    if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => sc.classList.toggle("run", e.isIntersecting)).observe(sc);
    else sc.classList.add("run");
    sw.addEventListener("click", () => {
      // Flip from what is showing: mid-loop, the knob's position says whether it looks on.
      const knob = sc.querySelector(".sw3 i");
      const showing = sc.classList.contains("manual") ? sw.getAttribute("aria-checked") === "true" : new DOMMatrix(getComputedStyle(knob).transform).m41 > 7;
      const on = !showing;
      sc.classList.add("manual");
      sc.classList.toggle("is-on", on);
      sw.setAttribute("aria-checked", String(on));
    });
  });

  // Copy email: the button itself says "Copied" for 2 seconds; a hidden live region tells screen readers.
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    const msg = btn.parentElement.querySelector(".copy-msg");
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        msg.textContent = "Email copied";
        btn.classList.add("done");
      } catch {
        msg.textContent = "Copy failed: select the address instead";
      }
      clearTimeout(btn._t);
      btn._t = setTimeout(() => { msg.textContent = ""; btn.classList.remove("done"); }, 2000);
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

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EMAIL = "hello@heydeep.dev";
  // The toast exists, empty, from the start, so screen readers already know the live region when it first speaks.
  const toastEl = document.createElement("div");
  toastEl.className = "toast"; toastEl.setAttribute("role", "status");
  document.body.append(toastEl);
  const toast = (text) => {
    const t = toastEl;
    t.textContent = text; t.classList.add("on");
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on"), 1800);
  };
  const copyEmail = async () => {
    try { await navigator.clipboard.writeText(EMAIL); toast("Email copied"); } catch { toast(EMAIL); }
  };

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
      linkedin: () => line([{ href: "https://www.linkedin.com/in/heydeep-dev/", text: "linkedin.com/in/heydeep-dev" }]),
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

  // 4. "Used in": pick a project to light up its tools, or hover / tap / focus a tool to see which projects use it.
  {
  const USED = {
    "Anime4Nerd": ["TypeScript", "WebGL2 & GLSL", "Responsive design", "Browser extensions", "esbuild", "Node.js test runner", "Serverless functions"],
    "The Cart Room": ["CSS3 & BEM", "JavaScript (ES6+)", "Responsive design", "Shopify Liquid", "Cloudflare Pages", "Playwright"],
    "Minimalist Finance": ["TypeScript", "React Native", "Supabase", "PostgreSQL"],
    "Cat Chaos": ["HTML5", "CSS3 & BEM", "JavaScript (ES6+)"],
  };
  // Tools not in a listed project get their own line.
  const NOTE = {
    "Arch Linux": "my daily OS, with Hyprland",
    "Git & GitHub": "every project's code and history",
    "Chrome DevTools": "debugging and performance on every project",
    "Claude Code": "AI-assisted coding",
  };
  ["Node.js", "Express", "Python", "Java", "MongoDB", "SQL", "REST & GraphQL APIs", "React"].forEach((t) => { NOTE[t] = "learned at uni, used in side projects"; });
  const tools = [...document.querySelectorAll(".stack li")], cap = document.querySelector(".used-cap"), projBtns = [...document.querySelectorAll("[data-proj]")];
  const name = (li) => li.textContent.trim();
  const where = (n) => Object.keys(USED).filter((p) => USED[p].includes(n));
  let current = "";
  const say = (t) => { if (cap && cap.textContent !== t) cap.textContent = t; };
  const choose = (p) => {
    current = p;
    projBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.proj === p)));
    tools.forEach((li) => { const on = !!p && USED[p].includes(name(li)); li.classList.toggle("hit", on); li.classList.toggle("dim", !!p && !on); });
    say(p ? `${p} uses ${USED[p].length} of these.` : "Pick a project, or hover a tool to see where it's used.");
  };
  const point = (li) => { const u = where(name(li)); say(`${name(li)}: ${u.length ? "used in " + u.join(", ") : NOTE[name(li)] || "part of my toolkit"}.`); };
  projBtns.forEach((b) => b.addEventListener("click", () => choose(b.dataset.proj)));
  tools.forEach((li) => {
    li.tabIndex = 0;
    ["mouseenter", "focus", "click"].forEach((ev) => li.addEventListener(ev, () => point(li)));
    li.addEventListener("mouseleave", () => choose(current));
  });
  }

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

  // 6. Keyboard shortcuts: J / K jump up / down a section, C copies the email.
  // While a smooth jump is still moving, the next press counts from where it is heading.
  // They can be switched off from the footer (WCAG 2.1.4); the choice is remembered.
  let aim = -1, aimTimer = 0;
  let keysOn = true;
  try { keysOn = localStorage.getItem("keys") !== "off"; } catch {}
  const keys = document.createElement("div");
  keys.className = "keys"; keys.setAttribute("aria-hidden", "true");
  keys.innerHTML = "<kbd>J</kbd> up <kbd>K</kbd> down · <kbd>C</kbd> copy email";
  document.body.append(keys);
  // The hint only shows on the home page's first screen (bottom right, level with the hero's last line),
  // so it never sits on top of content further down. The section label steps aside at the footer.
  const hero = document.querySelector(".hero");
  const foot = document.querySelector(".foot"), where = document.querySelector(".where");
  let atFoot = false;
  const placeKeys = () => {
    const top = !!hero && scrollY < 40 && hero.getBoundingClientRect().bottom >= innerHeight - 4;
    keys.classList.toggle("away", !keysOn || atFoot || !top);
  };
  if (foot && "IntersectionObserver" in window) new IntersectionObserver(([e]) => { atFoot = e.isIntersecting; placeKeys(); where?.classList.toggle("away", e.isIntersecting); }).observe(foot);
  let keysQueued = false;
  addEventListener("scroll", () => { if (!keysQueued) { keysQueued = true; requestAnimationFrame(() => { keysQueued = false; placeKeys(); }); } }, { passive: true });
  addEventListener("resize", placeKeys);
  placeKeys();
  const footEnd = document.querySelector(".foot-end");
  if (footEnd) {
    const sw = document.createElement("button");
    sw.type = "button"; sw.className = "keys-toggle";
    sw.innerHTML = 'Keyboard shortcuts <b></b><span class="sr"> (J up, K down, C copy email)</span>';
    const show = () => { sw.setAttribute("aria-pressed", String(keysOn)); sw.querySelector("b").textContent = keysOn ? "on" : "off"; placeKeys(); };
    sw.addEventListener("click", () => { keysOn = !keysOn; try { localStorage.setItem("keys", keysOn ? "on" : "off"); } catch {} show(); });
    show();
    footEnd.prepend(sw);
  }
  addEventListener("keydown", (e) => {
    if (!keysOn || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    if (e.target.closest && e.target.closest("input, textarea, select, [contenteditable], [role=textbox]")) return;
    const k = e.key.toLowerCase();
    if (k === "c") { copyEmail(); return; }
    if (k !== "j" && k !== "k") return;
    const secs = [...document.querySelectorAll("main > section")];
    if (!secs.length) return;
    const now = aim >= 0 ? aim : secs.reduce((n, s, i) => (s.getBoundingClientRect().top <= 90 ? i : n), 0);
    aim = Math.max(0, Math.min(secs.length - 1, now + (k === "k" ? 1 : -1)));
    clearTimeout(aimTimer); aimTimer = setTimeout(() => { aim = -1; }, 900);
    secs[aim].scrollIntoView({ behavior: calm ? "auto" : "smooth" });
    e.preventDefault();
  });

  doc.classList.add("ready");
})();
