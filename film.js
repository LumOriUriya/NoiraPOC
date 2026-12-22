// NOIRA film: poured, snapped, boxed. Three chapters in normal page flow, each a plain looping <video> on its own tone
// (cream, praline, cocoa). The hero autoplays; the rest preload a screen ahead and play only while on screen.
// Nothing is tied to the scroll position: text, the layer callouts and the "Build a box" button arrive once their chapter is in view.
(function () {
  const F = window.FILM, I = window.I18N, html = document.documentElement;
  const motionOK = () => html.dataset.motion !== "off";
  const root = document.getElementById("film");
  const chs = [...root.querySelectorAll(".ch")], vids = chs.map((c) => c.querySelector("video"));
  const svg = document.getElementById("callSvg"), chips = [...root.querySelectorAll(".chip")];
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const TONES = F.tone.map(hex);

  // reduced motion / motion switch off: no autoplay, the poster shows; the hero's play button turns motion on
  const heroPlay = root.querySelector(".hero-play"), motionBtn = document.getElementById("motionBtn");
  if (heroPlay && motionBtn) heroPlay.addEventListener("click", () => { if (!motionOK()) motionBtn.click(); });
  // a video starts only once it can play on (until then its poster shows), so it never starts and then stalls
  const play = (v) => {
    if (v.readyState >= 3) { const p = v.play(); if (p && p.catch) p.catch(() => {}); return; }
    if (v.dataset.wait) return;
    v.dataset.wait = "1";
    v.addEventListener("canplay", () => { delete v.dataset.wait; if (seen.has(v) && motionOK()) play(v); }, { once: true });
  };
  if (!motionOK()) vids.forEach((v) => { v.autoplay = false; v.pause(); });

  // ---------- playback: one shared observer preloads a screen ahead, a second plays on entry and pauses on exit ----------
  // preload once (load() would abort a play() already asked for, so play always comes after it)
  const prep = (v) => { if (v.preload !== "auto") { v.preload = "auto"; v.load(); } };
  const near = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting || !motionOK()) return;
    prep(e.target); near.unobserve(e.target);
  }), { rootMargin: "100% 0px" });
  const seen = new Set();
  const vis = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) { seen.add(v); if (motionOK()) { prep(v); play(v); } } else { seen.delete(v); v.pause(); }
  }), { threshold: 0.01 });
  vids.forEach((v, i) => { if (i) near.observe(v); vis.observe(v); });
  // autoplay refused (data saver, low-power mode): the hero starts on the first touch, click or key
  const kick = () => { if (motionOK() && seen.has(vids[0]) && vids[0].paused) play(vids[0]); };
  ["pointerdown", "touchstart", "keydown"].forEach((ev) => window.addEventListener(ev, kick, { passive: true }));
  document.addEventListener("motionchange", () => {
    if (motionOK()) seen.forEach((v) => { prep(v); play(v); }); else vids.forEach((v) => v.pause());
    reveal();
  });

  // loader: the 0-100 counter shows how much of the hero film is buffered, until it plays
  const ldN = document.getElementById("ldN"), ldBar = document.getElementById("ldBar"), loader = document.getElementById("loader");
  const hv = vids[0];
  function ld() {
    let p = 0;
    try { if (hv.duration && hv.buffered.length) p = Math.round(clamp(hv.buffered.end(hv.buffered.length - 1) / hv.duration) * 100); } catch (e) {}
    ldN.textContent = String(p).padStart(3, "0"); ldBar.style.width = p + "%";
  }
  ["progress", "loadedmetadata"].forEach((ev) => hv.addEventListener(ev, ld));
  const ldDone = () => loader.classList.add("done");
  hv.addEventListener("playing", ldDone);
  if (!motionOK() || hv.readyState >= 3) ldDone();

  // ---------- reveal: once a chapter is in view its text, callouts and button arrive (time-based) ----------
  const inView = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); inView.unobserve(e.target); } }), { threshold: 0.3 });
  function reveal() { if (!motionOK()) chs.forEach((c) => c.classList.add("in")); }
  chs.forEach((c) => inView.observe(c));
  reveal();

  // ---------- the header and the chapter dots take the tone of the chapter under the header ----------
  function setTone(k) {
    const tone = TONES[k - 1];
    html.style.setProperty("--ftone", tone.join(" "));
    const lum = (0.2126 * tone[0] + 0.7152 * tone[1] + 0.0722 * tone[2]) / 255;
    const dk = lum < 0.42, to = dk ? [58, 36, 24] : [243, 227, 195], m = dk ? 0.6 : 0.5;
    html.classList.toggle("tone-dark", dk);
    html.style.setProperty("--htone", tone.map((v, i) => Math.round(v + (to[i] - v) * m)).join(" "));
  }
  const under = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setTone(+e.target.dataset.k); }), { rootMargin: "0px 0px -92% 0px" });
  chs.forEach((c) => under.observe(c));
  setTone(1);
  // past the film the page keeps its own (cream) tone for the header
  new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting && e.boundingClientRect.top < 0) setTone(1); }), { rootMargin: "0px 0px -92% 0px" }).observe(root);

  // ---------- chapter dots: jump to a chapter; the current one is marked; shown while the film is on screen ----------
  const dotsNav = document.getElementById("dots"), dotsOl = dotsNav.querySelector("ol");
  dotsOl.innerHTML = [1, 2, 3].map((k) => `<li><button type="button" data-k="${k}"><span class="dn"><bdi>0${k}</bdi></span><span class="dl">${I.t("d" + k)}</span></button></li>`).join("");
  const dotBtns = [...dotsOl.querySelectorAll("button")];
  dotsOl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    chs[b.dataset.k - 1].scrollIntoView({ behavior: motionOK() ? "smooth" : "auto" });
  });
  const cur = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const k = +e.target.dataset.k;
    dotBtns.forEach((b, i) => (i + 1 === k ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
  }), { rootMargin: "-50% 0px -50% 0px" });
  chs.forEach((c) => cur.observe(c));
  new IntersectionObserver((es) => es.forEach((e) => dotsNav.classList.toggle("show", e.isIntersecting)), { rootMargin: "-40% 0px -40% 0px" }).observe(root);

  // ---------- the video box: 16:9 cover (desktop) or a full-width 16:10 band in the upper part (phone) ----------
  let vw = 0, vh = 0, box = { x: 0, y: 0, w: 1, h: 1 };
  function size() {
    vw = chs[0].clientWidth; vh = chs[0].clientHeight;
    if (portrait.matches) {
      const w = vw, h = vw / 1.6;
      box = { x: 0, y: Math.max(64, Math.round(vh * 0.4 - h / 2)), w, h };
    } else {
      const w = Math.max(vw, vh * 16 / 9), h = w / (16 / 9);
      box = { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
    }
    vids.forEach((v) => Object.assign(v.style, { left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px" }));
    html.style.setProperty("--bb", box.y + box.h + "px");
    placeCallouts();
  }
  // c2 picture pixels (1920 x 1080) to chapter pixels (desktop only; phones show the callouts as a list)
  const P = (x, y) => [box.x + (x / 1920) * box.w, box.y + (y / 1080) * box.h];
  function placeCallouts() {
    svg.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
    svg.innerHTML = "";
    if (portrait.matches) { chips.forEach((ch) => { ch.style.top = ""; ch.style.removeProperty("--x"); }); return; }
    F.callouts.forEach((c, i) => {
      const [ax, ay] = P(...c.a), [bx, by] = P(...c.b);
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.style.setProperty("--i", i);
      g.innerHTML = `<polyline class="halo" points="${ax},${ay} ${bx},${by} ${bx - 14},${by}" pathLength="1" /><polyline points="${ax},${ay} ${bx},${by} ${bx - 14},${by}" pathLength="1" /><circle cx="${ax}" cy="${ay}" r="3.5" />`;
      svg.appendChild(g);
      const ch = chips[i];
      ch.style.top = by + "px";
      ch.style.setProperty("--x", bx - 18 + "px");
    });
  }
  chips.forEach((ch, i) => ch.style.setProperty("--i", i));
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(size, 120); });
  portrait.addEventListener("change", () => vids.forEach((v) => (v.poster = v.dataset[portrait.matches ? "pm" : "pd"])));
  size();
  // test hook (read-only)
  window.NOIRA_FILM = { vids: () => vids.map((v) => ({ src: v.currentSrc, t: +v.currentTime.toFixed(2), paused: v.paused, rs: v.readyState })) };
})();
