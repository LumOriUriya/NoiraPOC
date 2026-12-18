// NOIRA page behaviour: wording, header, motion switch, the bars (noira.products), the bar dialog, build-a-box, the order form.
(function () {
  const I = window.I18N, t = I.t, html = document.documentElement, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const txt = (o) => { const r = I.pick(o); return r.l === I.lang ? esc(r.v) : `<span lang="${r.l}" dir="ltr">${esc(r.v)}</span>`; };
  I.apply(); I.selects();
  document.title = t("title");
  document.querySelector('meta[name="description"]').content = t("desc");
  const smooth = () => (html.dataset.motion === "off" ? "auto" : "smooth");

  // ---------- header: follows the film tone, solid cocoa after it; phone menu ----------
  const hdr = $("hdr"), film = $("film"), burger = $("burger"), nav = $("nav");
  function hdrState() { hdr.classList.toggle("solid", html.dataset.motion === "off" ? window.scrollY > 40 : film.getBoundingClientRect().bottom <= 72); }
  window.addEventListener("scroll", hdrState, { passive: true }); hdrState();
  function menu(open) { burger.setAttribute("aria-expanded", String(open)); nav.classList.toggle("open", open); hdr.classList.toggle("menu-open", open); burger.setAttribute("aria-label", t(open ? "close" : "menu")); }
  burger.onclick = () => menu(burger.getAttribute("aria-expanded") !== "true");
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) menu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { menu(false); burger.focus(); } });

  // ---------- motion switch (persisted; defaults to off under prefers-reduced-motion) ----------
  const mb = $("motionBtn");
  const seqLinks = () => document.querySelectorAll("#seq a");
  const mLabel = () => {
    mb.textContent = t(html.dataset.motion === "off" ? "motionOn" : "motionOff");
    seqLinks().forEach((a) => (html.dataset.motion === "off" ? a.removeAttribute("tabindex") : a.setAttribute("tabindex", "-1")));
  };
  mb.onclick = () => {
    html.dataset.motion = html.dataset.motion === "off" ? "on" : "off";
    try { localStorage.setItem("siteMotion", html.dataset.motion); } catch (e) {}
    mLabel(); hdrState(); document.dispatchEvent(new Event("motionchange"));
  };
  mLabel();

  // ---------- data ----------
  const money = new Intl.NumberFormat(I.locale, { style: "currency", currency: "ILS", maximumFractionDigits: 0 });
  const DB = window.DB, H = { apikey: DB.key, Authorization: "Bearer " + DB.key, "Accept-Profile": DB.schema };
  const get = (path) => fetch(`${DB.url}/rest/v1/${path}`, { headers: H }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  let bars = window.PRODUCTS.slice();
  const bySlug = (s) => bars.find((b) => b.slug === s);
  const nameOf = (b) => I.pick(b.name).v;
  const imgOf = (b) => (/^b\d$/.test(b.image || "") ? `img/${b.image}` : b.image || "img/b1");

  // ---------- the bars ----------
  function renderBars() {
    const ok = bars.filter((b) => b.available !== false).sort((a, b) => a.sort - b.sort);
    $("cards").innerHTML = ok.map((b, i) => `<li class="card${i === 0 ? " feat" : ""}">
      <figure class="card-img"><img src="${esc(imgOf(b))}-620.webp" srcset="${esc(imgOf(b))}-620.webp 620w, ${esc(imgOf(b))}-1240.webp 1240w, ${esc(imgOf(b))}.webp 2480w" sizes="(max-width: 620px) 92vw, (max-width: 980px) 46vw, 30vw" alt="" width="620" height="828" loading="lazy" decoding="async" /></figure>
      <div class="card-body">
        <h3><button class="card-link" type="button" data-open="${esc(b.slug)}">${txt(b.name)}</button></h3>
        <p class="taste">${txt(b.taste)}</p>
        <p class="card-meta"><span class="cocoa"><bdi>${esc(t("cocoa", { n: b.cocoa }))}</bdi></span><span class="price"><bdi>${esc(money.format(b.price))}</bdi></span></p>
        <button class="btn btn-line add" type="button" data-add="${esc(b.slug)}">${esc(t("addBox"))}<span class="sr-only">: ${esc(nameOf(b))}</span></button>
      </div>
    </li>`).join("");
    $("pick").innerHTML = ok.map((b) => `<li><span class="p-name">${txt(b.name)}</span><span class="p-meta"><bdi>${esc(t("cocoa", { n: b.cocoa }))}</bdi></span><span class="p-price"><bdi>${esc(money.format(b.price))}</bdi></span>
      <button class="btn btn-gold sm" type="button" data-add="${esc(b.slug)}">${esc(t("addBox"))}<span class="sr-only">: ${esc(nameOf(b))}</span></button></li>`).join("");
  }
  renderBars();
  get("products?select=*&available=eq.true&order=sort").then((rows) => { if (Array.isArray(rows) && rows.length) { bars = rows; renderBars(); renderBox(); } });

  // ---------- the bar dialog ----------
  const dlg = $("barDlg"); let dlgBar = null, opener = null;
  function openBar(slug, from) {
    const b = bySlug(slug); if (!b) return;
    dlgBar = b; opener = from;
    $("dlgImg").src = imgOf(b) + "-1240.webp";
    $("dlgName").innerHTML = txt(b.name);
    $("dlgMeta").innerHTML = `<bdi>${esc(t("cocoa", { n: b.cocoa }))}</bdi>, <bdi>${esc(money.format(b.price))}</bdi>`;
    $("dlgTaste").innerHTML = txt(b.taste);
    $("dlgIng").innerHTML = txt(b.ingredients);
    $("dlgAlg").innerHTML = (b.allergens || []).map((a) => `<li>${esc(t("alg_" + a))}</li>`).join("");
    dlg.showModal();
  }
  document.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]"); if (o) openBar(o.dataset.open, o);
    const a = e.target.closest("[data-add]"); if (a) addBar(a.dataset.add);
  });
  $("dlgClose").onclick = () => dlg.close();
  $("dlgAdd").onclick = () => { if (dlgBar) addBar(dlgBar.slug); dlg.close(); };
  dlg.addEventListener("close", () => opener && opener.focus());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  // ---------- build a box: a 2 x 3 box in gold line art; slots fill in order ----------
  const SIZE = window.SITE.boxSize, FULL = window.SITE.boxPrice;
  let box = [];
  const svgBox = () => {
    // outer wall, inner wall, dividers, corner joints: 2D line art only
    const x0 = 44, y0 = 44, w = 512, h = 332, cw = w / 3, rh = h / 2;
    let s = `<rect class="wall" x="20" y="20" width="560" height="380" rx="6"/><rect class="inner" x="${x0}" y="${y0}" width="${w}" height="${h}" rx="3"/>`;
    s += `<line x1="20" y1="20" x2="${x0}" y2="${y0}"/><line x1="580" y1="20" x2="${x0 + w}" y2="${y0}"/><line x1="20" y1="400" x2="${x0}" y2="${y0 + h}"/><line x1="580" y1="400" x2="${x0 + w}" y2="${y0 + h}"/>`;
    for (let c = 1; c < 3; c++) s += `<line class="div" x1="${x0 + c * cw}" y1="${y0}" x2="${x0 + c * cw}" y2="${y0 + h}"/>`;
    s += `<line class="div" x1="${x0}" y1="${y0 + rh}" x2="${x0 + w}" y2="${y0 + rh}"/>`;
    return s;
  };
  $("boxSvg").innerHTML = svgBox();
  const barArt = (b) => {
    const dark = b.cocoa >= 60, wrap = /caramel|velvet/.test(b.slug);
    return `<svg class="bar-art" viewBox="0 0 120 64" aria-hidden="true" focusable="false"><rect x="4" y="4" width="112" height="56" rx="5" class="${wrap ? "b-wrap" : dark ? "b-dark" : "b-milk"}"/>` +
      (wrap ? `<rect x="50" y="4" width="20" height="56" class="b-band"/>` : `<line x1="42" y1="8" x2="42" y2="56"/><line x1="80" y1="8" x2="80" y2="56"/><line x1="8" y1="32" x2="112" y2="32"/>`) + `</svg>`;
  };
  const sum = () => (box.length === SIZE ? FULL : box.reduce((s, slug) => s + (+(bySlug(slug)?.price) || 0), 0));
  function renderBox() {
    let li = "";
    for (let i = 0; i < SIZE; i++) {
      const b = bySlug(box[i]);
      li += b ? `<li class="slot full"><button type="button" data-slot="${i}" aria-label="${esc(t("slotFull", { n: i + 1, name: nameOf(b) }))}">${barArt(b)}<span class="s-name">${txt(b.name)}</span></button></li>`
        : `<li class="slot"><span class="s-empty"><bdi>${i + 1}</bdi><span class="sr-only">${esc(t("slotEmpty", { n: i + 1 }))}</span></span></li>`;
    }
    $("slots").innerHTML = li;
    $("boxTotal").textContent = money.format(sum());
    $("boxNote").textContent = box.length === SIZE ? t("boxFullNote") : t(SIZE - box.length === 1 ? "boxLeft1" : "boxLeft", { n: SIZE - box.length });
    $("sendBox").disabled = !box.length; $("clearBox").disabled = !box.length;
    fillContents();
  }
  const live = (m) => { const el = $("boxLive"); el.textContent = ""; setTimeout(() => (el.textContent = m), 60); };
  function addBar(slug) {
    const b = bySlug(slug); if (!b) return;
    if (box.length >= SIZE) { live(t("liveFull")); return; }
    box.push(slug); renderBox();
    live(t("liveAdd", { name: nameOf(b), n: box.length, total: money.format(sum()) }) + (box.length === SIZE ? " " + t("boxFullNote") : ""));
  }
  $("slots").addEventListener("click", (e) => {
    const s = e.target.closest("[data-slot]"); if (!s) return;
    const i = +s.dataset.slot, b = bySlug(box[i]);
    box.splice(i, 1); renderBox();
    live(t("liveRemove", { name: nameOf(b), n: i + 1, total: money.format(sum()) }));
    const next = $("slots").querySelector(`[data-slot="${Math.min(i, box.length - 1)}"]`) || $("pick").querySelector("button");
    next && next.focus();
  });
  $("clearBox").onclick = () => { box = []; renderBox(); live(t("liveClear")); $("pick").querySelector("button")?.focus(); };
  $("sendBox").onclick = () => {
    fillContents();
    $("order").scrollIntoView({ behavior: smooth(), block: "start" });
    $("fName").focus({ preventScroll: true });
  };
  function fillContents() {
    const f = $("fContents");
    f.value = box.length ? box.map((s, i) => `${i + 1}. ${nameOf(bySlug(s))} (${money.format(bySlug(s).price)})`).join("\n") + `\n${t("total")}: ${money.format(sum())}` : "";
    f.placeholder = t("fContentsEmpty");
    f.rows = Math.max(3, Math.min(8, box.length + 1));
  }
  renderBox();

  // ---------- order form → noira.orders (anon insert only) ----------
  $("consentLabel").innerHTML = esc(t("fConsent")).replace("{privacy}", `<a href="privacy.html">${esc(t("privacyLink"))}</a>`);
  const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
  $("fDate").min = tomorrow();
  const form = $("form"), st = $("fStatus");
  function fieldErr(input, errId, msg) { input.setAttribute("aria-invalid", msg ? "true" : "false"); $(errId).textContent = msg || ""; return !msg; }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    st.textContent = ""; st.className = "status";
    const nameV = $("fName").value.trim(), email = $("fEmail").value.trim(), date = $("fDate").value;
    const ok = [
      fieldErr($("fName"), "eName", nameV ? "" : t("fReq")),
      fieldErr($("fEmail"), "eEmail", !email ? t("fReq") : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "" : t("fBadEmail")),
      fieldErr($("fContents"), "eContents", box.length ? "" : t("fNeedBox")),
      fieldErr($("fDate"), "eDate", !date ? t("fReq") : date < tomorrow() ? t("fDatePast") : ""),
      fieldErr($("fConsent"), "eConsent", $("fConsent").checked ? "" : t("fNeedConsent")),
    ];
    if (ok.includes(false)) { (form.querySelector('[aria-invalid="true"]:not([readonly])') || $("pick").querySelector("button")).focus(); return; }
    const btn = $("fSend");
    btn.disabled = true; btn.textContent = t("fSending");
    try {
      const r = await fetch(`${DB.url}/rest/v1/orders`, {
        method: "POST",
        headers: { apikey: DB.key, Authorization: "Bearer " + DB.key, "Content-Profile": DB.schema, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ name: nameV, email, contents: box.slice(), total: sum(), method: form.elements.namedItem("method").value, pickup_date: date, gift_note: $("fGift").value.trim() || null, consent: true, lang: I.lang }),
      });
      if (!r.ok) throw new Error(r.status);
      form.reset(); box = []; renderBox(); st.textContent = t("fOk"); st.classList.add("ok");
    } catch (err) {
      st.textContent = t("fErr"); st.classList.add("bad");
    } finally { btn.disabled = false; btn.textContent = t("fSend"); }
  });
})();
