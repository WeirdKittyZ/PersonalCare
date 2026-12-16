/* PersonalCare (iPhone web app) - data and prediction.
   A direct port of the Store class in period_tracker.py, so both apps
   read the same backup files and make the same predictions.
   All data is kept in this device's own storage. Nothing is sent anywhere. */
'use strict';

const APP_NAME = 'PersonalCare';
const DATA_KEY = 'pt_data';
const PREV_KEY = 'pt_prev';

// ---------------------------------------------------------------- tags (same as the PC app)
const DEFAULT_TAGS = {
  good: [
    { emoji: '🫩', name: 'Insomnia' },
    { emoji: '🍪', name: 'Eczema' },
  ],
  pms: [
    { emoji: '🥺', name: 'Emotionally Fragile' },
    { emoji: '🍒', name: 'Breast Soreness' },
    { emoji: '😣', name: 'Cramps' },
    { emoji: '🛀', name: 'Night Sweats' },
    { emoji: '🌕', name: 'Acne' },
    { emoji: '🍫', name: 'Craving' },
    { emoji: '🍔', name: 'Craving' },
  ],
  period: [
    { emoji: '😣', name: 'In Pain' },
    { emoji: '💊', name: 'On Pain Killer' },
    { emoji: '💦', name: 'Sweating' },
    { emoji: '🚽', name: 'Diarrhea' },
    { emoji: '💤', name: 'Sleep All Day' },
    { emoji: '🤢', name: 'Nauseous' },
    { emoji: '🥀', name: 'Little Blood' },
  ],
};
const GROUP_TITLES = { good: '🌿 Good Day / Other', pms: '🌙 PMS', period: '🩸 Period' };
const EMOJI_CHOICES = ('😣 💊 🤢 🤕 🔥 🥺 😢 😡 😴 🦉 🤧 🍫 🍟 ☕ 🧘 🏃 💪 🌿 💧 🩸 🫥 🥀 🍼 🍔 ' +
                       '🍵 🍶 🍷 🎈 🔴 ✨ 💤 🧠 🫖 🛌 🌡️ ❤️ 🌸').split(' ');

// ---------------------------------------------------------------- dates
// Dates are whole day numbers (days since 1970-01-01), so time zones never shift a day.
const DAY_MS = 86400000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
                'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function dn(s) {                       // "YYYY-MM-DD" -> day number
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
  if (!m) throw new Error('Bad date: ' + s);
  const y = +m[1], mo = +m[2], d = +m[3];
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) {
    throw new Error('Bad date: ' + s);
  }
  return Math.round(t / DAY_MS);
}
function ds(n) { return new Date(n * DAY_MS).toISOString().slice(0, 10); }
function ymd(n) { const d = new Date(n * DAY_MS); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; }
function dnFromYMD(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / DAY_MS); }
function weekday(n) { return new Date(n * DAY_MS).getUTCDay(); }   // 0 = Sunday
let TODAY_OVERRIDE = null;             // for testing only
function today() {
  if (TODAY_OVERRIDE !== null) return TODAY_OVERRIDE;
  const t = new Date();
  return dnFromYMD(t.getFullYear(), t.getMonth() + 1, t.getDate());
}
function nice(n) { const [, m, d] = ymd(n); return MONTHS[m - 1].slice(0, 3) + ' ' + d; }
function slash(n) { return ds(n).replace(/-/g, '/'); }
function longDate(n) { const [y, m, d] = ymd(n); return `${WEEKDAYS[weekday(n)]}, ${MONTHS[m - 1]} ${d}, ${y}`; }

// ---------------------------------------------------------------- maths (same rounding as Python)
function pyRound(x) {                  // Python's round(): halves go to the even number
  const f = Math.floor(x), r = x - f;
  if (Math.abs(r - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
  return r > 0.5 ? f + 1 : f;
}
function median(a) {
  const v = [...a].sort((x, y) => x - y), n = v.length;
  return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
}
function quant(vals, frac) {           // simple percentile (nearest rank)
  const v = [...vals].sort((x, y) => x - y);
  return v[Math.min(v.length - 1, Math.max(0, pyRound(frac * (v.length - 1))))];
}

function nowStamp() {
  const t = new Date(), p = (x) => String(x).padStart(2, '0');
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}T${p(t.getHours())}:${p(t.getMinutes())}:${p(t.getSeconds())}`;
}

// ================================================================ store
class Store {
  constructor() {
    this.periods = [];   // [{start: "YYYY-MM-DD", end: "YYYY-MM-DD" | null}]
    this.days = {};      // "YYYY-MM-DD" -> {type: "good"|"pms"|"period", tags: [names]}
    this.custom = { good: [], pms: [], period: [] };
  }

  // ---------- storage on this device
  load() {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return;
    try {
      this.fromDict(JSON.parse(raw));
    } catch (e) {
      const prev = localStorage.getItem(PREV_KEY);   // main copy damaged: use the previous one
      if (!prev) throw e;
      this.fromDict(JSON.parse(prev));
    }
  }

  save() {
    this.periods.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
    const text = JSON.stringify(this.toDict());
    const cur = localStorage.getItem(DATA_KEY);
    if (cur) localStorage.setItem(PREV_KEY, cur);
    localStorage.setItem(DATA_KEY, text);
  }

  fromDict(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.periods)) {
      throw new Error('This is not a PersonalCare backup file.');
    }
    const periods = d.periods.map((p) => ({
      start: ds(dn(p.start)),
      end: p.end ? ds(dn(p.end)) : null,
    }));
    const days = {};
    for (const [k, v] of Object.entries(d.days || {})) {
      dn(k);
      let t = (v && v.type) || 'good';
      if (!['good', 'pms', 'period'].includes(t)) t = 'good';
      days[k] = { type: t, tags: ((v && v.tags) || []).map(String) };
    }
    const custom = { good: [], pms: [], period: [] };
    for (const g of Object.keys(custom)) {
      for (const t of ((d.custom_tags || {})[g] || [])) {
        if (t && t.name) custom[g].push({ emoji: String(t.emoji || ''), name: String(t.name) });
      }
    }
    periods.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
    this.periods = periods;
    this.days = days;
    this.custom = custom;
  }

  toDict() {
    return { app: APP_NAME, version: 1, saved: nowStamp(),
             periods: this.periods, days: this.days, custom_tags: this.custom };
  }

  // ---------- tags
  tagList(g) { return DEFAULT_TAGS[g].concat(this.custom[g]); }
  emojiFor(name) {
    for (const g of ['good', 'pms', 'period']) {
      for (const t of this.tagList(g)) if (t.name === name) return t.emoji;
    }
    return '🏷️';
  }
  tagKind(name) {
    for (const g of ['period', 'pms', 'good']) {
      if (this.tagList(g).some((t) => t.name === name)) return g;
    }
    return 'good';
  }
  addCustom(g, emoji, name) {
    name = name.trim();
    if (!name) return false;
    for (const gg of ['good', 'pms', 'period']) {
      if (this.tagList(gg).some((t) => t.name.toLowerCase() === name.toLowerCase())) return false;
    }
    this.custom[g].push({ emoji, name });
    this.save();
    return true;
  }
  removeCustom(g, name) {
    this.custom[g] = this.custom[g].filter((t) => t.name !== name);
    this.save();
  }
  isDefault(name) { return Object.values(DEFAULT_TAGS).some((l) => l.some((t) => t.name === name)); }

  // ---------- periods
  pStart(p) { return dn(p.start); }
  pEnd(p) { return p.end ? dn(p.end) : Math.max(today(), dn(p.start)); }   // ongoing runs to today
  periodIndexOn(d) {
    for (let i = 0; i < this.periods.length; i++) {
      const p = this.periods[i];
      if (this.pStart(p) <= d && d <= this.pEnd(p)) return i;
    }
    return null;
  }
  ongoing() {
    const n = this.periods.length;
    return n && this.periods[n - 1].end === null ? this.periods[n - 1] : null;
  }
  overlaps(start, end, skip = null) {
    return this.periods.some((p, i) => i !== skip && start <= this.pEnd(p) && this.pStart(p) <= end);
  }

  cycles() {                           // one entry per period, newest first
    const out = [];
    const ps = this.periods, t = today();
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      const st = this.pStart(p), en = this.pEnd(p);
      const pdays = en - st + 1;
      let length, cycEnd, current;
      if (i + 1 < ps.length) {
        const nxt = dn(ps[i + 1].start);
        length = nxt - st; cycEnd = nxt - 1; current = false;
      } else {
        length = t - st + 1; cycEnd = null; current = true;
      }
      const counts = {};
      const last = cycEnd === null ? t : cycEnd;
      for (let d = st; d <= last; d++) {
        const rec = this.days[ds(d)];
        if (rec) for (const tag of rec.tags) counts[tag] = (counts[tag] || 0) + 1;
      }
      out.push({ index: i, start: st, end: en, ongoing: p.end === null, pdays, length,
                 cycleEnd: cycEnd, current, tags: counts });
    }
    return out.reverse();
  }

  // ---------- prediction (see README: "How the app predicts your next period")
  firstPms(after, before) {            // first PMS day with after < day < before
    for (let d = after + 1; d < before; d++) {
      const rec = this.days[ds(d)];
      if (rec && rec.type === 'pms') return d;
    }
    return null;
  }

  pmsLeads() {                         // days from the first PMS day of each cycle to the period start
    const leads = [];
    this.periods.forEach((p, i) => {
      const st = this.pStart(p);
      let after = st - 22;
      if (i > 0) after = Math.max(after, this.pEnd(this.periods[i - 1]));
      const first = this.firstPms(after, st);
      if (first !== null) leads.push(st - first);
    });
    return leads;
  }

  stats() {
    const cyc = this.cycles().reverse();                 // oldest first
    const done = cyc.filter((c) => !c.current);
    const allLens = done.map((c) => c.length);
    const lens = allLens.slice(-12);
    const pds = cyc.filter((c) => !c.ongoing).map((c) => c.pdays).slice(-12);
    const leads = this.pmsLeads();
    const s = {
      cycle: lens.length ? pyRound(median(lens)) : null,
      pdays: pds.length ? pyRound(median(pds)) : null,
      current: cyc.length ? cyc[cyc.length - 1] : null, next: null, late: 0,
      range: null, basis: '', pmsFirst: null,
      pmsLead: leads.length >= 2 ? pyRound(median(leads)) : null,
      pmsCycles: leads.length, pmsWeight: 0, pastUsual: 0,
    };
    const cur = s.current;
    if (!(cur && s.cycle)) return s;
    const start = cur.start, t = today();
    const elapsed = t - start;
    const day = (n) => start + n;

    // 1. calendar estimate: median of the last 12 cycles, range from the last 24
    const recent = allLens.slice(-24);
    let nxt = day(s.cycle);
    let lo = day(quant(recent, 0.15)), hi = day(quant(recent, 0.85));
    let basis = `Typical cycle of ${s.cycle} days (median of your last ${lens.length}).`;

    // 2. past the usual date: look only at past cycles that ran at least this long
    s.pastUsual = Math.max(0, t - nxt);
    if (nxt <= t && allLens.length >= 6) {
      const longer = allLens.filter((n) => n > elapsed);
      if (longer.length >= 3) {
        nxt = day(pyRound(median(longer)));
        lo = Math.max(t, day(quant(longer, 0.15))); hi = day(quant(longer, 0.85));
        basis = `This cycle is already longer than usual. In ${longer.length} past cycles that ` +
                `went past day ${elapsed + 1}, the period came around day ${nxt - start + 1}.`;
      } else {
        nxt = t; lo = t; hi = null;
        basis = 'This cycle is longer than almost all of your past cycles.';
      }
    }

    // 3. PMS has started this cycle: the period usually follows after your own PMS lead time
    const curP = this.periods[cur.index];
    if (curP.end && leads.length) {
      let first = this.firstPms(this.pEnd(curP), t + 1);
      const since = first !== null ? t - first : 0;
      if (first !== null && since >= Math.max(...leads)) {
        basis += ` PMS started ${nice(first)}, ${since} days ago, which is longer than your usual ` +
                 `PMS-to-period gap, so it isn't used for this prediction.`;
        first = null;
      }
      if (first !== null) {
        s.pmsFirst = first;
        const med = pyRound(median(leads));
        const pnext = first + med;
        const plo = first + quant(leads, 0.15), phi = first + quant(leads, 0.85);
        const w = Math.min(1, leads.length / Store.PMS_FULL);
        s.pmsWeight = w;
        const mix = (a, b) => a + pyRound(w * (b - a));
        nxt = mix(nxt, pnext);
        lo = mix(lo, plo);
        hi = hi !== null ? mix(hi, phi) : phi;
        lo = Math.max(lo, t);
        if (hi !== null && hi < lo) hi = lo;
        if (w >= 1) {
          basis = `PMS started ${nice(first)}. In your last ${leads.length} logged cycles, ` +
                  `the period came about ${med} days after PMS started.`;
        } else {
          basis += ` PMS started ${nice(first)}; your period usually follows about ${med} days later ` +
                   `(learning: ${leads.length} of ${Store.PMS_FULL} cycles logged, ` +
                   `so PMS counts ${pyRound(w * 100)}% toward this prediction).`;
        }
      }
    }
    s.next = nxt; s.range = [lo, hi]; s.basis = basis;
    if (nxt < t) s.late = t - nxt;
    return s;
  }

  // Upcoming predicted periods, nearest first: {start, days, kind, k}.
  // kind "pms" = the next period, worked out with PMS; "cycle" = typical cycle only.
  // k = 0 for the next period, 1 for the one after, ... (later ones are drawn fainter).
  forecast() {
    const s = this.stats();
    if (s.next === null || !s.cycle) return [];
    let first = Math.max(s.next, today());
    if (this.ongoing()) first = Math.max(first, today() + 1);
    const n = s.pdays || 5;
    const kind0 = s.pmsWeight > 0 ? 'pms' : 'cycle';
    const out = [];
    for (let k = 0; k < Store.FORECAST; k++) {
      out.push({ start: first + k * s.cycle, days: n, kind: k === 0 ? kind0 : 'cycle', k });
    }
    return out;
  }

  predictedDays() {                    // every predicted day -> {kind, k}, for the calendar
    const out = new Map();
    for (const f of this.forecast()) {
      for (let j = 0; j < f.days; j++) if (!out.has(f.start + j)) out.set(f.start + j, { kind: f.kind, k: f.k });
    }
    return out;
  }

  // ---------- days
  day(d) {
    const rec = this.days[ds(d)];
    let t = this.periodIndexOn(d) !== null ? 'period' : (rec ? rec.type : 'good');
    if (t !== 'period' && rec && rec.type === 'period') t = 'good';
    return [t, rec ? [...rec.tags] : []];
  }

  setDay(d, typ, tags) {               // returns an error message, or null if fine
    const idx = this.periodIndexOn(d);
    if (typ === 'period' && idx === null) {
      let joined = false;              // join a period that ends yesterday / starts tomorrow
      for (const p of this.periods) {
        if (p.end && dn(p.end) + 1 === d) { p.end = ds(d); joined = true; break; }
        if (this.pStart(p) - 1 === d) { p.start = ds(d); joined = true; break; }
      }
      if (!joined) this.periods.push({ start: ds(d), end: ds(d) });
    } else if (typ !== 'period' && idx !== null) {
      const p = this.periods[idx];
      const st = this.pStart(p), en = this.pEnd(p);
      if (st === en) this.periods.splice(idx, 1);
      else if (d === st) p.start = ds(d + 1);
      else if (d === en) p.end = ds(d - 1);   // also: ongoing period, unmark today = ended yesterday
      else return 'This day is in the middle of a period. To change the period\'s dates, use Edit in History.';
    }
    const key = ds(d);
    if (typ === 'good' && !tags.length) delete this.days[key];
    else this.days[key] = { type: typ, tags };
    this.save();
    return null;
  }
}
Store.PMS_FULL = 6;    // cycles with PMS logged before PMS fully drives the prediction
Store.FORECAST = 6;    // how many upcoming periods the calendar shows (about 6 months)
const FADE = [1, 0.8, 0.66, 0.54, 0.44, 0.36];   // predicted periods fade further ahead
