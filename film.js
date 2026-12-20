// NOIRA scroll film: poured, snapped, boxed. A pinned stage: a frame canvas for the two clips, the 4K stills at the three holds,
// the page tone per stage (cream, praline, cocoa), leader-line callouts at hold 2 and a "Build a box" CTA that rises at hold 3.
// Timeline: hold1, k1, hold2, k2, hold3. One rAF loop; the canvas redraws only when its frame changes.
(function () {
  const F = window.FILM, I = window.I18N, html = document.documentElement;

  // reduced motion: the play button on the hero's first frame turns motion on, and the hero film plays
  const heroPlay = document.querySelector(".hero-play"), motionBtn = document.getElementById("motionBtn");
  if (heroPlay && motionBtn) heroPlay.addEventListener("click", () => { if (html.dataset.motion === "off") motionBtn.click(); });
  const root = document.getElementById("film"), stage = document.getElementById("stage");
  const cv = document.getElementById("frames"), ctx = cv.getContext("2d", { alpha: false });
  const stills = [...root.querySelectorAll(".still")], texts = [...root.querySelectorAll(".stxt")];
  const svg = document.getElementById("callSvg"), chips = [...root.querySelectorAll(".chip")], cta = document.getElementById("filmCta");
  const N = F.frames;
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  let kind = portrait.matches ? "m" : "d";
  const PER = 8, COLS = 4, NA = Math.ceil(N / PER), FW = { d: 1920, m: 1080 }, FHK = { d: 1080, m: 675 }, WIN = 3;
  const blobs = { d: { k1: [], k2: [] }, m: { k1: [], k2: [] } };
  const bmps = { d: { k1: [], k2: [] }, m: { k1: [], k2: [] } };
  const url = (k, c, a) => `film/${k}/${c}_a${String(a).padStart(2, "0")}.webp`;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const TONES = F.tone.map(hex);

  // ---------- loading: k1 first (with the 0-100 loader), then k2; atlases fetched as blobs, decoded only near the playhead ----------
  const ldN = document.getElementById("ldN"), ldBar = document.getElementById("ldBar"), loader = document.getElementById("loader");
  let queue = [], active = 0, k1Done = 0, p2kind = "";
  async function fetchAtlas(k, c, a) {
    for (let t = 0; t < 4; t++) {
      try { const r = await fetch(url(k, c, a), { cache: "force-cache" }); if (r.ok) return await r.blob(); } catch (e) {}
      await new Promise((r) => setTimeout(r, 600 * (t + 1)));
    }
    return null;
  }
  function pump() {
    while (active < 3 && queue.length) {
      const q = queue.shift();
      if (blobs[q.k][q.c][q.a]) continue;
      active++;
      fetchAtlas(q.k, q.c, q.a).then((bl) => {
        active--;
        if (bl) blobs[q.k][q.c][q.a] = bl;
        if (q.c === "k1" && q.k === kind) { k1Done++; progress(); }
        want(); pump();
      });
    }
  }
  function progress() {
    const p = Math.min(100, Math.round((k1Done / NA) * 100));
    ldN.textContent = String(p).padStart(3, "0"); ldBar.style.width = p + "%";
    if (p >= 100 && p2kind !== kind) { p2kind = kind; loader.classList.add("done"); for (let a = 0; a < NA; a++) if (!blobs[kind].k2[a]) queue.push({ k: kind, c: "k2", a }); pump(); }
  }
  function phase1() {
    queue = []; k1Done = 0;
    for (let a = 0; a < NA; a++) { if (blobs[kind].k1[a]) k1Done++; else queue.push({ k: kind, c: "k1", a }); }
    progress(); pump();
  }
  let head = { c: "k1", f: 1 };
  function want() {
    const keep = new Set(), ac = (head.f - 1) / PER | 0;
    for (let a = ac - WIN; a <= ac + WIN; a++) if (a >= 0 && a < NA) keep.add(head.c + a);
    if (head.c === "k1" && ac >= NA - 3) keep.add("k20");
    if (head.c === "k2" && ac <= 2) keep.add("k1" + (NA - 1));
    for (const c of ["k1", "k2"]) for (let a = 0; a < NA; a++) {
      const B = bmps[kind][c];
      if (keep.has(c + a)) {
        if (!B[a] && blobs[kind][c][a]) {
          B[a] = "busy"; const k = kind;
          createImageBitmap(blobs[k][c][a]).then((bm) => { if (bmps[k][c][a] === "busy") { bmps[k][c][a] = bm; lastKey = ""; } else bm.close(); }, () => (bmps[k][c][a] = null));
        }
      } else if (B[a]) { if (B[a] !== "busy") B[a].close(); B[a] = null; }
    }
  }

  // ---------- the 4K stills (c1 is in the HTML for LCP; c2/c3 are set after load and pre-decoded) ----------
  function loadStills() {
    stills.forEach((p, i) => {
      const im = p.querySelector("img"), n = i + 1;
      if (i > 0 && im.dataset.kind !== kind) {
        im.dataset.kind = kind;
        im.srcset = kind === "m" ? `img/c${n}-m1080.webp 1080w, img/c${n}-m1728.webp 1728w` : `img/c${n}-1920.webp 1920w, img/c${n}-3840.webp 3840w`;
        im.src = kind === "m" ? `img/c${n}-m1728.webp` : `img/c${n}-1920.webp`;
      }
      p.dataset.ready = "0";
      (im.decode ? im.decode() : Promise.resolve()).then(() => (p.dataset.ready = "1"), () => (p.dataset.ready = "1"));
    });
  }

  // ---------- living loops: each hold plays a seamless muted loop over its still (the still stays as poster / fallback) ----------
  // h1 is a AI video loop of the hero still; h2/h3 are eased ping-pongs over the last ~2 s of the clip that arrives there,
  // so they open on exactly the frame the scrub stopped on and the crossfade has no jump.
  const loops = stills.map((p, i) => {
    const v = document.createElement("video");
    v.className = "loop"; v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true"); v.preload = i === 0 ? "auto" : "none";
    v.addEventListener("playing", () => v.classList.add("live"));
    v.addEventListener("pause", () => v.classList.remove("live"));
    p.appendChild(v);
    return v;
  });
  function loopSrc() {
    loops.forEach((v, i) => {
      // hold 1 is the hero: the whole chocolate film (k1 + k2 + the gift box), plays by itself from load, no scroll needed
      const src = i === 0 ? `film/loop/hero-${kind}.mp4?v=1` : `film/loop/h${i + 1}-${kind}.mp4`;
      if (i === 0) v.poster = `film/loop/hero-${kind}.jpg`;
      if (v.dataset.src !== src) { v.dataset.src = src; v.classList.remove("live"); v.src = src; if (i > 0) v.preload = "auto"; }
    });
  }
  let liveK = 0;
  // autoplay refused (data saver, low-power mode): the hero film starts on the first touch, click or key
  const kick = () => { if (liveK === 1 && loops[0].paused) { const pr = loops[0].play(); if (pr) pr.catch(() => {}); } };
  ["pointerdown", "touchstart", "keydown"].forEach((ev) => window.addEventListener(ev, kick, { passive: true }));
  function playLoop(k) {
    if (k === liveK) return;
    liveK = k;
    loops.forEach((v, i) => {
      if (i + 1 === k) { try { v.currentTime = 0; } catch (e) {} const pr = v.play(); if (pr) pr.catch(() => {}); }
      else if (!v.paused) v.pause();
    });
  }

  // ---------- the picture box: 16:9 cover (desktop) or 9:16 cover (phone); stills, frames and callouts share it ----------
  let vw = 0, vh = 0, dpr = 1, box = { x: 0, y: 0, w: 1, h: 1 }, lastKey = "";
  function placeBox() {
    if (kind === "m") {
      // phones: the whole subject in a wide band (1.6:1, full width) in the upper part; the page tone fills above and below
      const w = vw, h = vw / 1.6;
      box = { x: 0, y: Math.max(64, Math.round(vh * 0.4 - h / 2)), w, h };
      stage.style.setProperty("--bb", box.y + h + "px");
    } else {
      const w = Math.max(vw, vh * 16 / 9), h = w / (16 / 9);
      box = { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
    }
    stills.forEach((p) => {
      Object.assign(p.style, { left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px" });
      p.querySelector("img").sizes = Math.round(box.w) + "px";
    });
    placeCallouts();
  }
  // c2 photo pixels (1920 x 1080) to stage pixels (desktop only; phones show the callouts as a list)
  const P = (x, y) => [box.x + (x / 1920) * box.w, box.y + (y / 1080) * box.h];
  const lines = [];
  function placeCallouts() {
    svg.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
    svg.innerHTML = "";
    lines.length = 0;
    if (kind === "m") return;
    F.callouts.forEach((c, i) => {
      const [ax, ay] = P(...c.a), [bx, by] = P(...c.b);
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.innerHTML = `<polyline class="halo" points="${ax},${ay} ${bx},${by} ${bx - 14},${by}" pathLength="1" /><polyline points="${ax},${ay} ${bx},${by} ${bx - 14},${by}" pathLength="1" /><circle cx="${ax}" cy="${ay}" r="3.5" />`;
      svg.appendChild(g); lines.push(g);
      const ch = chips[i];
      ch.style.left = ""; ch.style.right = "";
      ch.style.top = by + "px";
      ch.style.setProperty("--x", bx - 18 + "px");
    });
  }
  function size() {
    vw = stage.clientWidth; vh = stage.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, kind === "m" ? 3 : 2);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    lastKey = ""; placeBox(); layout();
  }
  const ready = (c, a) => { const b = bmps[kind][c][a]; return b && b !== "busy"; };
  function nearest(c, f) {
    for (let d = 0; d < N; d++) { if (f - d >= 1 && ready(c, (f - d - 1) / PER | 0)) return f - d; if (f + d <= N && ready(c, (f + d - 1) / PER | 0)) return f + d; }
    return 0;
  }
  let drawn = "";
  function draw(c, f) {
    if (head.c !== c || ((head.f - 1) / PER | 0) !== ((f - 1) / PER | 0)) { head = { c, f }; want(); } else head.f = f;
    const ff = nearest(c, f); if (!ff) return;
    const key = kind + c + ff + "_" + vw + "x" + vh + (kind === "m" ? toneKey : "");
    if (key === lastKey) return;
    lastKey = key; drawn = c + ":" + ff;
    const im = bmps[kind][c][(ff - 1) / PER | 0], j = (ff - 1) % PER, fw = FW[kind], FH = FHK[kind];
    if (kind === "m") { ctx.fillStyle = `rgb(${toneKey})`; ctx.fillRect(0, 0, cv.width, cv.height); }
    ctx.drawImage(im, (j % COLS) * fw, (j / COLS | 0) * FH, fw, FH, box.x * dpr, box.y * dpr, box.w * dpr, box.h * dpr);
    if (kind === "m") {
      // feather the band's top and bottom edges into the tone
      const fh = box.h * 0.16 * dpr, y0 = box.y * dpr, y1 = (box.y + box.h) * dpr, tc = toneKey.split(" ").join(",");
      let g = ctx.createLinearGradient(0, y0, 0, y0 + fh); g.addColorStop(0, `rgba(${tc},1)`); g.addColorStop(1, `rgba(${tc},0)`);
      ctx.fillStyle = g; ctx.fillRect(0, y0 - 1, cv.width, fh + 1);
      g = ctx.createLinearGradient(0, y1 - fh, 0, y1); g.addColorStop(0, `rgba(${tc},0)`); g.addColorStop(1, `rgba(${tc},1)`);
      ctx.fillStyle = g; ctx.fillRect(0, y1 - fh, cv.width, fh + 1);
    }
  }

  // ---------- timeline ----------
  let segs = [], total = 1, top0 = 0;
  const holdIdx = {};
  function layout() {
    top0 = root.getBoundingClientRect().top + window.scrollY;
    total = Math.max(1, root.offsetHeight - vh);
    const u = vh / 100, H = F.hold[kind].map((x) => x * u), CL = Math.max(20 * u, (total - H[0] - H[1] - H[2]) / 2);
    segs = [{ t: "hold", k: 1, len: H[0] }, { t: "clip", c: "k1", len: CL }, { t: "hold", k: 2, len: H[1] }, { t: "clip", c: "k2", len: CL }, { t: "hold", k: 3, len: H[2] }];
    let s = 0; segs.forEach((g, i) => { g.s = s; s += g.len; if (g.t === "hold") holdIdx[g.k] = i; });
    segs[4].len = Math.max(H[2], total - segs[4].s);
  }
  function locate(y) {
    const t = clamp(y, 0, total);
    for (let i = 0; i < segs.length; i++) { const g = segs[i]; if (t < g.s + g.len || i === segs.length - 1) return { i, p: clamp((t - g.s) / g.len) }; }
  }

  // ---------- stage dots (a real sequence: they jump to each hold) ----------
  const dotsOl = root.querySelector(".dots ol");
  dotsOl.innerHTML = [1, 2, 3].map((k) => `<li><button type="button" data-k="${k}"><span class="dn"><bdi>0${k}</bdi></span><span class="dl">${I.t("d" + k)}</span></button></li>`).join("");
  const dotBtns = [...dotsOl.querySelectorAll("button")];
  dotsOl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const g = segs[holdIdx[+b.dataset.k]];
    window.scrollTo({ top: top0 + g.s + g.len * (b.dataset.k === "1" ? 0 : 0.7), behavior: "smooth" });
  });

  // ---------- render one scroll position ----------
  let shown = "", toneKey = "";
  function render(pos) {
    const g = segs[pos.i], p = pos.p;
    let st = 0, txt = 0, c = "k1", f = 1, tone, co = 0, up = 0;
    if (g.t === "hold") {
      st = g.k; txt = g.k; c = g.k === 3 ? "k2" : "k1"; f = g.k === 1 ? 1 : N; tone = TONES[g.k - 1].slice();
      if (g.k === 2) { c = "k1"; co = ss(p / 0.55); }
      if (g.k === 3) up = ss((p - 0.12) / 0.3);
    } else {
      c = g.c; f = 1 + Math.round(ss(p) * (N - 1));
      const a = g.c === "k1" ? 0 : 1, q = ss(p);
      tone = TONES[a].map((v, i) => Math.round(v + (TONES[a + 1][i] - v) * q));
    }
    const key = st + "|" + txt;
    if (key !== shown) {
      shown = key;
      stills.forEach((el, i) => el.classList.toggle("on", st === i + 1));
      playLoop(st);
      texts.forEach((el, i) => el.classList.toggle("on", txt === i + 1));
      stage.dataset.hold = txt;
      dotBtns.forEach((b, i) => (i + 1 === (txt || (pos.i < 2 ? (p < 0.5 ? 1 : 2) : p < 0.5 ? 2 : 3)) ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
    }
    if (!txt) {
      const act = pos.i === 1 ? (p < 0.5 ? 1 : 2) : p < 0.5 ? 2 : 3;
      dotBtns.forEach((b, i) => (i + 1 === act ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
    }
    const tk = tone.join(" ");
    if (tk !== toneKey) {
      toneKey = tk;
      html.style.setProperty("--ftone", tk);
      const lum = (0.2126 * tone[0] + 0.7152 * tone[1] + 0.0722 * tone[2]) / 255;
      const dk = lum < 0.42, to = dk ? [58, 36, 24] : [243, 227, 195], m = dk ? 0.6 : 0.5;
      html.classList.toggle("tone-dark", dk);
      html.style.setProperty("--htone", tone.map((v, i) => Math.round(v + (to[i] - v) * m)).join(" "));
    }
    lines.forEach((l, i) => {
      const t = ss((co - i * 0.18) / 0.5);
      l.style.setProperty("--d", (1 - t).toFixed(3));
      l.style.opacity = t > 0 ? 1 : 0;
      chips[i].style.opacity = ss((co - i * 0.18 - 0.3) / 0.25).toFixed(3);
    });
    if (kind === "m") chips.forEach((ch, i) => (ch.style.opacity = ss((co - i * 0.12) / 0.4).toFixed(3)));
    cta.style.setProperty("--up", up.toFixed(3));
    const lv = up > 0.6; if (lv !== cta.classList.contains("live")) { cta.classList.toggle("live", lv); lv ? cta.removeAttribute("tabindex") : cta.setAttribute("tabindex", "-1"); }
    draw(c, f);
  }

  // the playhead glides: time-based easing toward the scroll target, so a wheel notch becomes a short glide, never a jump
  let sy = -1, running = false, lt = 0;
  function frame(now) {
    if (!running) return;
    const target = window.scrollY - top0, dt = Math.min(64, lt ? now - lt : 16); lt = now;
    if (sy < 0 || Math.abs(target - sy) > vh * 1.5) sy = target;
    sy += (target - sy) * (1 - Math.exp(-dt / 110));
    if (Math.abs(target - sy) < 0.5) sy = target;
    render(locate(sy));
    root.classList.toggle("leaving", window.scrollY - top0 > total + vh * 0.05);
    requestAnimationFrame(frame);
  }
  function start() { if (running || html.dataset.motion === "off") return; running = true; sy = -1; requestAnimationFrame(frame); }
  function stop() { running = false; lt = 0; loops.forEach((v) => v.pause()); liveK = 0; shown = ""; }
  new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start() : stop())), { rootMargin: "200px 0px" }).observe(root);

  let started = false;
  function init() {
    if (html.dataset.motion === "off") { html.style.setProperty("--ftone", TONES[0].join(" ")); return; }
    size();
    loopSrc();
    const go = () => { if (started) return; started = true; loadStills(); loopSrc(); phase1(); };
    if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true });
    render(locate(window.scrollY - top0));
  }
  let rt;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (html.dataset.motion === "off") return;
      const k = portrait.matches ? "m" : "d";
      if (k !== kind) { kind = k; lastKey = ""; liveK = 0; loopSrc(); if (started) { loadStills(); phase1(); } }
      size(); shown = ""; render(locate(window.scrollY - top0));
    }, 120);
  });
  window.addEventListener("load", () => { if (html.dataset.motion !== "off") layout(); });
  document.addEventListener("motionchange", () => { if (html.dataset.motion === "off") { stop(); html.style.removeProperty("--ftone"); } else { init(); start(); } });
  // test hook (read-only)
  window.NOIRA_FILM = {
    segs: () => segs.map((g) => ({ t: g.t, k: g.k, c: g.c, s: g.s + top0, len: g.len })), drawn: () => drawn,
    stillReady: (k) => stills[k - 1].dataset.ready === "1" && stills[k - 1].querySelector("img").complete,
    atlases: () => [blobs[kind].k1.filter(Boolean).length, blobs[kind].k2.filter(Boolean).length], kind: () => kind,
    loops: () => loops.map((v) => ({ t: +v.currentTime.toFixed(2), paused: v.paused, live: v.classList.contains("live") })),
  };
  init();
})();
