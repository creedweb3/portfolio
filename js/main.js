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
      // The closing full stop becomes a red square (styled in CSS); the h1's aria-label keeps the text.
      if (c === "." && i === text.length - 1) s.classList.add("stop");
      else s.textContent = c;
      name.append(s);
    });
    name.parentElement.classList.add("split");
  }

  // Mobile menu. While it is open, everything outside the header is inert, so Tab and screen readers stay in the menu.
  const nav = document.querySelector(".nav");
  const toggle = nav?.querySelector(".nav-toggle");
  const header = nav?.closest(".bar, header");
  const setMenu = (open) => {
    if (!nav) return;
    const was = nav.classList.contains("is-open");
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Close" : "Menu";
    document.body.style.overflow = open ? "hidden" : "";
    for (const el of document.body.children) {
      if (el === header || el.contains(nav) || el.matches("script")) continue;
      el.inert = open;
    }
    if (open && !was) nav.querySelector("#nav-list a")?.focus({ preventScroll: true });
  };
  toggle?.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
  nav?.addEventListener("click", (e) => { if (e.target.closest("a") && nav.classList.contains("is-open")) setMenu(false); });
  addEventListener("keydown", (e) => {
    if (!nav?.classList.contains("is-open")) return;
    if (e.key === "Escape") { setMenu(false); toggle.focus(); }
    // Tab wraps around inside the header (brand, toggle, menu links), like a dialog.
    if (e.key === "Tab") {
      const f = [...header.querySelectorAll("a[href], button")].filter((el) => el.getClientRects().length);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  matchMedia("(min-width: 861px)").addEventListener("change", (e) => { if (e.matches) setMenu(false); });

  // Tools strip under the hero: a pause button for anyone who can't hover to stop it.
  const mq = document.querySelector(".marquee");
  const mqBtn = mq?.querySelector(".mq-pause");
  mqBtn?.addEventListener("click", () => {
    const on = mq.classList.toggle("paused");
    mqBtn.setAttribute("aria-pressed", String(on));
  });
  // A tap or click anywhere else on the strip does the same (on phones it can't be paused by hovering).
  mq?.addEventListener("click", (e) => { if (!e.target.closest("button, a, .keys")) mqBtn?.click(); });

  // Current section: bottom-left label and nav highlight.
  const whereN = document.querySelector(".where-n");
  const whereT = document.querySelector(".where-t");
  const links = new Map([...document.querySelectorAll(".nav a[href^='#']")].map((a) => [a.getAttribute("href").slice(1), a]));
  const sections = [...document.querySelectorAll("[data-where]")];
  const pick = () => {
    if (!sections.length || !whereN) return;
    // The section crossing the middle of the screen; at the very bottom, the last one.
    const line = innerHeight * 0.5;
    let cur = sections[0];
    for (const s of sections) if (s.getBoundingClientRect().top <= line) cur = s;
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) cur = sections[sections.length - 1];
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

  // Copy feedback, the same words everywhere (button, C key, shell): "Copied", or when the browser blocks
  // the clipboard, the way to copy by hand: "Press Ctrl+C" / "Press ⌘C" with a keyboard, "Hold to copy" on touch.
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const failLabel = () => (matchMedia("(hover: none)").matches ? "Hold to copy" : MAC ? "Press ⌘C" : "Press Ctrl+C");
  const failSay = () => (matchMedia("(hover: none)").matches ? "Copy blocked: press and hold the address to copy it" : `Copy blocked: the address is selected, press ${MAC ? "Command" : "Control"}+C`);
  const writeClip = async (text) => { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } };

  // Copy button: it says "Copied" for 2 seconds. If copying is blocked, the address is selected and a line
  // under it says how to copy by hand. A hidden live region tells screen readers either way.
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    const box = btn.parentElement, msg = box.querySelector(".copy-msg"), hint = box.querySelector(".copy-hint");
    btn.addEventListener("click", async () => {
      clearTimeout(btn._t);
      if (await writeClip(btn.dataset.copy)) {
        msg.textContent = "Copied"; btn.classList.add("done"); if (hint) hint.textContent = "";
      } else {
        const link = box.querySelector(".mail-link");
        if (link) getSelection().selectAllChildren(link);
        msg.textContent = failSay(); if (hint) hint.textContent = failLabel();
      }
      btn._t = setTimeout(() => { msg.textContent = ""; if (hint) hint.textContent = ""; btn.classList.remove("done"); }, btn.classList.contains("done") ? 2000 : 6000);
    });
  });

  const year = document.querySelector("[data-year]");
  if (year) year.textContent = new Date().getFullYear();

  // On narrow screens the heatmap scrolls sideways: start at the most recent weeks. The edge that has more
  // to see fades out, and a month label cut by the left edge is hidden, so the strip never starts on "ay".
  const heat = document.querySelector(".heat-wrap");
  if (heat) {
    const labels = [...heat.querySelectorAll("text")];
    const edges = () => {
      const max = heat.scrollWidth - heat.clientWidth, left = heat.getBoundingClientRect().left;
      heat.classList.toggle("fade-l", heat.scrollLeft > 2);
      heat.classList.toggle("fade-r", heat.scrollLeft < max - 2);
      const edge = left + (heat.scrollLeft > 2 ? 28 : -1);
      labels.forEach((t) => t.classList.toggle("cut", t.getBoundingClientRect().left < edge));
    };
    heat.scrollLeft = heat.scrollWidth;
    edges();
    heat.addEventListener("scroll", edges, { passive: true });
    addEventListener("resize", edges, { passive: true });
  }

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
  const toast = (text, addr) => {
    const t = toastEl;
    t.textContent = text; t.classList.toggle("fail", !!addr); t.classList.add("on");
    if (addr) {
      // Blocked: the toast carries the address, selected, so the hand-copy hint works wherever the page is.
      const v = document.createElement("span"); v.className = "toast-v"; v.textContent = addr;
      t.append(" ", v); getSelection().selectAllChildren(v);
    }
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on", "fail"), addr ? 6000 : 1800);
  };
  // C key and shell. Returns whether it worked, so the shell never claims a copy that failed.
  const copyEmail = async (quiet) => {
    const ok = await writeClip(EMAIL);
    if (!quiet) { if (ok) toast("Email copied"); else toast(failLabel(), EMAIL); }
    return ok;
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
      copy: async () => { line((await copyEmail(true)) ? "Copied" : `${failLabel()}: ${EMAIL}`); },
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
  const tools = [...document.querySelectorAll(".stack li")], cap = document.querySelector(".used-cap"), live = document.querySelector("[data-used-say]");
  const projBtns = [...document.querySelectorAll(".used-in [data-proj]")];
  const name = (li) => li.textContent.trim();
  const where = (n) => Object.keys(USED).filter((p) => USED[p].includes(n));
  const canHover = matchMedia("(hover: hover)");
  const idle = () => `Pick a project, or ${canHover.matches ? "hover" : "tap"} a tool to see where it's used.`;
  let current = "";
  // The visible caption follows the mouse; screen readers only hear what was picked by key, tap or click.
  // The idle hint carries both verbs; CSS shows "hover" or "tap" to match the screen, even if that changes later.
  const IDLE = `Pick a project, or <span class="h-hover">hover</span><span class="h-touch">tap</span> a tool to see where it's used.`;
  const say = (t, speak, html) => {
    if (cap) { if (html) { if (cap.innerHTML !== html) cap.innerHTML = html; } else if (cap.textContent !== t || cap.children.length) cap.textContent = t; }
    if (speak && live) { live.textContent = ""; setTimeout(() => { live.textContent = t; }, 30); }
  };
  const summary = (p) => (p ? `${p} uses ${USED[p].length} of these.` : idle());
  const choose = (p, speak) => {
    current = p;
    projBtns.forEach((b) => { const on = b.dataset.proj === p; b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; });
    tools.forEach((li) => { const on = !!p && USED[p].includes(name(li)); li.classList.toggle("hit", on); li.classList.toggle("dim", !!p && !on); });
    say(summary(p), speak, p ? "" : IDLE);
  };
  // On touch screens the answer to a tap shows under that tool's card (CSS shows these lines only there).
  const feet = new Map([...document.querySelectorAll(".stack .group")].map((g) => { const f = document.createElement("p"); f.className = "group-cap"; f.setAttribute("aria-hidden", "true"); g.append(f); return [g, f]; }));
  const point = (li, speak) => {
    const u = where(name(li)), t = `${name(li)}: ${u.length ? "used in " + u.join(", ") : NOTE[name(li)] || "part of my toolkit"}.`;
    // Touch screens show the answer under the tapped card only, so the caption by the tabs keeps the summary.
    if (canHover.matches) say(t, speak); else if (speak && live) { live.textContent = ""; setTimeout(() => { live.textContent = t; }, 30); }
    if (speak) { const f = feet.get(li.closest(".group")); if (f) f.textContent = t; tools.forEach((x) => x.classList.toggle("is-on", x === li)); }
  };
  say(idle(), false, IDLE);
  // Project buttons are one radio group: Tab lands on the chosen one, arrows move and choose.
  projBtns.forEach((b, i) => {
    b.addEventListener("click", () => { feet.forEach((f) => { f.textContent = ""; }); tools.forEach((x) => x.classList.remove("is-on")); choose(b.dataset.proj, true); });
    b.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      const to = e.key === "Home" ? 0 : e.key === "End" ? projBtns.length - 1 : step ? (i + step + projBtns.length) % projBtns.length : -1;
      if (to < 0) return;
      e.preventDefault();
      projBtns[to].focus(); projBtns[to].click();
    });
  });
  // Tools are one Tab stop: arrows move to the nearest tool on screen in that direction, so they follow
  // whatever layout the grid has at this width. Home / End jump to the first / last tool.
  const DIR = { ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowLeft: [-1, 0] };
  const move = (li, key) => {
    if (key === "Home") return tools[0];
    if (key === "End") return tools.at(-1);
    const [dx, dy] = DIR[key], c = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const [x0, y0] = c(li);
    let best = null, score = Infinity;
    tools.forEach((t) => {
      if (t === li) return;
      const [x, y] = c(t), along = (x - x0) * dx + (y - y0) * dy, across = Math.abs((x - x0) * dy) + Math.abs((y - y0) * dx);
      if (along < 4) return;
      const s = along + across * 3;
      if (s < score) { score = s; best = t; }
    });
    return best;
  };
  tools.forEach((li, i) => {
    li.tabIndex = i ? -1 : 0;
    li.addEventListener("mouseenter", () => point(li));
    li.addEventListener("mouseleave", () => { if (document.activeElement !== li) choose(current); });
    li.addEventListener("click", () => point(li, true));
    li.addEventListener("focus", () => { tools.forEach((t) => { t.tabIndex = t === li ? 0 : -1; }); point(li, true); });
    li.addEventListener("blur", (e) => { if (!tools.includes(e.relatedTarget)) choose(current); });
    li.addEventListener("keydown", (e) => {
      if (!/^(Arrow(Up|Down|Left|Right)|Home|End)$/.test(e.key)) return;
      e.preventDefault();
      const to = move(li, e.key); if (to) to.focus();
    });
  });
  }

  // 5. Timeline marker hops to the entry nearest the middle of the screen.
  const tl = document.querySelector(".tl"), mark = tl?.querySelector(".tl-mark");
  if (tl && mark) {
    const items = [...tl.querySelectorAll(".xp > li")];
    let cur = -1, target = -1, queued = false, timer = 0;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const show = (n) => {
      cur = n;
      const li = items[n];
      // The marker covers the role's own hollow square, wherever the CSS puts it.
      const dot = parseFloat(getComputedStyle(li, "::after").top);
      mark.style.setProperty("--y", `${(li.offsetTop + (Number.isFinite(dot) ? dot : li.offsetHeight / 2 - 6)).toFixed(0)}px`);
      items.forEach((x, i) => x.classList.toggle("on", i === n));
      mark.classList.remove("hop"); void mark.offsetWidth; mark.classList.add("hop");
    };
    // A fast scroll can pass several roles at once: the marker still stops on each one in order, briefly.
    const step = () => {
      timer = 0;
      if (cur === target) return;
      show(cur < 0 || still.matches ? target : cur + Math.sign(target - cur));
      if (cur !== target) timer = setTimeout(step, 110);
    };
    const place = () => {
      queued = false;
      const mid = innerHeight * .45;
      let best = 0, dist = Infinity;
      items.forEach((li, i) => { const r = li.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - mid); if (d < dist) { dist = d; best = i; } });
      target = best;
      if (!timer) step();
    };
    addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(place); } }, { passive: true });
    addEventListener("resize", () => { cur = -1; clearTimeout(timer); timer = 0; place(); });
    place();
  }

  // 6. Keyboard shortcuts: J / K jump up / down a section, C copies the email.
  // While a smooth jump is still moving, the next press counts from where it is heading.
  // They can be switched off from the footer (WCAG 2.1.4); the choice is remembered.
  let aim = -1, aimTimer = 0;
  let keysOn = true;
  try { keysOn = localStorage.getItem("keys") !== "off"; } catch {}
  // The hint is the right-hand end of the hero's tools strip (in its own cell, like the pause button
  // on the left), so it is never laid over other content. Pages without the strip show no hint.
  const keys = document.createElement("div");
  keys.className = "keys"; keys.setAttribute("aria-hidden", "true");
  keys.innerHTML = "<kbd>J</kbd> up <kbd>K</kbd> down · <kbd>C</kbd> copy email";
  document.querySelector(".hero .marquee")?.append(keys);
  // The section label steps aside at the footer.
  const foot = document.querySelector(".foot"), where = document.querySelector(".where");
  if (foot && where && "IntersectionObserver" in window) new IntersectionObserver(([e]) => where.classList.toggle("away", e.isIntersecting)).observe(foot);
  const footEnd = document.querySelector(".foot-end");
  if (footEnd) {
    // A switch, so screen readers hear "on/off" once; the visible on/off word is hidden from them.
    const sw = document.createElement("button");
    sw.type = "button"; sw.className = "keys-toggle"; sw.setAttribute("role", "switch");
    sw.innerHTML = 'Shortcuts <kbd>J</kbd><kbd>K</kbd> sections · <kbd>C</kbd> copy email <b aria-hidden="true"></b>';
    const show = () => { sw.setAttribute("aria-checked", String(keysOn)); sw.querySelector("b").textContent = keysOn ? "on" : "off"; keys.classList.toggle("away", !keysOn); };
    sw.addEventListener("click", () => { keysOn = !keysOn; try { localStorage.setItem("keys", keysOn ? "on" : "off"); } catch {} show(); });
    show();
    footEnd.prepend(sw);
  } else keys.classList.toggle("away", !keysOn);
  addEventListener("keydown", (e) => {
    if (!keysOn || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    // Not while a link, button, tab or field has focus: those keys may mean something there.
    if (e.target.closest && e.target.closest("a, button, input, textarea, select, summary, [contenteditable], [role=textbox], [role=radio], [role=tab], [role=switch]")) return;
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

  // 7. Work cards on phones: the later bullets fold into "More detail" (open in the HTML, so they show without JS;
  // closed only below 600px, and opened again when the window grows past it).
  const phone = matchMedia("(max-width: 599px)");
  const fold = () => document.querySelectorAll(".proj details.more").forEach((d) => { d.open = !phone.matches; });
  fold();
  phone.addEventListener("change", fold);

  doc.classList.add("ready");
})();
