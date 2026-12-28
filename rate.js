// Star ratings (1 to 5) shared by both sites, stored in Supabase.
// Fill in the two values below; until then the stars stay hidden.
window.KRATE = window.KRATE || {
  url: "",   // e.g. https://abcdefgh.supabase.co
  key: ""    // the project's "anon public" key
};
(function () {
  const cfg = window.KRATE;
  if (!cfg.url || !cfg.key) return;
  const AR = document.documentElement.lang === "ar";
  const T = AR ? {
    rate: "قيّم هذه البطاقة", yours: "تقييمك", votes: n => n === 1 ? "تقييم واحد" : n === 2 ? "تقييمان" : `\u2066${n}\u2069 ${n <= 10 ? "تقييمات" : "تقييم"}`, none: "لا توجد تقييمات بعد، كن الأول",
    thanks: "شكرًا! تم حفظ تقييمك.", err: "تعذّر الحفظ، حاول مرة أخرى.", star: n => `${n} من 5 نجوم`, change: "يمكنك تغيير تقييمك في أي وقت."
  } : {
    rate: "Rate this card", yours: "Your rating", votes: n => n === 1 ? "1 rating" : `${n} ratings`, none: "No ratings yet, be the first",
    thanks: "Thanks! Your rating is saved.", err: "Couldn't save, please try again.", star: n => `${n} out of 5 stars`, change: "You can change your rating any time."
  };
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  let device = store.get("kl-device");
  if (!device) {
    device = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
    store.set("kl-device", device);
  }
  const rpc = (fn, body) => fetch(`${cfg.url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body || {})
  }).then(r => r.ok ? r.json() : Promise.reject(r.status));
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.3l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8z"/></svg>';
  const fmt = a => Number(a).toFixed(1);
  // read-only stars with partial fill
  const show = (avg, n, cls) => `<span class="rt-s ${cls || ""}" style="--p:${(avg / 5 * 100).toFixed(1)}%" aria-label="${T.star(fmt(avg))}">` +
    `<span class="rt-bg">${STAR.repeat(5)}</span><span class="rt-fg">${STAR.repeat(5)}</span></span>`;

  // --- home page: average under each card name
  function tiles(data) {
    document.querySelectorAll(".tk[data-id]").forEach(t => {
      const d = data[t.dataset.id], n = t.querySelector(".n");
      if (!n || t.querySelector(".rt-mini")) return;
      const el = document.createElement("div");
      el.className = "rt-mini";
      el.innerHTML = d && d.n ? `${show(d.avg, d.n)}<b>${fmt(d.avg)}</b><small>(${d.n})</small>` : "";
      n.after(el);
    });
  }

  // --- card page: interactive widget under the buttons
  const DIR = { "bybit-mastercard": "bybitmc" };
  const dir = location.pathname.split("/").filter(Boolean).pop() || "";
  const btn = document.querySelector("a.cflink");
  let card = null, box = null;
  if (btn) {
    card = DIR[dir] || (btn.getAttribute("href").match(/card=([a-z0-9]+)/) || [])[1];
    box = document.createElement("div");
    box.className = "rt-box";
    btn.after(box);
  }
  function widget(d) {
    if (!box) return;
    const mine = +store.get("kl-rate-" + card) || 0;
    box.innerHTML = `<div class="rt-avg">${d && d.n ? `${show(d.avg, d.n, "big")}<b>${fmt(d.avg)}</b><small>${T.votes(d.n)}</small>` : `<small>${T.none}</small>`}</div>
      <div class="rt-me"><span>${mine ? T.yours : T.rate}</span><div class="rt-pick" role="radiogroup" aria-label="${T.rate}">${[1, 2, 3, 4, 5].map(i =>
        `<button type="button" role="radio" aria-checked="${i === mine}" aria-label="${T.star(i)}" data-v="${i}" class="${i <= mine ? "on" : ""}">${STAR}</button>`).join("")}</div></div>
      <p class="rt-msg" aria-live="polite">${mine ? T.change : ""}</p>`;
    const btns = [...box.querySelectorAll(".rt-pick button")];
    const paint = v => btns.forEach(b => b.classList.toggle("on", +b.dataset.v <= v));
    btns.forEach(b => {
      b.addEventListener("mouseenter", () => paint(+b.dataset.v));
      b.addEventListener("mouseleave", () => paint(+store.get("kl-rate-" + card) || 0));
      b.addEventListener("click", () => {
        const v = +b.dataset.v;
        paint(v);
        rpc("rate_card", { p_card: card, p_stars: v, p_device: device }).then(res => {
          store.set("kl-rate-" + card, v);
          const r = Array.isArray(res) ? res[0] : res;
          widget(r && r.n ? r : d);
          box.querySelector(".rt-msg").textContent = T.thanks;
          box.classList.add("rt-pop"); setTimeout(() => box.classList.remove("rt-pop"), 600);
        }).catch(() => { box.querySelector(".rt-msg").textContent = T.err; });
      });
    });
  }

  rpc("card_ratings").then(rows => {
    const data = {};
    rows.forEach(r => data[r.card] = { avg: +r.avg, n: +r.n });
    if (document.getElementById("grid")) tiles(data);
    if (box) widget(data[card]);
  }).catch(() => { if (box) widget(null); });
})();
