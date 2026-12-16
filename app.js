/* PersonalCare (iPhone web app) - screens and actions.
   Privacy: no network code anywhere in this app. The page's security rule
   (connect-src 'none' in index.html) also blocks any connection. */
'use strict';

const APP_VERSION = '1.1.2';
const META_KEY = 'pt_meta';
const GREETING = '💕Hey Love~ 💖';
const COPYRIGHT = '© 2026 WeirdKittyZ. Built with Anthropic Claude.';
const LOCK_AFTER_MS = 60 * 1000;      // lock again after 1 minute in the background

const store = new Store();
const ui = { tab: 'home', y: 0, m: 0, updateReady: null, pinned: null };
let meta = {};

// ================================================================ small helpers
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
const $ = (sel) => document.querySelector(sel);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function loadMeta() {
  try { meta = JSON.parse(localStorage.getItem(META_KEY) || '{}') || {}; } catch (e) { meta = {}; }
}
function saveMeta() { localStorage.setItem(META_KEY, JSON.stringify(meta)); }

let toastTimer = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

// ---------- pop-up sheets (they can stack: a sheet can open another one)
function openSheet(build, { dismiss = true } = {}) {
  const ov = h('div', { class: 'ov show' });
  const sheet = h('div', { class: 'sheet' });
  ov.append(sheet);
  document.body.append(ov);
  const close = () => ov.remove();
  if (dismiss) ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  build(sheet, close);
  return close;
}

function ask(title, msg, buttons) {    // -> Promise with the chosen button's value (null = dismissed)
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    openSheet((s, close) => {
      s.append(h('h3', { text: title }));
      if (msg) s.append(h('p', { text: msg }));
      const box = h('div', { class: buttons.length > 2 ? 'stack' : 'actions' });
      for (const b of buttons) {
        box.append(h('button', { class: 'btn ' + (b.cls || ''), text: b.text,
          onclick: () => { close(); finish(b.value); } }));
      }
      s.append(box);
      const obs = new MutationObserver(() => { if (!s.isConnected) { obs.disconnect(); finish(null); } });
      obs.observe(document.body, { childList: true });
    });
  });
}
const info = (title, msg) => ask(title, msg, [{ text: 'OK', value: true, cls: 'primary' }]);
const confirmBox = (title, msg, okText = 'OK', cls = 'primary') =>
  ask(title, msg, [{ text: 'Cancel', value: false }, { text: okText, value: true, cls }]);

function pickFile() {                  // opens the iPhone Files picker
  return new Promise((resolve) => {
    const inp = h('input', { type: 'file', class: 'hidden' });
    inp.addEventListener('change', () => { resolve(inp.files[0] || null); inp.remove(); });
    document.body.append(inp);
    inp.click();
  });
}

function safely(fn) {                  // run a change; explain storage problems in plain words
  try { return fn(); } catch (e) {
    info('Could not save', 'Your iPhone did not let the app save this change.\n\n' + e.message);
    return undefined;
  }
}

// ================================================================ actions
function afterChange(prevOngoingStart) {
  render();
  // a period that was going on has now ended -> suggest a backup
  if (prevOngoingStart && !(store.ongoing() && store.ongoing().start === prevOngoingStart) &&
      store.periods.some((p) => p.start === prevOngoingStart && p.end)) {
    setTimeout(backupReminder, 250);
  }
}
const ongoingStart = () => (store.ongoing() ? store.ongoing().start : null);

function periodStarted() {
  const t = today(), on = store.ongoing();
  if (on) return info('Already started', `Your period is already logged as started on ${slash(dn(on.start))}.`);
  if (store.periodIndexOn(t) !== null) return info('Already logged', 'Today is already a period day.');
  safely(() => {
    store.periods.push({ start: ds(t), end: null });
    const rec = store.days[ds(t)];
    if (rec) rec.type = 'period';
    store.save();
  });
  render();
  toast('😑 Period started today');
}

function periodEnded() {
  const on = store.ongoing();
  if (!on) {
    return info('No period in progress', 'To change past dates, tap the period in History and choose Edit.');
  }
  const before = on.start;
  safely(() => { on.end = ds(today()); store.save(); });
  toast('😄 Period ended today');
  afterChange(before);
}

function pmsToday() {
  if (store.periodIndexOn(today()) !== null) {
    info('Period day', 'Today is logged as a period day.').then(() => openDay(today()));
    return;
  }
  openDay(today(), 'pms');
}

function checkPeriod(s, e, skip) {
  const end = e === null ? today() : e;
  if (end < s) return 'The end date is before the start date.';
  if (e === null && store.periods.some((p, i) => i !== skip && dn(p.start) > s)) {
    return 'Only the most recent period can be "still going".';
  }
  if (store.overlaps(s, end, skip)) return 'Those dates overlap another period in your history.';
  return null;
}

function periodSheet(title, start, end, ongoing) {   // -> Promise [start, end|null] or null
  return new Promise((resolve) => {
    let done = false;
    openSheet((s, close) => {
      const t = today();
      const st = start === undefined ? t : start;
      const en = end === undefined || end === null ? Math.min(st + 4, t) : end;
      const si = h('input', { type: 'date', max: ds(t), value: ds(st) });
      const ei = h('input', { type: 'date', max: ds(t), value: ds(en) });
      const go = h('input', { type: 'checkbox' });
      go.checked = !!ongoing; ei.disabled = !!ongoing;
      go.addEventListener('change', () => { ei.disabled = go.checked; });
      const err = h('p', { class: 'muted' });
      s.append(h('h3', { text: title }),
        h('label', { class: 'field', text: 'Start date' }), si,
        h('label', { class: 'field', text: 'End date' }), ei,
        h('label', { class: 'check' }, go, 'Still going (no end date yet)'), err,
        h('div', { class: 'actions' },
          h('button', { class: 'btn', text: 'Cancel', onclick: () => { close(); done = true; resolve(null); } }),
          h('button', { class: 'btn primary', text: 'Save', onclick: () => {
            if (!si.value || (!go.checked && !ei.value)) { err.textContent = 'Please pick the dates.'; return; }
            close(); done = true;
            resolve([dn(si.value), go.checked ? null : dn(ei.value)]);
          } })));
      const obs = new MutationObserver(() => { if (!s.isConnected) { obs.disconnect(); if (!done) resolve(null); } });
      obs.observe(document.body, { childList: true });
    });
  });
}

async function addPast() {
  const v = await periodSheet('Add a Past Period');
  if (!v) return;
  const err = checkPeriod(v[0], v[1], null);
  if (err) return info('Can\'t add this period', err);
  safely(() => { store.periods.push({ start: ds(v[0]), end: v[1] === null ? null : ds(v[1]) }); store.save(); });
  render();
  toast('Period added');
}

async function editPeriod(i) {
  const p = store.periods[i];
  const before = ongoingStart();
  const v = await periodSheet('Edit Period', dn(p.start), p.end ? dn(p.end) : null, p.end === null);
  if (!v) return;
  const err = checkPeriod(v[0], v[1], i);
  if (err) return info('Can\'t save these dates', err);
  safely(() => { p.start = ds(v[0]); p.end = v[1] === null ? null : ds(v[1]); store.save(); });
  afterChange(before);
}

async function deletePeriod(i) {
  const p = store.periods[i];
  const ok = await confirmBox('Delete period?',
    `Delete the period that started ${slash(dn(p.start))}?\nTags logged on days stay.`, 'Delete', 'danger');
  if (!ok) return;
  safely(() => { store.periods.splice(i, 1); store.save(); });
  render();
}

// ================================================================ day editor
function openDay(d, forceType) {
  let [typ, tags] = store.day(d);
  if (forceType) typ = forceType;
  const selected = new Set(tags);
  openSheet((s, close) => {
    const hint = h('p', { class: 'muted' });
    const seg = h('div', { class: 'seg' });
    const groupsBox = h('div');
    const segBtns = {};
    for (const [k, txt] of [['good', '🌿 Good Day'], ['pms', '🌙 PMS'], ['period', '🩸 Period']]) {
      segBtns[k] = h('button', { class: k, text: txt, onclick: () => { typ = k; paint(); } });
      seg.append(segBtns[k]);
    }

    function chip(g, t) {
      const b = h('button', { class: 'chip ' + g, text: `${t.emoji} ${t.name}` });
      b.dataset.name = t.name;
      let pressTimer = null, longPressed = false;
      if (!store.isDefault(t.name)) {   // long-press a custom tag to remove it from the list
        const startPress = () => {
          longPressed = false;
          pressTimer = setTimeout(async () => {
            longPressed = true;
            const ok = await confirmBox('Remove tag?', `Remove "${t.name}" from the tag list?\n` +
              'Days already logged with it keep it.', 'Remove', 'danger');
            if (ok) { safely(() => store.removeCustom(g, t.name)); selected.delete(t.name); build(); }
          }, 550);
        };
        const endPress = () => clearTimeout(pressTimer);
        b.addEventListener('touchstart', startPress, { passive: true });
        b.addEventListener('touchend', endPress);
        b.addEventListener('touchmove', endPress, { passive: true });
        b.addEventListener('contextmenu', (e) => e.preventDefault());
      }
      b.addEventListener('click', () => {
        if (longPressed) { longPressed = false; return; }
        if (selected.has(t.name)) selected.delete(t.name); else selected.add(t.name);
        paint();
      });
      return b;
    }

    function build() {
      groupsBox.innerHTML = '';
      for (const g of ['good', 'pms', 'period']) {
        const note = g === 'good' ? '  (any day: log other conditions)' : '';
        groupsBox.append(h('div', { class: 'group-title', text: GROUP_TITLES[g] + note }));
        const wrap = h('div', { class: 'chipwrap' });
        wrap.dataset.group = g;
        for (const t of store.tagList(g)) wrap.append(chip(g, t));
        wrap.append(h('button', { class: 'chip add', text: '➕ Custom Tag', onclick: () => addCustomTag(g) }));
        groupsBox.append(wrap);
      }
      paint();
    }

    function paint() {
      for (const [k, b] of Object.entries(segBtns)) b.classList.toggle('on', k === typ);
      for (const wrap of groupsBox.querySelectorAll('.chipwrap')) {
        const g = wrap.dataset.group, on = g === 'good' || g === typ;
        for (const b of wrap.querySelectorAll('.chip')) {
          b.disabled = !on;
          if (b.dataset.name) b.classList.toggle('on', selected.has(b.dataset.name));
        }
      }
      hint.textContent = {
        good: 'A normal day. You can still log other conditions below.',
        pms: 'Marked as a PMS day (yellow on the calendar).',
        period: 'Marked as a period day. Days next to an existing period join it.',
      }[typ];
    }

    function addCustomTag(g) {
      openSheet((s2, close2) => {
        let emoji = '🔥';
        const name = h('input', { type: 'text', placeholder: 'e.g. Back Pain', maxlength: '30' });
        const own = h('input', { type: 'text', placeholder: 'or type any emoji', maxlength: '8' });
        const preview = h('span', { class: `chip on ${g}` });
        const grid = h('div', { class: 'emojis' });
        const upd = () => {
          preview.textContent = `${emoji} ${name.value.trim() || 'Tag Name'}`;
          for (const b of grid.children) b.classList.toggle('on', b.textContent === emoji);
        };
        for (const e of EMOJI_CHOICES) {
          grid.append(h('button', { text: e, onclick: () => { emoji = e; own.value = ''; upd(); } }));
        }
        name.addEventListener('input', upd);
        own.addEventListener('input', () => { if (own.value.trim()) { emoji = own.value.trim(); upd(); } });
        s2.append(h('h3', { text: `New tag for ${GROUP_TITLES[g]}` }),
          h('label', { class: 'field', text: 'Name' }), name,
          h('label', { class: 'field', text: 'Pick an emoji' }), grid, own,
          h('label', { class: 'field', text: 'Preview' }), preview,
          h('div', { class: 'actions' },
            h('button', { class: 'btn', text: 'Cancel', onclick: close2 }),
            h('button', { class: 'btn primary', text: 'Add Tag', onclick: () => {
              const n = name.value.trim();
              if (!n) return info('Name needed', 'Please type a name for the tag.');
              const ok = safely(() => store.addCustom(g, emoji, n));
              if (!ok) return info('Tag exists', `A tag called "${n}" already exists.`);
              selected.add(n); close2(); build();
            } })));
        upd();
      });
    }

    s.append(h('h3', { text: longDate(d) }), seg, hint, groupsBox,
      h('div', { class: 'actions' },
        h('button', { class: 'btn', text: 'Cancel', onclick: close }),
        h('button', { class: 'btn primary', text: 'Save', onclick: () => {
          const allowed = new Set();
          for (const g of ['good', typ]) for (const t of store.tagList(g)) allowed.add(t.name);
          const out = [];
          for (const g of ['good', 'pms', 'period']) {
            for (const t of store.tagList(g)) {
              if (selected.has(t.name) && allowed.has(t.name) && !out.includes(t.name)) out.push(t.name);
            }
          }
          const before = ongoingStart();
          const err = safely(() => store.setDay(d, typ, out));
          if (err) return info('Can\'t change this day', err);
          close();
          afterChange(before);
        } })));
    build();
  });
}

// ================================================================ backup, restore, import
function lastBackupText() {
  if (!meta.lastBackup) return 'Never backed up';
  const n = today() - meta.lastBackup;
  return n <= 0 ? 'Last backup: today' : n === 1 ? 'Last backup: yesterday' : `Last backup: ${n} days ago`;
}

async function backupNow() {
  const name = `PersonalCare Backup ${ds(today())}.json`;
  const file = new File([JSON.stringify(store.toDict(), null, 1)], name, { type: 'application/json' });
  const done = () => { meta.lastBackup = today(); saveMeta(); render(); };
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });   // iPhone: choose "Save to Files"
      done(); toast('💾 Backup saved');
    } catch (e) {
      if (e.name !== 'AbortError') info('Backup not saved', e.message);
    }
  } else {                                        // computers: download the file
    const url = URL.createObjectURL(file);
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    done(); toast('💾 Backup downloaded');
  }
}

async function backupReminder() {
  const v = await ask('🌸 Period logged',
    `Good time for a backup.\n${lastBackupText()}.\n\nTap "Back up now", then choose "Save to Files" ` +
    '(for example iCloud Drive › PersonalCare).',
    [{ text: 'Later', value: false }, { text: 'Back up now', value: true, cls: 'primary' }]);
  if (v) backupNow();
}

async function restoreBackup() {
  const file = await pickFile();
  if (!file) return;
  let d, tmp;
  try {
    d = JSON.parse(await file.text());
    tmp = new Store(); tmp.fromDict(d);
  } catch (e) {
    return info('Can\'t restore this file', 'This doesn\'t look like a PersonalCare backup file.\n\n' + e.message);
  }
  const ok = await confirmBox('Replace everything?',
    `Replace everything in the app with this backup?\n(${plural(tmp.periods.length, 'period')}, ` +
    `${plural(Object.keys(tmp.days).length, 'logged day')})\n\nTip: back up your current data first if you're not sure.`,
    'Replace', 'danger');
  if (!ok) return;
  safely(() => { store.fromDict(d); store.save(); });
  render();
  toast('♻️ Backup restored');
}

async function importHistory() {
  const file = await pickFile();
  if (!file) return;
  let res;
  try { res = await importHistoryFile(file); } catch (e) { return info('Could not read that file', e.message); }
  const ranges = res.ranges;
  const fresh = ranges.filter(([s, e]) => !store.overlaps(s, e));
  const skipped = ranges.length - fresh.length;
  let msg = `Found ${plural(ranges.length, 'period')}, from ${slash(ranges[0][0])} to ${slash(ranges[ranges.length - 1][0])}.`;
  if (res.notes.length) msg += '\n\n' + res.notes.join('\n');
  let choice;
  if (store.periods.length) {
    msg += `\n\nAdd: adds ${fresh.length} new period(s)` + (skipped ? `, skips ${skipped} that overlap ones you already have.` : '.') +
           '\nReplace: your current periods are swapped for these (day tags are kept).';
    choice = await ask('Import period history', msg, [
      { text: 'Add to my history', value: 'add', cls: 'primary' },
      { text: 'Replace my history', value: 'replace', cls: 'danger' },
      { text: 'Cancel', value: null }]);
  } else {
    choice = await ask('Import period history', msg, [
      { text: 'Cancel', value: null }, { text: 'Import', value: 'add', cls: 'primary' }]);
  }
  if (!choice) return;
  let n;
  if (choice === 'add') {
    if (!fresh.length) return info('Nothing to add', 'Every period in the file is already in your history.');
    safely(() => { for (const [s, e] of fresh) store.periods.push({ start: ds(s), end: ds(e) }); store.save(); });
    n = fresh.length;
  } else {
    safely(() => { store.periods = ranges.map(([s, e]) => ({ start: ds(s), end: ds(e) })); store.save(); });
    n = ranges.length;
  }
  render();
  info('Imported', `Imported ${plural(n, 'period')}.`);
}

// ================================================================ optional app lock
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function hashPin(pin, saltB64) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: unb64(saltB64), iterations: 150000 }, key, 256);
  return b64(bits);
}
const lockAvailable = () => !!(window.crypto && crypto.subtle);

function showLock() {
  if (!meta.lock || $('#lock')) return;
  let entered = '';
  const dots = h('div', { class: 'dots' }, [0, 1, 2, 3].map(() => h('i')));
  const err = h('div', { class: 'err' });
  const lock = h('div', { id: 'lock' }, h('div', { text: '🌸', class: 'big' }),
    h('h2', { text: 'Enter passcode' }), dots, err);
  const paint = () => [...dots.children].forEach((d, i) => d.classList.toggle('f', i < entered.length));
  const press = async (k) => {
    if (entered.length >= 4) return;
    entered += k; paint();
    if (entered.length === 4) {
      const ok = (await hashPin(entered, meta.lock.salt)) === meta.lock.hash;
      if (ok) { lock.remove(); return; }
      err.textContent = 'Wrong passcode'; dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
      entered = ''; setTimeout(paint, 150);
    }
  };
  const pad = h('div', { class: 'pad' });
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) pad.append(h('button', { text: k, onclick: () => press(k) }));
  pad.append(h('button', { class: 'plain', text: 'Forgot?', onclick: forgotPin }),
    h('button', { text: '0', onclick: () => press('0') }),
    h('button', { class: 'plain', text: '⌫', onclick: () => { entered = entered.slice(0, -1); paint(); } }));
  lock.append(pad);
  document.body.append(lock);
}

async function forgotPin() {
  const ok = await confirmBox('Forgot your passcode?',
    'The passcode can\'t be recovered. You can reset the app: this ERASES all data on this phone ' +
    'and removes the passcode. Afterwards, restore your latest backup from Files.', 'Erase and reset', 'danger');
  if (!ok) return;
  const sure = await confirmBox('Are you sure?', 'All periods and logged days on this phone will be deleted.',
    'Yes, erase everything', 'danger');
  if (!sure) return;
  localStorage.removeItem(DATA_KEY); localStorage.removeItem(PREV_KEY);
  meta = {}; saveMeta();
  store.fromDict({ periods: [] });
  const l = $('#lock'); if (l) l.remove();
  render();
}

function pinSheet(title, note) {       // -> Promise "1234" or null
  return new Promise((resolve) => {
    let done = false;
    openSheet((s, close) => {
      const a = h('input', { type: 'password', inputmode: 'numeric', maxlength: '4', placeholder: '4 digits', autocomplete: 'off' });
      const b = h('input', { type: 'password', inputmode: 'numeric', maxlength: '4', placeholder: 'Same 4 digits again', autocomplete: 'off' });
      const err = h('p', { class: 'muted' });
      s.append(h('h3', { text: title }), h('p', { text: note }), a, h('div', { class: 'field' }), b, err,
        h('div', { class: 'actions' },
          h('button', { class: 'btn', text: 'Cancel', onclick: () => { done = true; close(); resolve(null); } }),
          h('button', { class: 'btn primary', text: 'Set passcode', onclick: () => {
            if (!/^\d{4}$/.test(a.value)) { err.textContent = 'Please use exactly 4 digits.'; return; }
            if (a.value !== b.value) { err.textContent = 'The two passcodes are different.'; return; }
            done = true; close(); resolve(a.value);
          } })));
      const obs = new MutationObserver(() => { if (!s.isConnected) { obs.disconnect(); if (!done) resolve(null); } });
      obs.observe(document.body, { childList: true });
      setTimeout(() => a.focus(), 250);
    });
  });
}

async function lockSettings() {
  if (!lockAvailable()) {
    return info('Not available here', 'The app lock needs the app to be opened from its https:// address (as installed on your iPhone).');
  }
  if (!meta.lock) {
    const pin = await pinSheet('Turn on app lock',
      'The app will ask for this passcode when you open it, and after 1 minute in the background.\n\n' +
      'This keeps casual eyes out. It does not encrypt your data. If you forget it, the only way back in is to ' +
      'erase the app\'s data and restore a backup.');
    if (!pin) return;
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    meta.lock = { salt, hash: await hashPin(pin, salt) };
    saveMeta(); render(); toast('🔒 App lock on');
  } else {
    const v = await ask('App lock is on', 'Change or turn off the passcode?', [
      { text: 'Change passcode', value: 'change' }, { text: 'Turn off', value: 'off', cls: 'danger' },
      { text: 'Cancel', value: null }]);
    if (!v) return;
    if (v === 'off') { meta.lock = null; saveMeta(); render(); toast('🔓 App lock off'); return; }
    const pin = await pinSheet('New passcode', 'Choose a new 4-digit passcode.');
    if (!pin) return;
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    meta.lock = { salt, hash: await hashPin(pin, salt) };
    saveMeta(); toast('🔒 Passcode changed');
  }
}

// ================================================================ updates (only when asked)
function swMessage(msg) {
  return new Promise((resolve) => {
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!sw) return resolve(null);
    const ch = new MessageChannel();
    ch.port1.onmessage = (e) => resolve(e.data);
    sw.postMessage(msg, [ch.port2]);
    setTimeout(() => resolve(null), 3000);
  });
}

async function refreshUpdateStatus() {
  const st = await swMessage('status');
  if (!st) return;
  ui.pinned = st.pinned;
  ui.updateReady = st.latest !== st.pinned ? st.latest : null;
  if (ui.tab === 'more') render();
}

async function checkForUpdate() {
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
    return info('Updates', 'Updates work once the app is installed from its https:// address.');
  }
  if (!navigator.onLine) return info('You\'re offline', 'Connect to the internet to check for an update.');
  if (!ui.updateReady) {
    toast('Checking…');
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
      const w = reg.installing;
      if (w) {
        await new Promise((res) => {
          w.addEventListener('statechange', () => { if (w.state === 'activated' || w.state === 'redundant') res(); });
          setTimeout(res, 20000);
        });
      }
    } catch (e) {
      return info('Could not check', 'The update check didn\'t work. Try again later.\n\n' + e.message);
    }
    await refreshUpdateStatus();
  }
  if (!ui.updateReady) return info('Up to date', `You have the latest version (${ui.pinned || APP_VERSION}).`);
  const ok = await confirmBox('Update available', `Version ${ui.updateReady} is ready. Update now?\n` +
    'Your data is not touched by updates.', 'Update now');
  if (!ok) return;
  await swMessage('apply-update');
  location.reload();
}

// ================================================================ screens
function render() {
  const scr = $('#screen');
  scr.innerHTML = '';
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === ui.tab);
  if (ui.tab === 'home') renderHome(scr);
  else if (ui.tab === 'history') renderHistory(scr);
  else renderMore(scr);
}

function card(title, value, sub, cls) {
  return h('div', { class: 'card ' + (cls || '') },
    h('div', { class: 'k', text: title }), h('div', { class: 'v', text: value }), h('div', { class: 's', text: sub }));
}

function renderHome(scr) {
  const t = today();
  scr.append(h('div', { class: 'hello' },
    h('div', {}, h('h1', { text: GREETING }), h('div', { class: 'date', text: longDate(t) }))));

  if (!store.periods.length) {
    scr.append(h('div', { class: 'banner' }, 'Add your first period, or import your history in More.',
      h('button', { class: 'btn small', text: 'Import', onclick: () => { ui.tab = 'more'; render(); } })));
  }

  const s = store.stats();
  const cur = s.current;
  // next period card
  let nv = '—', nsub = 'needs a few periods';
  if (s.next !== null) {
    const [lo, hi] = s.range;
    let rng = null;
    if (hi !== null && hi !== lo) {
      const [ly, lm] = ymd(lo), [hy, hm] = ymd(hi);
      rng = ly === hy && lm === hm ? `${nice(lo)}–${ymd(hi)[2]}` : `${nice(lo)}–${nice(hi)}`;
    }
    if (store.ongoing()) { nv = 'On period'; nsub = `day ${t - cur.start + 1} of your period`; }
    else if (s.late) { nv = 'Any day now'; nsub = `${plural(s.late, 'day')} later than usual`; }
    else {
      const n = s.next - t;
      let when = n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
      if (s.pastUsual) {
        when = `${plural(s.pastUsual, 'day')} later than usual`;
        if (hi === null) { nv = 'Any day now'; nsub = 'longer than almost all past cycles'; rng = null; }
      }
      if (nv === '—') {
        nv = nice(s.next);
        nsub = [when, rng ? `likely ${rng}` : ''].filter(Boolean).join(' · ') + (s.pmsWeight ? ' 🌙' : '');
      }
    }
  }
  const next = card('🟠 Next Period (Predicted)', nv, nsub, 'next');
  if (s.basis) {
    next.prepend(h('button', { class: 'why', text: 'Why?' }));
    next.addEventListener('click', () => info('How this date was worked out', s.basis +
      (s.pmsWeight ? '\n\n🌙 means PMS is part of this prediction.' : '') +
      '\n\nThe calendar shows your next 6 predicted periods. "Predicted (PMS)" uses your PMS day; ' +
      '"Predicted (cycle)" adds your typical cycle each time. Later ones are fainter because they are less ' +
      'certain: one long cycle moves all the periods after it.'));
  }
  const n = s.pmsCycles;
  const pmsSub = s.pmsLead
    ? (n >= Store.PMS_FULL ? `before period · from ${n} cycles` : `before period · learning (${n} of ${Store.PMS_FULL} cycles)`)
    : `log PMS days to learn (${n} of ${Store.PMS_FULL} cycles)`;
  scr.append(h('div', { class: 'cards' },
    next,
    card('🟢 Current Cycle', cur ? `Day ${cur.length}` : '—', cur ? `started ${nice(cur.start)}` : 'log your first period'),
    card('🕖 Typical Cycle', s.cycle ? `${s.cycle} days` : '—', 'median of last 12'),
    card('🩸 Typical Period', s.pdays ? `${s.pdays} days` : '—', 'median of last 12'),
    card('🌙 PMS Usually Starts', s.pmsLead ? `~${s.pmsLead} days` : '—', pmsSub, 'pmscard')));

  scr.append(h('div', { class: 'quick' },
    h('button', { class: 'btn primary', text: '😑 Period Started Today', onclick: periodStarted }),
    h('button', { class: 'btn', text: '😄 Period Ended Today', onclick: periodEnded }),
    h('button', { class: 'btn pms', text: '😠 PMS Today', onclick: pmsToday }),
    h('button', { class: 'btn', text: '➕ Add Past Period', onclick: addPast })));

  scr.append(renderCalendar());
}

function renderCalendar() {
  const t = today();
  const pred = store.predictedDays();
  const panel = h('div', { class: 'panel' });
  const shift = (k) => {
    let m = ui.m + k;
    ui.y += Math.floor((m - 1) / 12); ui.m = ((m - 1) % 12 + 12) % 12 + 1;
    render();
  };
  const [ty, tm] = ymd(t);
  panel.append(h('div', { class: 'panel-head' },
    h('h3', { class: 'cal-month', text: `${MONTHS[ui.m - 1]} ${ui.y}` }),
    h('button', { class: 'btn small', text: '‹', 'aria-label': 'Previous month', onclick: () => shift(-1) }),
    h('button', { class: 'btn small', text: 'Today', onclick: () => { ui.y = ty; ui.m = tm; render(); } }),
    h('button', { class: 'btn small', text: '›', 'aria-label': 'Next month', onclick: () => shift(1) })));
  const grid = h('div', { class: 'cal-grid' });
  for (const w of ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']) grid.append(h('div', { class: 'wd', text: w }));
  const first = dnFromYMD(ui.y, ui.m, 1);
  const lead = (weekday(first) + 6) % 7;           // Monday first
  for (let i = 0; i < lead; i++) grid.append(h('div'));
  const last = dnFromYMD(ui.m === 12 ? ui.y + 1 : ui.y, ui.m === 12 ? 1 : ui.m + 1, 1) - 1;
  for (let d = first; d <= last; d++) {
    const [typ, tags] = store.day(d);
    let cls = 'cal-day';
    if (typ === 'period') cls += ' period';
    else if (typ === 'pms') cls += ' pms';
    else if (pred.has(d)) cls += pred.get(d).kind === 'pms' ? ' pred pred-pms' : ' pred pred-cycle';
    if (d === t) cls += ' today';
    if (d > t) cls += ' future';
    const b = h('button', { class: cls, text: String(ymd(d)[2]) });
    if (typ === 'good' && pred.has(d)) b.style.opacity = String(FADE[Math.min(pred.get(d).k, FADE.length - 1)]);
    if (tags.length) b.append(h('span', { class: 'dot' }));
    if (d <= t) b.addEventListener('click', () => openDay(d));
    grid.append(b);
  }
  let sx = null, sy = null;                        // swipe left/right to change month
  grid.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  grid.addEventListener('touchend', (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) shift(dx < 0 ? 1 : -1);
  });
  panel.append(grid, h('div', { class: 'legend' },
    h('span', {}, h('i', { class: 'lp' }), 'Period'), h('span', {}, h('i', { class: 'lm' }), 'PMS'),
    h('span', {}, h('i', { class: 'lc' }), 'Predicted (cycle)'), h('span', {}, h('i', { class: 'lf' }), 'Predicted (PMS)'),
    h('span', { text: '• has tags · fainter = further ahead · tap a day to log it' })));
  return panel;
}

function renderHistory(scr) {
  const cyc = store.cycles();
  scr.append(h('h2', { class: 'title', text: '📖 History' }));
  const panel = h('div', { class: 'panel' });
  panel.append(h('div', { class: 'panel-head' },
    h('div', { class: 'muted', text: cyc.length ? `${plural(cyc.length, 'period')} since ${ymd(cyc[cyc.length - 1].start)[0]}` : 'No periods yet' }),
    h('button', { class: 'btn small', text: '➕ Add', onclick: addPast })));
  panel.append(h('div', { class: 'legend' },
    h('span', {}, h('i', { class: 'lp' }), 'Period days'), h('span', { text: 'Grey bar = cycle length · tap a period to edit' })));
  for (const c of cyc) {
    const row = h('div', { class: 'hrow' + (c.current ? ' current' : '') });
    const endTxt = c.current ? 'Today' : slash(c.cycleEnd);
    row.append(h('div', { class: 'top' }, h('span', { class: 'dates', text: `${slash(c.start)}  –  ${endTxt}` }),
      c.current ? h('span', { class: 'tagchip period', text: 'now' }) : null));
    const len = Math.max(c.length, 1);
    const track = h('div', { class: 'track' });
    track.style.width = `calc((100% - 40px) * ${Math.min(len, 60) / 60})`;
    const fill = h('div', { class: 'fill', text: String(c.pdays) });
    fill.style.width = `${Math.min(100, (c.pdays / len) * 100)}%`;
    track.append(fill);
    row.append(h('div', { class: 'bar' }, track,
      h('span', { class: 'len' + (c.length > 40 && !c.current ? ' long' : ''), text: String(c.length) })));
    const tags = Object.entries(c.tags).sort((a, b) => b[1] - a[1]);
    if (tags.length) {
      row.append(h('div', { class: 'chips' }, tags.map(([name, k]) =>
        h('span', { class: 'tagchip ' + store.tagKind(name), text: `${store.emojiFor(name)} ${name} ×${k}` }))));
    }
    row.addEventListener('click', async () => {
      const v = await ask(`Period from ${slash(c.start)}`, null, [
        { text: '✏️ Edit dates', value: 'edit' }, { text: '🗑️ Delete', value: 'del', cls: 'danger' },
        { text: 'Cancel', value: null }]);
      if (v === 'edit') editPeriod(c.index);
      else if (v === 'del') deletePeriod(c.index);
    });
    panel.append(row);
  }
  scr.append(panel);
}

function listButton(icon, title, sub, onclick) {
  return h('button', { onclick }, h('span', { text: icon }),
    h('span', {}, title, sub ? h('span', { class: 'sub', text: sub }) : null), h('span', { class: 'go', text: '›' }));
}

function renderMore(scr) {
  scr.append(h('h2', { class: 'title', text: '⚙️ More' }));
  scr.append(h('div', { class: 'list-title', text: 'Backup & data' }));
  scr.append(h('div', { class: 'list' },
    listButton('💾', 'Back up now', lastBackupText() + ' · save the file to Files', backupNow),
    listButton('♻️', 'Restore from backup', 'Replace everything with a backup file', restoreBackup),
    listButton('📥', 'Import period history', 'Excel, CSV or a PC backup', importHistory)));
  scr.append(h('div', { class: 'list-title', text: 'Privacy' }));
  scr.append(h('div', { class: 'list' },
    listButton('🔒', 'App lock', meta.lock ? 'On · 4-digit passcode' : 'Off · optional passcode', lockSettings),
    listButton('🛡️', 'Where is my data?', 'Only on this iPhone', () => info('Where is my data?',
      'Everything you log is saved only inside this app on this iPhone.\n\n' +
      'The app makes no internet connections: a security rule in the app blocks them. The website you ' +
      'installed it from only gave you the app itself; it never sees your data.\n\n' +
      'Deleting the app from the Home Screen deletes its data, so keep a backup in Files (iCloud Drive is a good place).'))));
  scr.append(h('div', { class: 'list-title', text: 'App' }));
  scr.append(h('div', { class: 'list' },
    listButton('📈', 'How predictions work', 'Calendar, late cycles and PMS', () => info('How predictions work',
      '1. Normal cycle: start of your last period + your typical cycle (median of the last 12). ' +
      'The likely range comes from how much your last 24 cycles varied.\n\n' +
      '2. Later than usual: the app looks only at your past cycles that lasted at least this long.\n\n' +
      '3. PMS started: the app learns how many days after PMS your period usually comes, and moves the ' +
      `prediction towards that. It blends PMS with the calendar until ${Store.PMS_FULL} cycles are logged, then it ` +
      'is fully PMS-based. Log the FIRST day you notice PMS each cycle.\n\nTap "Why?" on the Next Period card ' +
      'to see how today\'s date was worked out. Predictions are estimates, not medical advice.')),
    listButton('🔄', ui.updateReady ? `Update ready (version ${ui.updateReady})` : 'Check for update',
      `Version in use: ${ui.pinned || APP_VERSION} · only updates when you tap`, checkForUpdate)));
  scr.append(h('div', { class: 'about' }, `🌸 ${APP_NAME} · web ${ui.pinned || APP_VERSION}`, h('br'),
    'Private and offline. Nothing is sent over the internet.', h('br'), COPYRIGHT));
}

// ================================================================ no zooming
// iPhone ignores the page's "no zoom" setting, so double-tap and pinch are stopped here.
function blockZoom() {
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });   // pinch
  }
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  let lastEnd = 0;                                       // double-tap
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastEnd < 350 && !e.target.closest('input, textarea, select')) {
      e.preventDefault();
      const b = e.target.closest('button');              // quick second tap on a button still counts
      if (b && !b.disabled) b.click();
    }
    lastEnd = now;
  }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault());
}

// ================================================================ start
function start() {
  blockZoom();
  loadMeta();
  try { store.load(); } catch (e) {
    info('Could not read your data', 'Your saved data could not be read. Restore a backup in More.\n\n' + e.message);
  }
  const [y, m] = ymd(today());
  ui.y = y; ui.m = m;
  for (const b of document.querySelectorAll('#tabs button')) {
    b.addEventListener('click', () => { ui.tab = b.dataset.tab; render(); window.scrollTo(0, 0); });
  }
  render();
  showLock();

  let hiddenAt = 0, lastDay = today();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (meta.lock && Date.now() - hiddenAt > LOCK_AFTER_MS) showLock();
    if (today() !== lastDay) { lastDay = today(); render(); }   // opened on a new day
  });

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)
      .then(() => setTimeout(refreshUpdateStatus, 500)).catch(() => {});
  }
}

document.addEventListener('DOMContentLoaded', start);
