/* Kochplaner – App-Logik (ohne Frameworks, Daten nur lokal im Browser) */
(function () {
  'use strict';
  const D = window.KP_DATA;
  const KEY = 'kochplaner-v1';
  const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const DAYS_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
  const WHO = ['er', 'sie'];
  const TYPE_LABEL = { fruehstueck: 'Frühstück', prep: 'Meal Prep Mittag', abend: 'Abendessen', snack: 'Snack' };
  const SLOT_LABEL = { b: 'Frühstück', l: 'Mittag', d: 'Abend', s: 'Snacks' };
  const TAG_LABEL = { veg: '🌱 vegetarisch', fisch: '🐟 Fisch', schwein: '🐷 Schwein' };
  const DEV_LABEL = { TM: 'Thermomix', AF: 'Airfryer', Ofen: 'Ofen' };
  const LIMITS = { fruehstueck: [0, 3], prep: [0, 4], abend: [0, 7] };
  const CARBS = ['nudeln_vk', 'naturreis', 'kartoffel', 'quinoa', 'bulgur', 'vollkornbrot', 'wraps', 'suesskartoffel'];

  /* ---------------- Zustand ---------------- */
  const defaults = () => ({
    v: 1,
    profiles: {
      er: { name: 'Person 1', kcal: 2400, p: 150, f: 75, kh: 280, calc: { sex: 'm', age: 35, height: 180, weight: 80, act: 1.55, goal: -200 } },
      sie: { name: 'Person 2', kcal: 1600, p: 100, f: 55, kh: 170, calc: { sex: 'w', age: 30, height: 165, weight: 62, act: 1.4, goal: -350 } },
    },
    budget: 150,
    oneShop: false,
    fav: {}, rate: {}, notes: {},
    custom: { recipes: [], ingredients: {} },
    sel: { fruehstueck: [], prep: [], abend: [] },
    qty: {},
    plan: null,
    history: [],
  });
  let S = load();
  normalizePlan(S.plan);
  applySetupLink();
  const ui = { tab: 'woche', view: null, who: 'beide', day: todayIdx(), q: '', filter: 'alle', wfilter: 'alle', sheet: null, editId: null, toast: null };

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const s = JSON.parse(raw); return Object.assign(defaults(), s); }
    } catch (e) { /* ignorieren */ }
    return defaults();
  }
  // Einrichtungs-Link: #setup=<base64-JSON> – der Teil nach # wird nie an den Server gesendet
  function applySetupLink() {
    const m = location.hash.match(/^#setup=(.+)$/); if (!m) return;
    try {
      const cfg = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(m[1])))));
      for (const w of ['er', 'sie']) if (cfg[w]) { const c = cfg[w]; S.profiles[w] = Object.assign(S.profiles[w], c, { calc: Object.assign({}, S.profiles[w].calc, c.calc || {}) }); }
      if (cfg.budget) S.budget = cfg.budget;
      S.setupDone = true; save();
      history.replaceState(null, '', location.pathname + location.search);
      setTimeout(() => toast('Profile eingerichtet ✓'), 50);
    } catch (e) { /* ungültiger Link */ }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Speichern nicht möglich – bitte Backup exportieren.'); }
  }

  /* ---------------- Daten-Helfer ---------------- */
  const ING = () => Object.assign({}, D.ING, S.custom.ingredients);
  let _rcache = null;
  function RECIPES() {
    if (!_rcache) { _rcache = D.RECIPES.concat(S.custom.recipes); }
    return _rcache;
  }
  function recipe(id) { return RECIPES().find(r => r.id === id); }
  function invalidate() { _rcache = null; _ncache = {}; _needCache = {}; }
  const nm = w => S.profiles[w].name;

  let _ncache = {};
  function nut(r, w) {
    if (!r) return { k: 0, p: 0, f: 0, kh: 0 };
    const key = r.id + w;
    if (_ncache[key]) return _ncache[key];
    const ing = ING(); const t = { k: 0, p: 0, f: 0, kh: 0 };
    for (const [id, a, b] of r.ing) {
      const i = ing[id]; if (!i) continue;
      const m = w === 'er' ? a : b; const fac = i.u === 'stk' ? m : m / 100;
      t.k += i.k * fac; t.p += i.p * fac; t.f += i.f * fac; t.kh += i.kh * fac;
    }
    return (_ncache[key] = t);
  }
  const addN = (a, b) => ({ k: a.k + b.k, p: a.p + b.p, f: a.f + b.f, kh: a.kh + b.kh });
  const zeroN = () => ({ k: 0, p: 0, f: 0, kh: 0 });

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  const r0 = n => Math.round(n);
  const fmt = n => r0(n).toLocaleString('de-DE');
  const eur = n => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  function amt(m, u) {
    if (u === 'stk') return (Math.round(m * 10) / 10).toLocaleString('de-DE') + ' Stk';
    const un = u === 'ml' ? 'ml' : 'g';
    if (m >= 1000) return (Math.round(m / 100) / 10).toLocaleString('de-DE') + (un === 'ml' ? ' l' : ' kg');
    const v = m > 50 ? Math.round(m / 5) * 5 : Math.round(m);
    return v + ' ' + un;
  }
  function todayIdx() { const d = new Date().getDay(); return (d + 6) % 7; }
  function nextMonday(offsetWeeks) {
    const d = new Date(); d.setHours(12, 0, 0, 0);
    const day = d.getDay(); const add = day === 1 ? 0 : (8 - day) % 7;
    d.setDate(d.getDate() + add + 7 * (offsetWeeks || 0));
    return d.toISOString().slice(0, 10);
  }
  function dateOf(start, i) { const d = new Date(start + 'T12:00:00'); d.setDate(d.getDate() + i); return d; }
  const dm = d => d.getDate() + '.' + (d.getMonth() + 1) + '.';

  /* ---------------- Planung ---------------- */
  // Hälfte 1: Einkauf Samstag (So-Prep, Mo–Di Abend), Hälfte 2: Einkauf Mittwoch
  const halfOf = (slot, day) => (slot === 'd' ? (day <= 1 ? 1 : 2) : (day <= 2 ? 1 : 2));
  const SHOP_DAY = { 1: -2, 2: 2 };

  let _needCache = {};
  function recipeNeed(id) {
    if (_needCache[id]) return _needCache[id];
    const r = recipe(id); const m = {};
    if (r) for (const [iid, a, b] of r.ing) m[iid] = (m[iid] || 0) + (a || 0) + (b || 0);
    return (_needCache[id] = m);
  }
  function recipeNeedFor(id, w) {
    const r = recipe(id); const m = {};
    if (r) for (const [iid, a, b] of r.ing) { const v = w === 'er' ? a : b; if (v) m[iid] = (m[iid] || 0) + v; }
    return m;
  }

  // Einkauf berechnen aus Bedarf je Hälfte
  // cost = an der Kasse, used = Wert des Verbrauchten, waste = voraussichtlich verdorbene Reste
  const wasteFactor = i => (i.v || i.fz || i.sh >= 30 ? 0 : i.sh >= 14 ? 0.25 : 1);
  function purchase(n1, n2, oneShop) {
    const ing = ING(); const ids = new Set([...Object.keys(n1), ...Object.keys(n2)]);
    const out = []; let cost = 0, waste = 0, used = 0;
    for (const id of ids) {
      const i = ing[id]; if (!i) continue;
      const a = n1[id] || 0, b = n2[id] || 0;
      if (i.v) { out.push({ id, i, vorrat: true, need: a + b }); continue; }
      let p1 = 0, p2 = 0, w = 0;
      if (oneShop || i.sh >= 10 || i.fz) {
        p1 = Math.ceil((a + b) / i.pk - 1e-9);
        if (a === 0 && !oneShop) { p2 = p1; p1 = 0; }
        w = ((p1 + p2) * i.pk - a - b) / i.pk * i.pr * wasteFactor(i);
      } else if (i.sh >= 5) {
        p1 = Math.ceil(a / i.pk - 1e-9);
        const rest = Math.max(0, b - (p1 * i.pk - a));
        p2 = Math.ceil(rest / i.pk - 1e-9);
        w = ((p1 + p2) * i.pk - a - b) / i.pk * i.pr * wasteFactor(i);
      } else {
        p1 = Math.ceil(a / i.pk - 1e-9); p2 = Math.ceil(b / i.pk - 1e-9);
        w = ((p1 * i.pk - a) + (p2 * i.pk - b)) / i.pk * i.pr * wasteFactor(i);
      }
      const left = (p1 + p2) * i.pk - a - b; const c = (p1 + p2) * i.pr;
      cost += c; waste += w; used += (a + b) / i.pk * i.pr;
      out.push({ id, i, need: a + b, n1: a, n2: b, p1, p2, left, cost: c, waste: w });
    }
    return { items: out, cost, waste, used, week: used + waste };
  }

  // Einkaufshälfte: gekauft wird für den Tag, an dem gekocht wird
  const lunchHalf = (plan, d) => (d >= 5 ? 2 : (plan.lCook ? plan.lCook[d] : (d <= 2 ? 1 : 2)));
  const dinnerHalf = (plan, d) => halfOf('d', plan.dCook ? plan.dCook[d] : d);
  function halfNeeds(plan, withSnacks) {
    const n = { 1: {}, 2: {} };
    const add = (h, m) => { for (const k in m) n[h][k] = (n[h][k] || 0) + m[k]; };
    for (let d = 0; d < 7; d++) {
      if (plan.b[d]) add(halfOf('b', d), recipeNeed(plan.b[d]));
      if (plan.l[d]) add(lunchHalf(plan, d), recipeNeed(plan.l[d]));
      if (plan.d[d]) add(dinnerHalf(plan, d), recipeNeed(plan.d[d]));
      if (withSnacks && plan.sn) for (const w of WHO) for (const id of (plan.sn[w][d] || [])) add(halfOf('b', d), recipeNeedFor(id, w));
    }
    return n;
  }
  function normalizePlan(p) {
    if (!p) return p;
    if (!p.dCook) p.dCook = [0, 1, 2, 3, 4, 5, 6];
    if (!p.lCook) p.lCook = [1, 1, 1, 2, 2];
    return p;
  }

  function breakfastDays(B) {
    if (!B.length) return Array(7).fill(null);
    const a = B[0], b = B[1 % B.length], c = B.length > 2 ? B[2] : b;
    return [a, a, a, b, b, c, c];
  }
  const qtyOf = id => (S.qty && S.qty[id]) || 0; // 0 = automatisch
  const isFrz = id => { const r = recipe(id); return !!(r && r.frz); };

  // Mittag Mo–Fr. Ohne Mengenangabe: abwechselnd (bewährtes Muster). Mit Mengenangabe: Gericht für X Mittage am Stück.
  function lunchPatterns(P) {
    P = P.slice(0, 4);
    const empty = { l: [null, null, null, null, null, null, null], lCook: [1, 1, 1, 2, 2] };
    if (!P.length) return [empty];
    const res = []; const seen = new Set();
    const explicit = P.some(id => qtyOf(id) > 0);
    if (!explicit) {
      const pat = p => {
        if (p.length === 1) return [p[0], p[0], p[0], p[0], p[0]];
        if (p.length === 2) return [p[0], p[0], p[0], p[1], p[1]];
        if (p.length === 3) return [p[0], p[1], p[0], p[2], p[2]];
        return [p[0], p[1], p[0], p[2], p[3]];
      };
      for (const p of permute(P)) { const l = pat(p); const k = l.join(); if (!seen.has(k)) { seen.add(k); res.push({ l: l.concat([null, null]), lCook: [1, 1, 1, 2, 2] }); } }
      return res;
    }
    // Tage verteilen: feste Mengen zuerst, Rest gleichmäßig auf "automatisch"
    const autoIds = P.filter(id => !qtyOf(id));
    let rest = Math.max(0, 5 - P.reduce((s, id) => s + qtyOf(id), 0));
    const cnt = {};
    P.forEach(id => { if (qtyOf(id)) cnt[id] = qtyOf(id); });
    autoIds.forEach((id, i) => { const share = Math.max(1, Math.round(rest / (autoIds.length - i))); cnt[id] = share; rest -= share; });
    for (const p of permute(P)) {
      const l = []; const lCook = [];
      for (const id of p) {
        const start = l.length;
        for (let k = 0; k < cnt[id] && l.length < 5; k++) {
          const day = l.length; l.push(id);
          // Gekocht wird am Sonntag; was nach Mittwoch gegessen wird: einfrieren (❄️) oder Mittwoch frisch nachkochen
          lCook.push(day <= 2 ? 1 : (start <= 2 && isFrz(id) ? 1 : 2));
        }
      }
      while (l.length < 5) { l.push(null); lCook.push(2); }
      const k = l.join() + lCook.join();
      if (!seen.has(k)) { seen.add(k); res.push({ l: l.concat([null, null]), lCook }); }
    }
    return res;
  }
  function permute(arr) {
    if (arr.length <= 1) return [arr.slice()];
    const out = [];
    arr.forEach((x, i) => { for (const p of permute(arr.slice(0, i).concat(arr.slice(i + 1)))) out.push([x].concat(p)); });
    return out;
  }
  // Abendessen: Gerichte mit Menge > 1 werden einmal gekocht und an den Folgetagen als Rest gegessen
  function dinnerPatterns(A) {
    let blocks = A.slice(0, 7).map(id => ({ id, q: Math.min(3, Math.max(1, qtyOf(id) || 1)) }));
    let total = blocks.reduce((s, b) => s + b.q, 0);
    for (let i = blocks.length - 1; total > 7 && i >= 0; i--) while (blocks[i].q > 1 && total > 7) { blocks[i].q--; total--; }
    blocks = blocks.slice(0, 7); total = blocks.reduce((s, b) => s + b.q, 0);
    while (total < 7) { blocks.push({ id: null, q: 1 }); total++; }
    const res = []; const seen = new Set();
    (function rec(cur, rest) {
      if (!rest.length) {
        const d = [], dCook = [];
        for (const b of cur) { const c = d.length; for (let k = 0; k < b.q && d.length < 7; k++) { d.push(b.id); dCook.push(b.id ? c : d.length - 1); } }
        const key = d.join('|') + dCook.join();
        if (!seen.has(key)) { seen.add(key); res.push({ d, dCook }); }
        return;
      }
      const used = new Set();
      for (let i = 0; i < rest.length; i++) {
        const key = (rest[i].id || '∅') + rest[i].q; if (used.has(key)) continue; used.add(key);
        cur.push(rest[i]); rec(cur, rest.slice(0, i).concat(rest.slice(i + 1))); cur.pop();
      }
    })([], blocks);
    return res;
  }
  function mainCarb(id) {
    const r = recipe(id); if (!r) return null; let best = null, m = 0;
    for (const [iid, a, b] of r.ing) if (CARBS.includes(iid) && a + b > m) { m = a + b; best = iid; }
    return best;
  }
  const nonVeg = r => r && (r.tags || []).find(t => t !== 'veg');

  function withWeekendLunch(l, d, dCook) {
    const x = l.slice();
    x[5] = dCook[4] === 4 && dCook[5] === 5 ? d[4] || null : null;
    x[6] = dCook[5] === 5 && dCook[6] === 6 ? d[5] || null : null;
    return x;
  }

  function scorePlan(b, L, li, D, wasteMemo, info) {
    const { l, lCook } = L; const { d, dCook } = D;
    const h1 = []; for (let i = 0; i < 7; i++) if (d[i] && halfOf('d', dCook[i]) === 1) h1.push(d[i]);
    const wl = l[0] || l[3] ? withWeekendLunch(l, d, dCook) : l;
    const key = li + '|' + h1.sort().join() + '|' + [wl[5], wl[6]].sort().join();
    let waste = wasteMemo[key];
    if (waste === undefined) {
      const n = halfNeeds({ b, l: wl, lCook, d, dCook }, false); waste = wasteMemo[key] = purchase(n[1], n[2], S.oneShop).waste;
    }
    let s = waste;
    for (let i = 0; i < 5; i++) if (l[i] && lCook[i] === 1 && i >= 3) s += isFrz(l[i]) ? 0.2 : 3; // Prep-Haltbarkeit
    for (let i = 0; i < 7; i++) {
      const id = d[i];
      if (!id) { if (i < 4) s += 0.6; else if (i < 6) s += 0.4; continue; }
      const r = info[id]; const rest = dCook[i] !== i;
      if (!rest) {
        const age = S.oneShop ? i + 2 : i - SHOP_DAY[halfOf('d', i)];
        if (age > r.minSh) s += 3;
        if (i === 2 && r.time > 25) s += 0.8; // Mittwoch = Prep-Tag
        if (i < 4 && r.time >= 35) s += 0.3;
        if ((i === 4 || i === 5) && r.time >= 35) s += 0.2;
      } else if (i === 2) s -= 0.3; // Reste am Prep-Tag sind praktisch
      const prevId = d[i - 1];
      const prev = prevId && prevId !== id && info[prevId];
      if (prev && prev.nv && prev.nv === r.nv) s += 1.5;
      const lr = l[i] && info[l[i]];
      if (lr && lr.nv && lr.nv === r.nv) s += 1;
      if (lr && lr.carb && lr.carb === r.carb) s += 0.4;
    }
    return s;
  }

  function buildPlan(sel, start) {
    const b = breakfastDays(sel.fruehstueck);
    const Ls = lunchPatterns(sel.prep);
    const Ds = dinnerPatterns(sel.abend);
    const ing = ING(); const info = {};
    for (const r of RECIPES()) {
      if (r.t === 'snack') continue;
      let minSh = 99; for (const [iid] of r.ing) { const x = ing[iid]; if (x && !x.fz && x.sh < minSh) minSh = x.sh; }
      info[r.id] = { nv: nonVeg(r), carb: mainCarb(r.id), time: r.time, minSh };
    }
    const memo = {}; let best = null, bestS = Infinity;
    Ls.forEach((L, li) => { for (const D of Ds) {
      const s = scorePlan(b, L, li, D, memo, info);
      if (s < bestS - 1e-9) { bestS = s; best = { L, D }; }
    } });
    const plan = { start, b, l: sel.prep.length ? withWeekendLunch(best.L.l, best.D.d, best.D.dCook) : best.L.l, lCook: best.L.lCook, d: best.D.d, dCook: best.D.dCook, sn: null, eaten: {}, checked: {}, created: Date.now() };
    assignSnacks(plan);
    return plan;
  }

  function assignSnacks(plan) {
    const snacks = RECIPES().filter(r => r.t === 'snack');
    const share = { b: 0.24, l: 0.31, d: 0.32 };
    plan.sn = { er: [], sie: [] };
    for (const w of WHO) {
      const T = S.profiles[w]; const opts = snacks.filter(r => !r.nur || r.nur === w).filter(r => !isDisliked(r.id, w));
      const ingAll = ING();
      const price = r => r.ing.reduce((acc, [iid, x, y]) => { const i = ingAll[iid]; return acc + (i ? (w === 'er' ? x : y) / i.pk * i.pr : 0); }, 0);
      const combos = [[]]; opts.forEach((a, i) => { combos.push([a]); opts.slice(i + 1).forEach(b => combos.push([a, b])); });
      let prev = [];
      for (let d = 0; d < 7; d++) {
        let base = zeroN();
        for (const s of ['b', 'l', 'd']) {
          const r = recipe(plan[s][d]);
          base = r ? addN(base, nut(r, w)) : addN(base, { k: T.kcal * share[s], p: T.p * share[s], f: 0, kh: 0 });
        }
        let best = [], bs = Infinity;
        for (const c of combos) {
          const n = c.reduce((acc, r) => addN(acc, nut(r, w)), base);
          let e = Math.abs(n.k - T.kcal) / T.kcal * 1.0 + Math.max(0, T.p - n.p) / T.p * 1.3 + Math.max(0, n.p - T.p * 1.2) / T.p * 0.8;
          e += c.reduce((acc, r) => acc + price(r), 0) * 0.05;
          e += c.filter(r => prev.includes(r.id)).length * 0.03 + c.length * 0.01;
          if (S.fav[c[0] && c[0].id]) e -= 0.01;
          if (e < bs) { bs = e; best = c; }
        }
        plan.sn[w][d] = best.map(r => r.id); prev = plan.sn[w][d];
      }
    }
  }

  function dayNut(plan, d, w, onlyEaten) {
    let t = zeroN();
    for (const s of ['b', 'l', 'd']) {
      const r = recipe(plan[s][d]); if (!r) continue;
      if (onlyEaten && !plan.eaten[`${d}-${s}-${w}`]) continue;
      t = addN(t, nut(r, w));
    }
    for (const id of (plan.sn[w][d] || [])) { if (onlyEaten && !plan.eaten[`${d}-s-${w}`]) continue; t = addN(t, nut(recipe(id), w)); }
    return t;
  }

  function shopping(plan) {
    const n = halfNeeds(plan, true);
    const res = purchase(n[1], n[2], S.oneShop);
    const vorratText = new Set();
    for (const s of ['b', 'l', 'd']) for (const id of plan[s]) { const r = recipe(id); if (r && r.vorrat) r.vorrat.split(',').map(x => x.trim()).filter(Boolean).forEach(x => vorratText.add(x)); }
    return Object.assign(res, { vorratText: [...vorratText].sort((a, b) => a.localeCompare(b, 'de')) });
  }

  function planIds(plan) {
    const s = new Set(); for (const k of ['b', 'l', 'd']) plan[k].forEach(x => x && s.add(x)); return s;
  }
  function leftovers(plan, shop) {
    const used = planIds(plan); const out = [];
    for (const it of shop.items) {
      if (it.vorrat || it.i.sh >= 30 || it.left < it.i.pk * 0.2 || it.left < 30) continue;
      const sugg = RECIPES().filter(r => r.t !== 'snack' && !used.has(r.id) && r.ing.some(x => x[0] === it.id)).slice(0, 3);
      out.push({ it, sugg });
    }
    return out.sort((a, b) => b.it.waste - a.it.waste);
  }

  /* ---------------- Bewertungen ---------------- */
  const rateOf = (id, w) => (S.rate[id] && S.rate[id][w]) || 0;
  const isDisliked = (id, w) => rateOf(id, w) < 0;
  function prefScore(id) { return (S.fav[id] ? 3 : 0) + rateOf(id, 'er') + rateOf(id, 'sie') - (isDisliked(id, 'er') || isDisliked(id, 'sie') ? 8 : 0); }

  function autoSelect() {
    const last = new Set((S.history[S.history.length - 1] || {}).ids || []);
    const pick = (type, n, maxNonVeg) => {
      const pool = RECIPES().filter(r => r.t === type).map(r => ({ r, s: prefScore(r.id) + Math.random() * 2.2 - (last.has(r.id) ? 2 : 0) })).sort((a, b) => b.s - a.s);
      const out = []; let nv = 0; const kinds = {};
      for (const { r } of pool) {
        if (out.length >= n) break;
        const t = nonVeg(r);
        if (t) { if (nv >= maxNonVeg || kinds[t]) continue; nv++; kinds[t] = 1; }
        out.push(r.id);
      }
      return out;
    };
    S.sel = { fruehstueck: pick('fruehstueck', 2, 0), prep: pick('prep', 4, 1), abend: pick('abend', 6, 2) };
    save();
  }

  /* ---------------- Rendering ---------------- */
  const app = document.getElementById('app');
  const sheetEl = document.getElementById('sheet');

  function render() {
    const p = S.plan;
    const range = p ? `${dm(dateOf(p.start, 0))} – ${dm(dateOf(p.start, 6))}` : 'Noch kein Plan';
    let body = '';
    if (ui.view === 'wizard') body = vWizard();
    else if (ui.view === 'settings') body = vSettings();
    else if (ui.view === 'edit') body = vEdit();
    else body = ({ woche: vWoche, prep: vPrep, einkauf: vEinkauf, rezepte: vRezepte })[ui.tab]();
    const sub = ui.view === 'wizard' ? 'Gerichte auswählen' : ui.view === 'settings' ? 'Einstellungen' : ui.view === 'edit' ? 'Rezept bearbeiten' : range;
    app.innerHTML = `
      <header class="top">
        ${ui.view ? `<button class="iconbtn" data-a="back" aria-label="Zurück">${ICON.back}</button>` : `<div class="logo">🥗</div>`}
        <div class="ttl"><h1>Kochplaner</h1><div class="sub">${esc(sub)}</div></div>
        ${ui.view ? '<span class="iconbtn ph"></span>' : `<button class="iconbtn" data-a="settings" aria-label="Einstellungen">${ICON.gear}</button>`}
      </header>
      <main>${body}</main>
      ${ui.view ? '' : nav()}
      ${ui.toast ? `<div class="toast">${esc(ui.toast)}</div>` : ''}`;
  }

  function nav() {
    const t = [['woche', 'Woche', ICON.cal], ['prep', 'Prep', ICON.box], ['einkauf', 'Einkauf', ICON.cart], ['rezepte', 'Rezepte', ICON.book]];
    return `<nav class="tabs">${t.map(([k, l, i]) => `<button class="${ui.tab === k ? 'on' : ''}" data-a="tab" data-k="${k}">${i}<span>${l}</span></button>`).join('')}</nav>`;
  }

  function bar(label, v, target, cls, overOk) {
    const pct = target ? Math.min(130, (v / target) * 100) : 0;
    const st = pct > (overOk ? 135 : 112) ? 'over' : pct >= 88 ? 'ok' : 'under';
    return `<div class="bar ${cls || ''}"><div class="bl"><span>${label}</span><span><b>${fmt(v)}</b> / ${fmt(target)}</span></div><div class="track"><div class="fill ${st}" style="width:${Math.min(100, pct)}%"></div></div></div>`;
  }

  /* ----- Woche ----- */
  function vWoche() {
    const p = S.plan;
    if (!p) return `
      <section class="empty">
        <div class="big">🗓️</div>
        <h2>Plane eure erste Woche</h2>
        <p>Sucht euch Gerichte aus – die App ordnet sie so an, dass ihr möglichst wenig wegwerft, den Einkauf bündelt und eure Nährwerte trefft.</p>
        <button class="btn primary" data-a="wizard">Woche planen</button>
        ${S.setupDone ? '' : '<p class="small">Tipp: Zuerst unter ⚙️ eure Namen und Zielwerte eintragen.</p>'}
      </section>`;
    const d = ui.day;
    const whoSeg = `<div class="seg">${[['beide', 'Beide'], ['er', nm('er')], ['sie', nm('sie')]].map(([k, l]) => `<button class="${ui.who === k ? 'on' : ''}" data-a="who" data-k="${k}">${esc(l)}</button>`).join('')}</div>`;
    const days = `<div class="days">${DAYS.map((n, i) => {
      const dt = dateOf(p.start, i); const prepDay = i === 2 ? '<i class="dot" title="Prep-Tag"></i>' : '';
      return `<button class="${i === d ? 'on' : ''}" data-a="day" data-k="${i}"><span>${n}</span><b>${dt.getDate()}</b>${prepDay}</button>`;
    }).join('')}</div>`;
    const whos = ui.who === 'beide' ? WHO : [ui.who];
    const totals = whos.map(w => {
      const T = S.profiles[w]; const n = dayNut(p, d, w); const e = dayNut(p, d, w, true);
      return `<div class="card tot ${w}"><div class="row"><h3>${esc(nm(w))}</h3><span class="muted">gegessen ${fmt(e.k)} kcal</span></div>
        ${bar('kcal', n.k, T.kcal)}<div class="macros">${bar('Eiweiß', n.p, T.p, 'sm', true)}${bar('Fett', n.f, T.f, 'sm')}${bar('KH', n.kh, T.kh, 'sm')}</div></div>`;
    }).join('');
    const notes = [];
    const miPrep = [3, 4].some(i => p.l[i] && p.lCook[i] === 2) || (p.b[3] && p.b[3] !== null);
    if (d === 2 && miPrep) notes.push('🔪 Heute ist <b>Prep-Tag</b> – Ablauf unter „Prep“.');
    if (d === 6) notes.push('🔪 Heute Abend oder morgen früh: <b>Prep für die neue Woche</b> (falls schon geplant).');
    if (d === 1 && !S.oneShop) notes.push('🛒 Morgen ist <b>Einkauf 2</b> – Liste unter „Einkauf“.');
    const restDays = p.d[d] ? [1, 2].map(k => d + k).filter(i => i < 7 && p.d[i] === p.d[d] && p.dCook[i] === d) : [];
    if (p.d[d] && p.dCook[d] === d && restDays.length) notes.push(`🍲 Abendessen heute für <b>${restDays.length + 1} Abende</b> kochen – Rest gibt es ${restDays.map(i => DAYS_LONG[i]).join(' und ')}.`);
    const frozen = [3, 4].filter(i => p.l[i] && p.lCook[i] === 1);
    if (d === 2 && frozen.includes(3)) notes.push('❄️ Heute Abend die Portion für Donnerstag aus dem Gefrierfach in den Kühlschrank legen.');
    if (d === 3 && frozen.includes(4)) notes.push('❄️ Heute Abend die Portion für Freitag aus dem Gefrierfach in den Kühlschrank legen.');
    if ((d === 4 || d === 5) && p.d[d] && p.l[d + 1] === p.d[d]) notes.push('🍲 Abendessen heute <b>doppelt kochen</b> – der Rest ist morgen euer Mittagessen.');
    const rows = ['b', 'l', 'd'].map(s => slotRow(p, d, s, whos)).join('') + snackRow(p, d, whos);
    return `${whoSeg}${days}
      <h2 class="dayh">${DAYS_LONG[d]}, ${dm(dateOf(p.start, d))}</h2>
      ${notes.map(n => `<div class="hint">${n}</div>`).join('')}
      <div class="meals">${rows}</div>
      <div class="tots">${totals}</div>
      <div class="actions"><button class="btn" data-a="wizard">Neue Woche planen</button></div>`;
  }

  function slotRow(p, d, s, whos) {
    const r = recipe(p[s][d]);
    if (!r) return `<div class="meal emptyslot"><div class="ml">${SLOT_LABEL[s]}</div><div class="mb"><span class="muted">${s === 'l' && d >= 5 ? 'Wochenende – flexibel' : 'frei / auswärts'}</span></div><button class="chip" data-a="swap" data-d="${d}" data-s="${s}">+ Gericht</button></div>`;
    const leftover = s === 'l' && d >= 5 && p.l[d] === p.d[d - 1];
    const dRest = s === 'd' && p.dCook[d] !== d;
    const lTag = s === 'l' && d < 5 ? (p.lCook[d] === 1 ? (d >= 3 ? 'Prep So · ❄️ aufgetaut' : 'Prep So') : 'Prep Mi') : '';
    const prepped = leftover ? '<span class="tag prep">Rest von gestern</span>' : dRest ? `<span class="tag prep">Rest vom ${DAYS[p.dCook[d]]} · aufwärmen</span>` : (s === 'l' && d < 5) || s === 'b' ? `<span class="tag prep">${s === 'b' ? (d <= 2 ? 'vom So-Prep' : 'vom Mi-Prep') : lTag}</span>` : '';
    const k = whos.map(w => `<span class="kc ${w}">${fmt(nut(r, w).k)}</span>`).join('');
    const checks = whos.map(w => { const on = p.eaten[`${d}-${s}-${w}`]; return `<button class="eat ${w} ${on ? 'on' : ''}" data-a="eat" data-d="${d}" data-s="${s}" data-w="${w}" aria-label="gegessen ${esc(nm(w))}">${on ? '✓' : ''}</button>`; }).join('');
    return `<div class="meal"><div class="ml">${SLOT_LABEL[s]}</div>
      <button class="mb" data-a="open" data-id="${r.id}" data-d="${d}" data-s="${s}"><span class="em">${r.e || '🍽️'}</span><span class="mn">${esc(r.n)} ${prepped}</span><span class="kcs">${k}<small>kcal</small></span></button>
      <div class="checks">${checks}</div></div>`;
  }
  function snackRow(p, d, whos) {
    const parts = whos.map(w => {
      const ids = p.sn[w][d] || []; const n = ids.reduce((a, id) => addN(a, nut(recipe(id), w)), zeroN());
      const on = p.eaten[`${d}-s-${w}`];
      return `<div class="snk ${w}"><span class="who">${esc(nm(w))}</span><span class="sn">${ids.length ? ids.map(id => { const r = recipe(id); return `<button class="link" data-a="open" data-id="${id}">${r.e} ${esc(r.n)}</button>`; }).join(' · ') : '<span class="muted">kein Snack nötig</span>'}</span><span class="kc ${w}">${fmt(n.k)}</span><button class="eat ${w} ${on ? 'on' : ''}" data-a="eat" data-d="${d}" data-s="s" data-w="${w}">${on ? '✓' : ''}</button></div>`;
    }).join('');
    return `<div class="meal snacks"><div class="ml">Snacks</div>${parts}</div>`;
  }

  /* ----- Wizard ----- */
  function vWizard() {
    const sec = (type, title, hint) => {
      const [mn, mx] = LIMITS[type]; const sel = S.sel[type];
      let list = RECIPES().filter(r => r.t === type);
      if (ui.wfilter === 'fav') list = list.filter(r => S.fav[r.id]);
      if (['veg', 'fisch', 'schwein'].includes(ui.wfilter)) list = list.filter(r => (r.tags || []).includes(ui.wfilter));
      list.sort((a, b) => prefScore(b.id) - prefScore(a.id));
      const cnt = `<span class="cnt ${sel.length ? 'ok' : ''}">${sel.length ? sel.length + ' gewählt' : 'optional'}${type === 'abend' && sel.length ? ' · ' + dinnerDays() + ' von 7 Abenden' : ''}${type === 'prep' && sel.length ? ' · ' + lunchDaysCount() + ' von 5 Mittagen' : ''}</span>`;
      return `<section class="wsec"><div class="row"><h2>${title}</h2>${cnt}</div><p class="muted small">${hint}</p>
        <div class="cards">${list.map(r => card(r, sel.includes(r.id))).join('') || '<p class="muted">Keine Treffer für diesen Filter.</p>'}</div></section>`;
    };
    const chips = [['alle', 'Alle'], ['fav', '❤️ Favoriten'], ['veg', '🌱 Veggie'], ['fisch', '🐟 Fisch'], ['schwein', '🐷 Schwein']];
    const ok = ['fruehstueck', 'prep', 'abend'].some(t => S.sel[t].length > 0);
    const startOpts = [0, 1].map(o => { const s = nextMonday(o); return `<option value="${s}" ${(ui.start || nextMonday(0)) === s ? 'selected' : ''}>ab Mo ${dm(dateOf(s, 0))}</option>`; }).join('');
    return `
      <div class="hint">Tippe an, worauf ihr Lust habt. Die App sortiert danach die Tage, bündelt den Einkauf und rechnet die Portionen für euch beide.</div>
      <div class="row wrap gap"><button class="btn sm" data-a="auto">✨ Vorschlag machen</button><button class="btn sm ghost" data-a="clearsel">Auswahl leeren</button>
      <label class="selwrap">Woche <select data-in="start">${startOpts}</select></label></div>
      <div class="chips">${chips.map(([k, l]) => `<button class="chip ${ui.wfilter === k ? 'on' : ''}" data-a="wfilter" data-k="${k}">${l}</button>`).join('')}</div>
      <div class="hint">Alles ist optional – plant z. B. nur die Abendessen. <b>Weniger kochen:</b> Bei ausgewählten Gerichten einstellen, für wie viele Tage ihr es esst.</div>
      ${sec('fruehstueck', '☀️ Frühstück', 'Bis zu 3 Varianten. Wird So & Mi vorbereitet (Mo–Mi / Do–So).')}
      ${sec('prep', '🥡 Meal Prep Mittag', '„Auto“ verteilt die Gerichte auf So (Mo–Mi) und Mi (Do & Fr). Mit „5 Tage“ kochst du ein Gericht nur einmal für die ganze Woche – einfrierbare ❄️ halten bis Freitag, sonst wird Mittwoch frisch nachgekocht.')}
      ${sec('abend', '🌙 Abendessen', 'Mit „2×“ oder „3×“ einmal kochen und an den Folgetagen die Reste essen. Freie Tage = auswärts / flexibel.')}
      <div class="sticky"><button class="btn primary block" data-a="build" ${ok ? '' : 'disabled'}>${ok ? 'Woche erstellen' : 'Mindestens ein Gericht wählen'}</button></div>`;
  }
  function dinnerDays() { return S.sel.abend.reduce((s, id) => s + Math.min(3, qtyOf(id) || 1), 0); }
  function lunchDaysCount() {
    const P = S.sel.prep; if (!P.some(id => qtyOf(id))) return P.length ? 5 : 0;
    const fixed = P.reduce((s, id) => s + qtyOf(id), 0); const autos = P.filter(id => !qtyOf(id)).length;
    return Math.min(5, fixed + (autos ? Math.max(autos, 5 - fixed) : 0));
  }
  function qtyRow(r) {
    const opts = r.t === 'abend' ? [[1, '1 Abend'], [2, '2×'], [3, '3×']] : r.t === 'prep' ? [[0, 'Auto'], [1, '1 Tag'], [2, '2 Tage'], [3, '3 Tage'], [5, '5 Tage']] : null;
    if (!opts) return '';
    const cur = r.t === 'abend' ? (qtyOf(r.id) || 1) : qtyOf(r.id);
    return `<div class="qty">${r.t === 'abend' ? 'Kochen für' : 'Mittage'}: ${opts.map(([v, l]) => `<button class="chip sm ${cur === v ? 'on' : ''}" data-a="qty" data-id="${r.id}" data-v="${v}">${l}</button>`).join('')}</div>`;
  }
  function card(r, on) {
    const ne = nut(r, 'er'), ns = nut(r, 'sie');
    const tags = (r.tags || []).map(t => TAG_LABEL[t] ? TAG_LABEL[t].split(' ')[0] : '').join('');
    const extra = r.ing.some(x => x[2] === 0 && x[1] > 0 && ['haehnchen', 'schweinefilet'].includes(x[0])) ? '<span class="tag">+ Hähnchen für dich</span>' : '';
    const bad = WHO.filter(w => isDisliked(r.id, w)).map(w => `<span class="tag bad">👎 ${esc(nm(w))}</span>`).join('');
    return `<div class="rc ${on ? 'on' : ''}">
      <button class="rcmain" data-a="toggle" data-id="${r.id}">
        <span class="em">${r.e || '🍽️'}</span>
        <span class="rt"><b>${esc(r.n)}</b><span class="meta">${tags} ${r.time} Min${(r.dev || []).length ? ' · ' + r.dev.map(x => DEV_LABEL[x]).join(', ') : ''}${r.frz ? ' · ❄️' : ''}${r.kalt ? ' · kalt ok' : ''}</span>
        <span class="meta"><span class="kc er">${fmt(ne.k)}</span> <span class="kc sie">${fmt(ns.k)}</span> kcal · ${fmt(ne.p)}/${fmt(ns.p)} g Eiweiß</span>
        <span>${S.fav[r.id] ? '<span class="tag fav">❤️</span>' : ''}${extra}${bad}</span></span>
        <span class="tick">${on ? '✓' : '+'}</span>
      </button>
      <button class="info" data-a="open" data-id="${r.id}" aria-label="Details">i</button>
      ${on ? qtyRow(r) : ''}
    </div>`;
  }

  /* ----- Prep ----- */
  function vPrep() {
    const p = S.plan; if (!p) return noPlan();
    const sessions = [
      { title: 'Sonntag', sub: 'für Montag – Mittwoch', lunchDays: [0, 1, 2, 3, 4].filter(i => p.lCook[i] === 1), bDays: [0, 1, 2].filter(i => p.b[i] === p.b[0]), bId: p.b[0] },
      { title: 'Mittwoch', sub: 'für Donnerstag & Freitag', lunchDays: [3, 4].filter(i => p.lCook[i] === 2), bDays: [3, 4, 5, 6].filter(i => p.b[i] === p.b[3]), bId: p.b[3] },
    ];
    return sessions.map(s => prepSession(p, s)).join('') + (p.b[5] !== p.b[3] ? `<div class="hint">Wochenend-Frühstück (${esc(recipe(p.b[5]).n)}) am Freitagabend frisch ansetzen.</div>` : '');
  }
  function prepSession(p, s) {
    const dishes = {};
    s.lunchDays.forEach(d => { const id = p.l[d]; if (id) (dishes[id] = dishes[id] || []).push(d); });
    const list = Object.entries(dishes);
    const all = list.map(([id]) => recipe(id));
    const br = recipe(s.bId);
    if (!list.length && !br) return `<section class="psec"><h2>🔪 Prep ${s.title}</h2><p class="muted small">Diesmal nichts vorzubereiten.</p></section>`;
    const active = all.reduce((a, r) => a + (r.active || r.time), 0) + (br ? (br.active || 10) : 0) + 15;
    const longest = Math.max(0, ...all.map(r => r.time));
    const est = Math.max(active, longest + 15);
    const order = all.slice().sort((a, b) => (b.time - (b.active || 0)) - (a.time - (a.active || 0)));
    const isRice = t => /^(Natur)?[Rr]eis (aufsetzen|kochen)/.test(t);
    const riceTotal = list.reduce((acc, [id, days]) => { const x = recipe(id).ing.find(i => i[0] === 'naturreis'); return acc + (x ? (x[1] + x[2]) * days.length : 0); }, 0);
    const riceDishes = all.filter(r => r.ing.some(i => i[0] === 'naturreis' && i[1] + i[2] > 0)).length;
    const firstStep = r => (r.steps.find(t => !isRice(t)) || r.steps[0]);
    const ing = ING();
    const dishHtml = list.map(([id, days]) => {
      const r = recipe(id); const n = days.length;
      const mass = w => r.ing.reduce((a, [iid, x, y]) => { const i = ing[iid]; const m = w === 'er' ? x : y; return a + (i && i.u !== 'stk' ? m : (m || 0) * 55); }, 0);
      const me = mass('er'), ms = mass('sie'); const ratio = Math.round(me / (me + ms) * 100);
      const only = r.ing.filter(x => x[2] === 0 && x[1] > 0).map(x => `${amt(x[1], ing[x[0]].u)} ${ing[x[0]].n}`);
      const onlyS = r.ing.filter(x => x[1] === 0 && x[2] > 0).map(x => `${amt(x[2], ing[x[0]].u)} ${ing[x[0]].n}`);
      return `<div class="card">
        <button class="row dish" data-a="open" data-id="${id}"><span class="em">${r.e}</span><b>${esc(r.n)}</b><span class="muted">${days.map(d => DAYS[d]).join(', ')}</span></button>
        <table class="tbl"><tbody>${r.ing.map(([iid, a, b]) => { const i = ing[iid]; if (!i) return ''; return `<tr><td>${esc(i.n)}</td><td class="r">${amt((a + b) * n, i.u)}</td></tr>`; }).join('')}</tbody></table>
        <div class="box"><b>📦 Abfüllen:</b> ${n}× Dose ${esc(nm('er'))} (groß) + ${n}× Dose ${esc(nm('sie'))} (klein). Aufteilen ca. <b>${ratio} : ${100 - ratio}</b>.
        ${days.some(d => d >= 3) && s.title === 'Sonntag' ? `<br>❄️ Die Dosen für ${days.filter(d => d >= 3).map(d => DAYS[d]).join(' & ')} direkt einfrieren und am Vorabend in den Kühlschrank legen.` : ''}
        ${only.length ? `<br>Nur in deine Dosen: ${only.map(esc).join(', ')} (je Dose).` : ''}${onlyS.length ? `<br>Nur in ${esc(nm('sie'))}s Dosen: ${onlyS.map(esc).join(', ')} (je Dose).` : ''}</div>
      </div>`;
    }).join('');
    const brHtml = br ? `<div class="card"><button class="row dish" data-a="open" data-id="${br.id}"><span class="em">${br.e}</span><b>${esc(br.n)}</b><span class="muted">${s.bDays.map(d => DAYS[d]).join(', ')}</span></button>
      <div class="two">${WHO.map(w => `<div><h4 class="${w}">${esc(nm(w))} – je Glas</h4><ul class="plain">${br.ing.filter(x => (w === 'er' ? x[1] : x[2]) > 0).map(x => `<li>${amt(w === 'er' ? x[1] : x[2], ing[x[0]].u)} ${esc(ing[x[0]].n)}</li>`).join('')}</ul></div>`).join('')}</div>
      <div class="muted small">${s.bDays.length} Gläser pro Person vorbereiten.</div></div>` : '';
    return `<section class="psec"><div class="row"><h2>🔪 Prep ${s.title}</h2><span class="pill">≈ ${Math.round(est / 5) * 5} Min.</span></div>
      <p class="muted small">${s.sub}</p>
      <div class="card flow"><h4>Ablauf</h4><ol>
        ${riceTotal ? `<li><b>Naturreis${riceDishes > 1 ? ' für alle Gerichte zusammen' : ''}</b> aufsetzen: ${amt(riceTotal, 'g')} roh (ca. 30 Min.).</li>` : ''}
        ${order.map((r, i) => `<li><b>${esc(r.n)}</b>: ${esc(firstStep(r))}${i === 0 && r.time - (r.active || 0) >= 15 ? ' <i>(gart am längsten – früh starten)</i>' : ''}</li>`).join('')}
        <li>Während alles gart: ${br ? esc(br.n) + ' in Gläser schichten' : 'Küche aufräumen'}.</li>
        <li>Alles etwas abkühlen lassen, abfüllen, beschriften (Tag + Name) und in den Kühlschrank.</li>
      </ol></div>
      ${dishHtml}${brHtml}</section>`;
  }

  /* ----- Einkauf ----- */
  function vEinkauf() {
    const p = S.plan; if (!p) return noPlan();
    const sh = shopping(p); const lo = leftovers(p, sh);
    const areas = D.AREAS;
    const list = (h) => {
      const items = sh.items.filter(it => !it.vorrat && (S.oneShop ? true : (h === 1 ? it.p1 > 0 : it.p2 > 0)));
      let sum = 0;
      const html = areas.map(([k, label, ic]) => {
        const its = items.filter(it => it.i.c === k).sort((a, b) => a.i.n.localeCompare(b.i.n, 'de'));
        if (!its.length) return '';
        return `<div class="area"><h4>${ic} ${label}</h4>${its.map(it => {
          const packs = S.oneShop ? it.p1 + it.p2 : (h === 1 ? it.p1 : it.p2); const c = packs * it.i.pr; sum += c;
          const key = `${h}-${it.id}`; const on = p.checked[key];
          const q = it.i.lo ? `${packs} Stk` : `${packs} × ${amt(it.i.pk, it.i.u)}`;
          const forAmt = S.oneShop ? it.need : (h === 1 ? (it.p2 === 0 ? it.need : it.n1) : (it.p1 === 0 ? it.need : it.n2));
          const extra = it.i.fz && it.left > 30 ? ` · ❄️ Rest (${amt(it.left, it.i.u)}) einfrieren` : (it.i.sh >= 30 && it.left > 0 ? ' · Rest bleibt im Vorrat' : '');
          return `<button class="si ${on ? 'on' : ''}" data-a="check" data-k="${key}"><span class="cb">${on ? '✓' : ''}</span><span class="sn"><b>${esc(it.i.n)}</b><small>${q} · benötigt ${amt(forAmt, it.i.u)}${extra}</small></span><span class="pr">${eur(c)}</span></button>`;
        }).join('')}</div>`;
      }).join('');
      return { html, sum };
    };
    const blocks = S.oneShop ? [[1, '🛒 Wocheneinkauf', 'Samstag – alles für die Woche']] : [[1, '🛒 Einkauf 1', 'Samstag – für Prep So + Abendessen Mo/Di'], [2, '🛒 Einkauf 2', 'Mittwoch – für Prep Mi + Abendessen Mi–So']];
    let total = 0;
    const html = blocks.map(([h, t, sub]) => { const l = list(h); total += l.sum; return `<section class="ssec"><div class="row"><h2>${t}</h2><span class="pill">${eur(l.sum)}</span></div><p class="muted small">${sub}</p>${l.html}</section>`; }).join('');
    const vorrat = sh.items.filter(it => it.vorrat).map(it => it.i.n).concat(sh.vorratText);
    const uniq = [...new Set(vorrat)].sort((a, b) => a.localeCompare(b, 'de'));
    const wk = sh.week; const pct = Math.min(100, wk / S.budget * 100);
    return `
      <div class="card budget"><div class="row"><h3>Wochenkosten</h3><b>${eur(wk)}</b></div>
        <div class="track"><div class="fill ${wk <= S.budget ? 'ok' : 'over'}" style="width:${pct}%"></div></div>
        <div class="muted small">Budget ${eur(S.budget)} · Wert der verbrauchten Lebensmittel inkl. ca. ${eur(sh.waste)} Reste-Verlust.<br>An der Kasse diesmal: <b>${eur(total)}</b> (der Rest bleibt als Vorrat, z. B. Reis, Haferflocken, Kerne).<br>Geschätzte Edeka-Preise, tierische Produkte in Bio.</div></div>
      ${lo.length ? `<div class="card warn"><h4>♻️ Reste im Blick</h4><ul class="plain">${lo.slice(0, 5).map(({ it, sugg }) => `<li>ca. <b>${amt(it.left, it.i.u)} ${esc(it.i.n)}</b> bleiben übrig${sugg.length ? ` – passt z. B. zu ${sugg.map(r => `<button class="link" data-a="open" data-id="${r.id}">${esc(r.n)}</button>`).join(', ')}` : ''}</li>`).join('')}</ul></div>` : ''}
      ${html}
      <section class="ssec"><h2>🧂 Vorrat prüfen</h2><p class="muted small">Hast du das zu Hause? (nicht im Preis enthalten)</p>
        <div class="vorrat">${uniq.map(x => { const key = 'v-' + x; const on = p.checked[key]; return `<button class="chip ${on ? 'on' : ''}" data-a="check" data-k="${esc(key)}">${on ? '✓ ' : ''}${esc(x)}</button>`; }).join('')}</div></section>
      <div class="actions"><button class="btn ghost" data-a="uncheck">Haken zurücksetzen</button><button class="btn ghost" data-a="copylist">Liste kopieren</button></div>`;
  }

  /* ----- Rezepte ----- */
  function vRezepte() {
    const chips = [['alle', 'Alle'], ['fav', '❤️'], ['fruehstueck', 'Frühstück'], ['prep', 'Prep'], ['abend', 'Abend'], ['snack', 'Snacks'], ['veg', '🌱'], ['fisch', '🐟'], ['schwein', '🐷'], ['eigene', 'Eigene']];
    const q = ui.q.trim().toLowerCase();
    let list = RECIPES().filter(r => {
      const f = ui.filter;
      if (f === 'fav' && !S.fav[r.id]) return false;
      if (['fruehstueck', 'prep', 'abend', 'snack'].includes(f) && r.t !== f) return false;
      if (['veg', 'fisch', 'schwein'].includes(f) && !(r.tags || []).includes(f)) return false;
      if (f === 'eigene' && !r.custom) return false;
      if (q && !(r.n.toLowerCase().includes(q) || r.ing.some(x => (ING()[x[0]] || { n: '' }).n.toLowerCase().includes(q)))) return false;
      return true;
    });
    return `
      <div class="row gap"><input class="search" type="search" placeholder="Rezept oder Zutat suchen…" value="${esc(ui.q)}" data-in="q"><button class="btn primary sm" data-a="newrecipe">+ Rezept</button></div>
      <div class="chips">${chips.map(([k, l]) => `<button class="chip ${ui.filter === k ? 'on' : ''}" data-a="filter" data-k="${k}">${l}</button>`).join('')}</div>
      <div class="list">${list.map(r => {
        const ne = nut(r, 'er'), ns = nut(r, 'sie');
        return `<button class="li" data-a="open" data-id="${r.id}"><span class="em">${r.e || '🍽️'}</span><span class="rt"><b>${esc(r.n)}</b><span class="meta">${TYPE_LABEL[r.t]} · ${r.time} Min · <span class="kc er">${fmt(ne.k)}</span> <span class="kc sie">${fmt(ns.k)}</span> kcal</span></span><span>${S.fav[r.id] ? '❤️' : ''}${rateOf(r.id, 'er') > 0 ? '👍' : ''}${rateOf(r.id, 'sie') > 0 ? '👍' : ''}</span></button>`;
      }).join('') || '<p class="muted">Nichts gefunden.</p>'}</div>
      <div class="hint">Eigene Rezepte (z. B. aus euren Sammlungen) könnt ihr mit „+ Rezept“ anlegen. Import per Link und Foto folgt in Phase 2.</div>`;
  }

  function noPlan() { return `<section class="empty"><div class="big">📋</div><p>Noch kein Wochenplan vorhanden.</p><button class="btn primary" data-a="wizard">Woche planen</button></section>`; }

  /* ----- Detail-Sheet ----- */
  function openSheet(html) { sheetEl.innerHTML = `<div class="backdrop" data-a="close"></div><div class="panel" role="dialog">${html}</div>`; sheetEl.classList.add('open'); document.body.classList.add('noscroll'); }
  function closeSheet() { sheetEl.classList.remove('open'); sheetEl.innerHTML = ''; ui.sheet = null; document.body.classList.remove('noscroll'); }

  function detail(id, d, s) {
    const r = recipe(id); if (!r) return;
    ui.sheet = { type: 'detail', id, d, s };
    const ing = ING();
    const nrow = w => { const n = nut(r, w); return `<tr class="${w}"><td>${esc(nm(w))}</td><td>${fmt(n.k)}</td><td>${fmt(n.p)}</td><td>${fmt(n.f)}</td><td>${fmt(n.kh)}</td></tr>`; };
    const rateBtns = w => `<div class="rate"><span>${esc(nm(w))}</span><button class="${rateOf(id, w) > 0 ? 'on' : ''}" data-a="rate" data-id="${id}" data-w="${w}" data-v="1">👍</button><button class="${rateOf(id, w) < 0 ? 'on' : ''}" data-a="rate" data-id="${id}" data-w="${w}" data-v="-1">👎</button></div>`;
    const inPlanSlot = d !== undefined && d !== null && s;
    openSheet(`
      <div class="sh-head"><span class="em big">${r.e || '🍽️'}</span><div><h2>${esc(r.n)}</h2><div class="meta">${TYPE_LABEL[r.t]} · ${r.time} Min${r.active ? ` (aktiv ${r.active})` : ''}${(r.dev || []).length ? ' · ' + r.dev.map(x => DEV_LABEL[x]).join(', ') : ''}</div>
        <div>${(r.tags || []).map(t => `<span class="tag">${TAG_LABEL[t] || t}</span>`).join('')}${r.frz ? '<span class="tag">❄️ einfrierbar</span>' : ''}${r.kalt ? '<span class="tag">kalt essbar</span>' : ''}</div></div>
        <button class="iconbtn" data-a="close" aria-label="Schließen">✕</button></div>
      <div class="row gap wrap"><button class="btn sm ${S.fav[id] ? 'primary' : ''}" data-a="fav" data-id="${id}">${S.fav[id] ? '❤️ Favorit' : '🤍 Favorit'}</button>${rateBtns('er')}${rateBtns('sie')}</div>
      ${inPlanSlot ? `<div class="row gap"><button class="btn sm" data-a="swap" data-d="${d}" data-s="${s}">🔄 Tauschen</button><button class="btn sm ghost" data-a="clearslot" data-d="${d}" data-s="${s}">Entfernen</button></div>` : ''}
      <h3>Nährwerte pro Portion</h3>
      <table class="tbl nut"><thead><tr><th></th><th>kcal</th><th>Eiweiß</th><th>Fett</th><th>KH</th></tr></thead><tbody>${nrow('er')}${nrow('sie')}</tbody></table>
      <h3>Zutaten pro Portion</h3>
      <table class="tbl"><thead><tr><th></th><th class="r er">${esc(nm('er'))}</th><th class="r sie">${esc(nm('sie'))}</th></tr></thead><tbody>
        ${r.ing.map(([iid, a, b]) => { const i = ing[iid]; if (!i) return ''; return `<tr><td>${esc(i.n)}</td><td class="r">${a ? amt(a, i.u) : '–'}</td><td class="r">${b ? amt(b, i.u) : '–'}</td></tr>`; }).join('')}
      </tbody></table>
      ${r.vorrat ? `<p class="muted small">Aus dem Vorrat: ${esc(r.vorrat)}</p>` : ''}
      <h3>Zubereitung</h3><ol class="steps">${(r.steps || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      ${r.src ? `<p class="small">Quelle: <a href="${esc(r.src)}" target="_blank" rel="noopener">${esc(r.src)}</a></p>` : ''}
      <h3>Notizen</h3><textarea data-in="note" data-id="${id}" rows="3" placeholder="z. B. weniger Salz, mehr Knoblauch …">${esc(S.notes[id] || '')}</textarea>
      ${r.custom ? `<div class="row gap"><button class="btn sm" data-a="editrecipe" data-id="${id}">Bearbeiten</button><button class="btn sm danger" data-a="delrecipe" data-id="${id}">Löschen</button></div>` : `<div class="row gap"><button class="btn sm ghost" data-a="copyrecipe" data-id="${id}">Als eigenes Rezept kopieren & anpassen</button></div>`}
    `);
  }

  function swapSheet(d, s) {
    const p = S.plan; const cur = p[s][d];
    const types = s === 'b' ? ['fruehstueck'] : s === 'l' ? (d >= 5 ? ['abend', 'prep'] : ['prep']) : ['abend'];
    const days = s === 'd' && cur ? [0, 1, 2, 3, 4, 5, 6].filter(i => p.d[i] === cur && p.dCook[i] === p.dCook[d]) : s === 'l' && d < 5 && cur ? [0, 1, 2, 3, 4].filter(i => p.l[i] === cur && p.lCook[i] === p.lCook[d]) : s === 'b' && cur ? [0, 1, 2, 3, 4, 5, 6].filter(i => p.b[i] === cur && ((i <= 2) === (d <= 2))) : [d];
    const base = shopping(p);
    const cands = RECIPES().filter(r => types.includes(r.t) && r.id !== cur).map(r => {
      const np = JSON.parse(JSON.stringify(p)); days.forEach(i => np[s][i] = r.id); assignSnacks(np);
      const sh = shopping(np);
      return { r, dc: sh.week - base.week, dw: sh.waste - base.waste, score: (sh.week - base.week) * 0.5 + (sh.waste - base.waste) - prefScore(r.id) * 0.8 };
    }).sort((a, b) => a.score - b.score);
    ui.sheet = { type: 'swap', d, s };
    openSheet(`<div class="sh-head"><div><h2>🔄 ${SLOT_LABEL[s]} ${days.map(i => DAYS[i]).join(', ')}</h2><div class="meta">Beste Alternativen zuerst (Kosten, Reste, eure Bewertungen)</div></div><button class="iconbtn" data-a="close">✕</button></div>
      <div class="list">${cands.map(({ r, dc, dw }) => `<button class="li" data-a="doswap" data-id="${r.id}" data-d="${d}" data-s="${s}" data-days="${days.join(',')}"><span class="em">${r.e}</span><span class="rt"><b>${esc(r.n)}</b><span class="meta"><span class="kc er">${fmt(nut(r, 'er').k)}</span> <span class="kc sie">${fmt(nut(r, 'sie').k)}</span> kcal · ${dc >= 0 ? '+' : ''}${eur(dc)}${dw < -0.3 ? ' · ♻️ weniger Reste' : dw > 0.3 ? ' · mehr Reste' : ''}</span></span>${S.fav[r.id] ? '❤️' : ''}</button>`).join('')}</div>`);
  }

  /* ----- Einstellungen ----- */
  function vSettings() {
    const prof = w => {
      const P = S.profiles[w]; const c = P.calc;
      return `<div class="card"><h3 class="${w}">${esc(P.name)}</h3>
        <label>Name <input data-in="pname" data-w="${w}" value="${esc(P.name)}"></label>
        <div class="grid4">
          <label>kcal<input type="number" inputmode="numeric" data-in="pt" data-w="${w}" data-k="kcal" value="${P.kcal}"></label>
          <label>Eiweiß g<input type="number" inputmode="numeric" data-in="pt" data-w="${w}" data-k="p" value="${P.p}"></label>
          <label>Fett g<input type="number" inputmode="numeric" data-in="pt" data-w="${w}" data-k="f" value="${P.f}"></label>
          <label>KH g<input type="number" inputmode="numeric" data-in="pt" data-w="${w}" data-k="kh" value="${P.kh}"></label>
        </div>
        <details><summary>Rechner (Mifflin-St-Jeor)</summary>
          <div class="grid4">
            <label>Alter<input type="number" data-in="pc" data-w="${w}" data-k="age" value="${c.age}"></label>
            <label>Größe cm<input type="number" data-in="pc" data-w="${w}" data-k="height" value="${c.height}"></label>
            <label>Gewicht kg<input type="number" data-in="pc" data-w="${w}" data-k="weight" value="${c.weight}"></label>
            <label>Geschlecht<select data-in="pc" data-w="${w}" data-k="sex"><option value="m" ${c.sex === 'm' ? 'selected' : ''}>m</option><option value="w" ${c.sex === 'w' ? 'selected' : ''}>w</option></select></label>
          </div>
          <label>Aktivität<select data-in="pc" data-w="${w}" data-k="act">${[[1.2, 'kaum aktiv'], [1.375, 'leicht aktiv (1–2× Sport)'], [1.4, 'leicht aktiv + Walking'], [1.55, 'aktiv (3–4× Sport)'], [1.725, 'sehr aktiv']].map(([v, l]) => `<option value="${v}" ${+c.act === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label>Ziel (kcal pro Tag)<select data-in="pc" data-w="${w}" data-k="goal">${[[-500, 'abnehmen (−500)'], [-350, 'sanft abnehmen (−350)'], [-200, 'definieren / Rekomposition (−200)'], [0, 'halten'], [250, 'Muskelaufbau (+250)']].map(([v, l]) => `<option value="${v}" ${+c.goal === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <button class="btn sm" data-a="calc" data-w="${w}">Zielwerte berechnen</button>
        </details></div>`;
    };
    return `
      <section><h2>👥 Profile & Zielwerte</h2>${prof('er')}${prof('sie')}</section>
      <section><h2>🛒 Einkauf</h2><div class="card">
        <label>Wochenbudget (€)<input type="number" inputmode="numeric" data-in="budget" value="${S.budget}"></label>
        <label class="sw"><input type="checkbox" data-in="oneshop" ${S.oneShop ? 'checked' : ''}> Nur einmal pro Woche einkaufen (Samstag)</label>
      </div></section>
      <section><h2>💾 Daten & Sicherung</h2><div class="card">
        <p class="small muted">Alle Daten liegen nur auf diesem iPhone. Exportiere ab und zu eine Sicherung (z. B. in „Dateien“ oder iCloud).</p>
        <div class="row gap wrap"><button class="btn sm" data-a="export">Sicherung exportieren</button><label class="btn sm ghost">Sicherung importieren<input type="file" accept="application/json,.json" data-in="import" hidden></label></div>
        <div class="row gap wrap"><button class="btn sm danger" data-a="resetplan">Wochenplan löschen</button><button class="btn sm danger" data-a="resetall">Alles zurücksetzen</button></div>
      </div></section>
      <section><h2>💡 Später möglich (optional, kostenpflichtig)</h2><div class="card small">
        <ul class="plain">
          <li><b>KI-Chat in der App</b> (z. B. „Mach Mittwoch eiweißreicher“) – über eine KI-Schnittstelle, grob 2–5 €/Monat.</li>
          <li><b>Rezept per Foto</b> (Kochbuchseite abfotografieren) – nutzt dieselbe KI-Schnittstelle.</li>
          <li><b>Sync zwischen zwei iPhones</b> – kostenlos möglich über einen Cloud-Dienst, dann liegen Daten aber nicht mehr nur lokal.</li>
        </ul></div></section>
      <p class="muted small center">Kochplaner · Version 1.0 · Nährwerte und Preise sind Richtwerte und ersetzen keine ärztliche Beratung.</p>`;
  }

  /* ----- Rezept-Editor ----- */
  function vEdit() {
    const r = ui.draft; const ing = ING();
    const opts = Object.values(ing).sort((a, b) => a.n.localeCompare(b.n, 'de'));
    return `
      <div class="card">
        <label>Name<input data-in="dr" data-k="n" value="${esc(r.n)}" placeholder="z. B. Omas Linsensuppe"></label>
        <div class="grid4">
          <label>Emoji<input data-in="dr" data-k="e" value="${esc(r.e)}" maxlength="4"></label>
          <label>Art<select data-in="dr" data-k="t">${['fruehstueck', 'prep', 'abend', 'snack'].map(t => `<option value="${t}" ${r.t === t ? 'selected' : ''}>${TYPE_LABEL[t]}</option>`).join('')}</select></label>
          <label>Zeit Min<input type="number" data-in="dr" data-k="time" value="${r.time}"></label>
          <label>Typ<select data-in="dr" data-k="tag">${['veg', 'fisch', 'schwein'].map(t => `<option value="${t}" ${(r.tags || [])[0] === t ? 'selected' : ''}>${TAG_LABEL[t]}</option>`).join('')}<option value="fleisch" ${(r.tags || [])[0] === 'fleisch' ? 'selected' : ''}>🍗 anderes Fleisch</option></select></label>
        </div>
        <label>Link / Quelle (optional)<input type="url" data-in="dr" data-k="src" value="${esc(r.src || '')}" placeholder="https://…"></label>
      </div>
      <div class="card"><h3>Zutaten pro Portion</h3>
        <div class="ingrow head"><span>Zutat</span><span class="er">${esc(nm('er'))}</span><span class="sie">${esc(nm('sie'))}</span><span></span></div>
        ${r.ing.map(([iid, a, b], k) => `<div class="ingrow">
          <select data-in="dri" data-k="${k}" data-f="0"><option value="">– wählen –</option>${opts.map(o => `<option value="${o.id}" ${o.id === iid ? 'selected' : ''}>${esc(o.n)} (${o.u})</option>`).join('')}</select>
          <input type="number" inputmode="decimal" data-in="dri" data-k="${k}" data-f="1" value="${a}">
          <input type="number" inputmode="decimal" data-in="dri" data-k="${k}" data-f="2" value="${b}">
          <button class="iconbtn sm" data-a="delrow" data-k="${k}">✕</button></div>`).join('')}
        <div class="row gap wrap"><button class="btn sm" data-a="addrow">+ Zutat</button><button class="btn sm ghost" data-a="newing">Neue Zutat anlegen</button></div>
        ${ui.newIng ? newIngForm() : ''}
        <div class="muted small">Mengen in g/ml bzw. Stück. ${(() => { const n1 = nut(Object.assign({}, r, { id: '__d' }), 'er'); _ncache = {}; const n2 = nut(Object.assign({}, r, { id: '__d2' }), 'sie'); _ncache = {}; return `≈ ${fmt(n1.k)} / ${fmt(n2.k)} kcal · ${fmt(n1.p)} / ${fmt(n2.p)} g Eiweiß`; })()}</div>
      </div>
      <div class="card"><h3>Zubereitung</h3><textarea rows="6" data-in="dr" data-k="stepsText" placeholder="Ein Schritt pro Zeile">${esc((r.steps || []).join('\n'))}</textarea>
        <label>Aus dem Vorrat (Gewürze etc.)<input data-in="dr" data-k="vorrat" value="${esc(r.vorrat || '')}" placeholder="Salz, Pfeffer, Kreuzkümmel"></label></div>
      <div class="sticky"><button class="btn primary block" data-a="saverecipe">Rezept speichern</button></div>`;
  }
  function newIngForm() {
    const x = ui.newIng;
    return `<div class="box"><h4>Neue Zutat</h4>
      <label>Name<input data-in="ni" data-k="n" value="${esc(x.n)}"></label>
      <div class="grid4"><label>Bereich<select data-in="ni" data-k="c">${D.AREAS.map(([k, l]) => `<option value="${k}" ${x.c === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Einheit<select data-in="ni" data-k="u">${['g', 'ml', 'stk'].map(u => `<option ${x.u === u ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
      <label>Packung<input type="number" data-in="ni" data-k="pk" value="${x.pk}"></label><label>Preis €<input type="number" step="0.01" data-in="ni" data-k="pr" value="${x.pr}"></label></div>
      <div class="muted small">Nährwerte pro 100 g/ml (bzw. pro Stück) – steht auf der Packung:</div>
      <div class="grid4"><label>kcal<input type="number" data-in="ni" data-k="k" value="${x.k}"></label><label>Eiweiß<input type="number" data-in="ni" data-k="p" value="${x.p}"></label><label>Fett<input type="number" data-in="ni" data-k="f" value="${x.f}"></label><label>KH<input type="number" data-in="ni" data-k="kh" value="${x.kh}"></label></div>
      <label>Haltbar (Tage)<input type="number" data-in="ni" data-k="sh" value="${x.sh}"></label>
      <button class="btn sm primary" data-a="saveing">Zutat speichern</button></div>`;
  }

  /* ---------------- Aktionen ---------------- */
  function toast(msg) { ui.toast = msg; render(); clearTimeout(toast.t); toast.t = setTimeout(() => { ui.toast = null; render(); }, 2200); }
  function setPlan(p) { S.plan = p; save(); }
  function rerender() {
    render();
    if (ui.sheet && ui.sheet.type === 'detail') {
      const pn = sheetEl.querySelector('.panel'); const st = pn ? pn.scrollTop : 0;
      detail(ui.sheet.id, ui.sheet.d, ui.sheet.s);
      const pn2 = sheetEl.querySelector('.panel'); if (pn2) pn2.scrollTop = st;
    }
  }

  const A = {
    tab: el => { ui.tab = el.dataset.k; ui.view = null; render(); window.scrollTo(0, 0); },
    settings: () => { ui.view = 'settings'; render(); window.scrollTo(0, 0); },
    back: () => { ui.view = null; ui.newIng = null; render(); window.scrollTo(0, 0); },
    wizard: () => { ui.view = 'wizard'; render(); window.scrollTo(0, 0); },
    who: el => { ui.who = el.dataset.k; render(); },
    day: el => { ui.day = +el.dataset.k; render(); },
    wfilter: el => { ui.wfilter = el.dataset.k; render(); },
    filter: el => { ui.filter = el.dataset.k; render(); },
    toggle: el => {
      const r = recipe(el.dataset.id); const arr = S.sel[r.t]; const i = arr.indexOf(r.id);
      if (i >= 0) { arr.splice(i, 1); if (S.qty) delete S.qty[r.id]; }
      else {
        if (arr.length >= LIMITS[r.t][1]) { toast(`Maximal ${LIMITS[r.t][1]} bei ${TYPE_LABEL[r.t]}`); return; }
        if (r.t === 'abend' && dinnerDays() >= 7) { toast('Die Woche ist voll – reduziere bei einem Gericht die Tage.'); return; }
        arr.push(r.id);
      }
      save(); render();
    },
    auto: () => { autoSelect(); toast('Vorschlag nach euren Bewertungen erstellt'); },
    clearsel: () => { S.sel = { fruehstueck: [], prep: [], abend: [] }; S.qty = {}; save(); render(); },
    qty: el => {
      const id = el.dataset.id, v = +el.dataset.v, r = recipe(id); S.qty = S.qty || {};
      const old = S.qty[id]; S.qty[id] = v;
      if (r.t === 'abend' && dinnerDays() > 7) { S.qty[id] = old; toast('Mehr als 7 Abende gehen nicht – wähle ein Gericht ab oder weniger Tage.'); return; }
      if (r.t === 'prep' && S.sel.prep.reduce((s, x) => s + qtyOf(x), 0) > 5) { S.qty[id] = old; toast('Die Woche hat nur 5 Mittage (Mo–Fr).'); return; }
      save(); render();
    },
    build: () => {
      const start = ui.start || nextMonday(0);
      const plan = buildPlan(S.sel, start);
      S.history.push({ start, ids: [...planIds(plan)] }); S.history = S.history.slice(-8);
      setPlan(plan); ui.view = null; ui.tab = 'woche'; ui.day = 0; render(); window.scrollTo(0, 0);
      const sh = shopping(plan);
      toast(`Woche erstellt · ca. ${eur(sh.week)}`);
    },
    open: el => detail(el.dataset.id, el.dataset.d !== undefined ? +el.dataset.d : null, el.dataset.s),
    close: () => closeSheet(),
    eat: el => { const k = `${el.dataset.d}-${el.dataset.s}-${el.dataset.w}`; S.plan.eaten[k] = !S.plan.eaten[k]; save(); render(); },
    swap: el => swapSheet(+el.dataset.d, el.dataset.s),
    doswap: el => {
      const s = el.dataset.s;
      const ds = el.dataset.days.split(',').map(Number); const first = Math.min(...ds);
      ds.forEach(i => {
        const old = S.plan[s][i]; S.plan[s][i] = el.dataset.id;
        if (s === 'd') S.plan.dCook[i] = first;
        if (s === 'd' && (i === 4 || i === 5) && S.plan.l[i + 1] === old) S.plan.l[i + 1] = el.dataset.id;
      });
      assignSnacks(S.plan); save(); closeSheet(); render(); toast('Getauscht – Einkaufsliste aktualisiert');
    },
    clearslot: el => {
      const s = el.dataset.s, i = +el.dataset.d, p = S.plan;
      if (s === 'd') { const c = p.dCook[i], id = p.d[i]; for (let k = 0; k < 7; k++) if (p.d[k] === id && p.dCook[k] === c) { if ((k === 4 || k === 5) && p.l[k + 1] === id) p.l[k + 1] = null; p.d[k] = null; p.dCook[k] = k; } }
      else p[s][i] = null; assignSnacks(S.plan); save(); closeSheet(); render(); },
    fav: el => { const id = el.dataset.id; if (S.fav[id]) delete S.fav[id]; else S.fav[id] = true; save(); rerender(); },
    rate: el => { const { id, w } = el.dataset; const v = +el.dataset.v; S.rate[id] = S.rate[id] || {}; S.rate[id][w] = S.rate[id][w] === v ? 0 : v; save(); rerender(); },
    check: el => { const k = el.dataset.k; S.plan.checked[k] = !S.plan.checked[k]; save(); render(); },
    uncheck: () => { S.plan.checked = {}; save(); render(); },
    copylist: () => {
      const sh = shopping(S.plan); const lines = [];
      const hs = S.oneShop ? [1] : [1, 2];
      hs.forEach(h => {
        lines.push(S.oneShop ? 'Wocheneinkauf' : `Einkauf ${h}`);
        D.AREAS.forEach(([k, l]) => {
          const its = sh.items.filter(it => !it.vorrat && it.i.c === k && (S.oneShop ? true : (h === 1 ? it.p1 : it.p2) > 0));
          if (!its.length) return; lines.push('  ' + l);
          its.forEach(it => { const p = S.oneShop ? it.p1 + it.p2 : (h === 1 ? it.p1 : it.p2); lines.push(`   - ${it.i.n}: ${it.i.lo ? p + ' Stk' : p + ' × ' + amt(it.i.pk, it.i.u)}`); });
        });
      });
      const txt = lines.join('\n');
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('Liste kopiert'), () => toast('Kopieren nicht möglich'));
    },
    calc: el => {
      const w = el.dataset.w; const c = S.profiles[w].calc;
      const bmr = 10 * c.weight + 6.25 * c.height - 5 * c.age + (c.sex === 'm' ? 5 : -161);
      const kcal = Math.round((bmr * c.act + +c.goal) / 10) * 10;
      const p = Math.round(c.weight * (c.sex === 'm' ? 2.0 : 1.75));
      const f = Math.round(kcal * (c.sex === 'm' ? 0.27 : 0.33) / 9);
      const kh = Math.max(50, Math.round((kcal - p * 4 - f * 9) / 4));
      Object.assign(S.profiles[w], { kcal, p, f, kh }); save(); invalidate(); if (S.plan) assignSnacks(S.plan); save(); render(); toast(`${S.profiles[w].name}: ${kcal} kcal berechnet`);
    },
    export: () => {
      const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `kochplaner-sicherung-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    },
    resetplan: () => { if (confirm('Aktuellen Wochenplan löschen?')) { S.plan = null; save(); ui.view = null; render(); } },
    resetall: () => { if (confirm('Wirklich alles löschen (auch Bewertungen und eigene Rezepte)?')) { S = defaults(); invalidate(); save(); ui.view = null; render(); } },
    newrecipe: () => { ui.draft = { id: 'c_' + Date.now().toString(36), n: '', e: '🍽️', t: 'abend', tags: ['veg'], time: 30, ing: [['', 0, 0]], steps: [], vorrat: '', custom: true }; ui.view = 'edit'; ui.newIng = null; render(); window.scrollTo(0, 0); },
    copyrecipe: el => { const r = recipe(el.dataset.id); ui.draft = JSON.parse(JSON.stringify(r)); ui.draft.id = 'c_' + Date.now().toString(36); ui.draft.n = r.n + ' (eigene Version)'; ui.draft.custom = true; closeSheet(); ui.view = 'edit'; render(); window.scrollTo(0, 0); },
    editrecipe: el => { ui.draft = JSON.parse(JSON.stringify(recipe(el.dataset.id))); closeSheet(); ui.view = 'edit'; render(); window.scrollTo(0, 0); },
    delrecipe: el => {
      if (!confirm('Rezept löschen?')) return;
      S.custom.recipes = S.custom.recipes.filter(r => r.id !== el.dataset.id);
      for (const t in S.sel) S.sel[t] = S.sel[t].filter(x => x !== el.dataset.id);
      if (S.plan) { for (const s of ['b', 'l', 'd']) S.plan[s] = S.plan[s].map(x => x === el.dataset.id ? null : x); }
      invalidate(); if (S.plan) assignSnacks(S.plan); save(); closeSheet(); render();
    },
    addrow: () => { ui.draft.ing.push(['', 0, 0]); render(); },
    delrow: el => { ui.draft.ing.splice(+el.dataset.k, 1); render(); },
    newing: () => { ui.newIng = { n: '', c: 'gemuese', u: 'g', pk: 500, pr: 1.99, k: 0, p: 0, f: 0, kh: 0, sh: 7 }; render(); },
    saveing: () => {
      const x = ui.newIng; if (!x.n.trim()) { toast('Bitte Namen eingeben'); return; }
      const id = 'ci_' + Date.now().toString(36);
      S.custom.ingredients[id] = { id, n: x.n.trim(), c: x.c, u: x.u, k: +x.k || 0, p: +x.p || 0, f: +x.f || 0, kh: +x.kh || 0, pk: +x.pk || 1, pr: +x.pr || 0, sh: +x.sh || 7, lo: false, v: x.c === 'vorrat' };
      const empty = ui.draft.ing.findIndex(r => !r[0]); if (empty >= 0) ui.draft.ing[empty][0] = id; else ui.draft.ing.push([id, 0, 0]);
      ui.newIng = null; save(); invalidate(); render(); toast('Zutat angelegt');
    },
    saverecipe: () => {
      const r = ui.draft; r.ing = r.ing.filter(x => x[0] && (x[1] > 0 || x[2] > 0));
      if (!r.n.trim()) { toast('Bitte einen Namen eingeben'); return; }
      if (!r.ing.length) { toast('Bitte mindestens eine Zutat'); return; }
      r.custom = true; r.active = r.active || Math.min(r.time, 20);
      const i = S.custom.recipes.findIndex(x => x.id === r.id);
      if (i >= 0) S.custom.recipes[i] = r; else S.custom.recipes.push(r);
      invalidate(); save(); ui.view = null; ui.tab = 'rezepte'; render(); toast('Rezept gespeichert');
    },
  };

  const IN = {
    q: el => { ui.q = el.value; const pos = el.selectionStart; render(); const n = app.querySelector('[data-in="q"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } },
    start: el => { ui.start = el.value; },
    note: el => { const v = el.value.trim(); if (v) S.notes[el.dataset.id] = v; else delete S.notes[el.dataset.id]; save(); },
    pname: el => { S.profiles[el.dataset.w].name = el.value || (el.dataset.w === 'er' ? 'Person 1' : 'Person 2'); save(); },
    pt: el => { S.profiles[el.dataset.w][el.dataset.k] = +el.value || 0; S.setupDone = true; save(); if (S.plan) { assignSnacks(S.plan); save(); } },
    pc: el => { const c = S.profiles[el.dataset.w].calc; c[el.dataset.k] = el.dataset.k === 'sex' ? el.value : +el.value; save(); },
    budget: el => { S.budget = +el.value || 0; save(); },
    oneshop: el => { S.oneShop = el.checked; save(); },
    import: el => {
      const f = el.files && el.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => { try { const s = JSON.parse(rd.result); if (!s.profiles) throw 0; S = Object.assign(defaults(), s); normalizePlan(S.plan); invalidate(); save(); ui.view = null; render(); toast('Sicherung importiert'); } catch (e) { toast('Datei konnte nicht gelesen werden'); } };
      rd.readAsText(f);
    },
    dr: el => {
      const k = el.dataset.k; const r = ui.draft;
      if (k === 'stepsText') r.steps = el.value.split('\n').map(x => x.trim()).filter(Boolean);
      else if (k === 'tag') r.tags = [el.value];
      else if (k === 'time') r.time = +el.value || 0;
      else r[k] = el.value;
      if (['t', 'tag'].includes(k)) render();
    },
    dri: el => { const row = ui.draft.ing[+el.dataset.k]; const f = +el.dataset.f; row[f] = f === 0 ? el.value : (+String(el.value).replace(',', '.') || 0); render(); },
    ni: el => { ui.newIng[el.dataset.k] = el.value; },
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
    const f = A[el.dataset.a]; if (f) { e.preventDefault(); f(el); }
  });
  document.addEventListener('change', e => { const el = e.target.closest('[data-in]'); if (el && IN[el.dataset.in] && el.dataset.in !== 'q') IN[el.dataset.in](el); });
  document.addEventListener('input', e => { const el = e.target.closest('[data-in="q"]'); if (el) IN.q(el); });

  /* ---------------- Icons ---------------- */
  const sv = p => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ICON = {
    cal: sv('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
    box: sv('<path d="M4 8h16v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M3 5h18v3H3zM10 12h4"/>'),
    cart: sv('<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 8H6"/>'),
    book: sv('<path d="M4 4h6a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v14a2 2 0 0 1 2-2h7z"/>'),
    gear: sv('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    back: sv('<path d="M15 18l-6-6 6-6"/>'),
  };

  // Für Tests im Node/Browser
  window.KP = { buildPlan, shopping, dayNut, leftovers, get S() { return S; }, nut, recipe };

  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
