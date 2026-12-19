/* PersonalCare (iPhone web app) - screens and actions.
   Privacy: no network code anywhere in this app. The page's security rule
   (connect-src 'none' in index.html) also blocks any connection. */
'use strict';

const APP_VERSION = '1.2.0';
const META_KEY = 'pt_meta';
// The greeting and all other text are in i18n.js.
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
const info = (title, msg) => ask(title, msg, [{ text: tr('ok'), value: true, cls: 'primary' }]);
const confirmBox = (title, msg, okText = tr('ok'), cls = 'primary') =>
  ask(title, msg, [{ text: tr('cancel'), value: false }, { text: okText, value: true, cls }]);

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
    info(tr('couldNotSave'), tr('couldNotSaveMsg') + '\n\n' + e.message);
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
  if (on) return info(tr('alreadyStarted'), tr('alreadyStartedMsg', { date: slash(dn(on.start)) }));
  if (store.periodIndexOn(t) !== null) return info(tr('alreadyLogged'), tr('alreadyLoggedMsg'));
  safely(() => {
    store.periods.push({ start: ds(t), end: null });
    const rec = store.days[ds(t)];
    if (rec) rec.type = 'period';
    store.save();
  });
  render();
  toast(tr('toastStarted'));
}

function periodEnded() {
  const on = store.ongoing();
  if (!on) {
    return info(tr('noPeriod'), tr('noPeriodMsg'));
  }
  const before = on.start;
  safely(() => { on.end = ds(today()); store.save(); });
  toast(tr('toastEnded'));
  afterChange(before);
}

function pmsToday() {
  if (store.periodIndexOn(today()) !== null) {
    info(tr('periodDay'), tr('periodDayMsg')).then(() => openDay(today()));
    return;
  }
  openDay(today(), 'pms');
}

function checkPeriod(s, e, skip) {
  const end = e === null ? today() : e;
  if (end < s) return tr('errEndBefore');
  if (e === null && store.periods.some((p, i) => i !== skip && dn(p.start) > s)) {
    return tr('errOnlyRecent');
  }
  if (store.overlaps(s, end, skip)) return tr('errOverlap');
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
        h('label', { class: 'field', text: tr('startDate') }), si,
        h('label', { class: 'field', text: tr('endDate') }), ei,
        h('label', { class: 'check' }, go, tr('stillGoing')), err,
        h('div', { class: 'actions' },
          h('button', { class: 'btn', text: tr('cancel'), onclick: () => { close(); done = true; resolve(null); } }),
          h('button', { class: 'btn primary', text: tr('save'), onclick: () => {
            if (!si.value || (!go.checked && !ei.value)) { err.textContent = tr('pickDates'); return; }
            close(); done = true;
            resolve([dn(si.value), go.checked ? null : dn(ei.value)]);
          } })));
      const obs = new MutationObserver(() => { if (!s.isConnected) { obs.disconnect(); if (!done) resolve(null); } });
      obs.observe(document.body, { childList: true });
    });
  });
}

async function addPast() {
  const v = await periodSheet(tr('addPastTitle'));
  if (!v) return;
  const err = checkPeriod(v[0], v[1], null);
  if (err) return info(tr('cantAdd'), err);
  safely(() => { store.periods.push({ start: ds(v[0]), end: v[1] === null ? null : ds(v[1]) }); store.save(); });
  render();
  toast(tr('toastAdded'));
}

async function editPeriod(i) {
  const p = store.periods[i];
  const before = ongoingStart();
  const v = await periodSheet(tr('editTitle'), dn(p.start), p.end ? dn(p.end) : null, p.end === null);
  if (!v) return;
  const err = checkPeriod(v[0], v[1], i);
  if (err) return info(tr('cantSaveDates'), err);
  safely(() => { p.start = ds(v[0]); p.end = v[1] === null ? null : ds(v[1]); store.save(); });
  afterChange(before);
}

async function deletePeriod(i) {
  const p = store.periods[i];
  const ok = await confirmBox(tr('deleteTitle'),
    tr('deleteMsg', { date: slash(dn(p.start)) }), tr('delete'), 'danger');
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
    for (const [k, txt] of [['good', tr('segGood')], ['pms', tr('segPms')], ['period', tr('segPeriod')]]) {
      segBtns[k] = h('button', { class: k, text: txt, onclick: () => { typ = k; paint(); } });
      seg.append(segBtns[k]);
    }

    function chip(g, t) {
      const b = h('button', { class: 'chip ' + g, text: `${t.emoji} ${tagLabel(t.name)}` });
      b.dataset.name = t.name;
      let pressTimer = null, longPressed = false;
      if (!store.isDefault(t.name)) {   // long-press a custom tag to remove it from the list
        const startPress = () => {
          longPressed = false;
          pressTimer = setTimeout(async () => {
            longPressed = true;
            const ok = await confirmBox(tr('removeTag'), tr('removeTagMsg', { name: t.name }), tr('remove'), 'danger');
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
        const note = g === 'good' ? tr('goodNote') : '';
        groupsBox.append(h('div', { class: 'group-title', text: tr('group_' + g) + note }));
        const wrap = h('div', { class: 'chipwrap' });
        wrap.dataset.group = g;
        for (const t of store.tagList(g)) wrap.append(chip(g, t));
        wrap.append(h('button', { class: 'chip add', text: tr('customTagBtn'), onclick: () => addCustomTag(g) }));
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
        good: tr('hintGood'),
        pms: tr('hintPms'),
        period: tr('hintPeriod'),
      }[typ];
    }

    function addCustomTag(g) {
      openSheet((s2, close2) => {
        let emoji = '🔥';
        const name = h('input', { type: 'text', placeholder: tr('egBackPain'), maxlength: '30' });
        const own = h('input', { type: 'text', placeholder: tr('ownEmoji'), maxlength: '8' });
        const preview = h('span', { class: `chip on ${g}` });
        const grid = h('div', { class: 'emojis' });
        const upd = () => {
          preview.textContent = `${emoji} ${name.value.trim() || tr('tagNamePh')}`;
          for (const b of grid.children) b.classList.toggle('on', b.textContent === emoji);
        };
        for (const e of EMOJI_CHOICES) {
          grid.append(h('button', { text: e, onclick: () => { emoji = e; own.value = ''; upd(); } }));
        }
        name.addEventListener('input', upd);
        own.addEventListener('input', () => { if (own.value.trim()) { emoji = own.value.trim(); upd(); } });
        s2.append(h('h3', { text: tr('newTagFor', { group: tr('group_' + g) }) }),
          h('label', { class: 'field', text: tr('name') }), name,
          h('label', { class: 'field', text: tr('pickEmoji') }), grid, own,
          h('label', { class: 'field', text: tr('preview') }), preview,
          h('div', { class: 'actions' },
            h('button', { class: 'btn', text: tr('cancel'), onclick: close2 }),
            h('button', { class: 'btn primary', text: tr('addTag'), onclick: () => {
              const n = name.value.trim();
              if (!n) return info(tr('nameNeeded'), tr('nameNeededMsg'));
              const ok = safely(() => store.addCustom(g, emoji, n));
              if (!ok) return info(tr('tagExists'), tr('tagExistsMsg', { name: n }));
              selected.add(n); close2(); build();
            } })));
        upd();
      });
    }

    s.append(h('h3', { text: longDate(d) }), seg, hint, groupsBox,
      h('div', { class: 'actions' },
        h('button', { class: 'btn', text: tr('cancel'), onclick: close }),
        h('button', { class: 'btn primary', text: tr('save'), onclick: () => {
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
          if (err) return info(tr('cantChangeDay'), err);
          close();
          afterChange(before);
        } })));
    build();
  });
}

// ================================================================ backup, restore, import
function lastBackupText() {
  if (!meta.lastBackup) return tr('neverBackedUp');
  const n = today() - meta.lastBackup;
  return n <= 0 ? tr('lastBackupToday') : n === 1 ? tr('lastBackupYesterday') : tr('lastBackupDays', { n });
}

async function backupNow() {
  const name = `PersonalCare Backup ${ds(today())}.json`;
  const file = new File([JSON.stringify(store.toDict(), null, 1)], name, { type: 'application/json' });
  const done = () => { meta.lastBackup = today(); saveMeta(); render(); };
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });   // iPhone: choose "Save to Files"
      done(); toast(tr('backupSaved'));
    } catch (e) {
      if (e.name !== 'AbortError') info(tr('backupNotSaved'), e.message);
    }
  } else {                                        // computers: download the file
    const url = URL.createObjectURL(file);
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    done(); toast(tr('backupDownloaded'));
  }
}

async function backupReminder() {
  const v = await ask(tr('periodLogged'), tr('reminderMsg', { last: lastBackupText() }),
    [{ text: tr('later'), value: false }, { text: tr('backUpNow'), value: true, cls: 'primary' }]);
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
    return info(tr('cantRestore'), tr('notBackupLooks') + '\n\n' + e.message);
  }
  const ok = await confirmBox(tr('replaceAll'),
    tr('replaceAllMsg', { n: tmp.periods.length, m: Object.keys(tmp.days).length }),
    tr('replace'), 'danger');
  if (!ok) return;
  safely(() => { store.fromDict(d); store.save(); });
  render();
  toast(tr('restoredToast'));
}

async function importHistory() {
  const file = await pickFile();
  if (!file) return;
  let res;
  try { res = await importHistoryFile(file); } catch (e) { return info(tr('couldNotRead'), e.message); }
  const ranges = res.ranges;
  const fresh = ranges.filter(([s, e]) => !store.overlaps(s, e));
  const skipped = ranges.length - fresh.length;
  let msg = tr('foundMsg', { n: ranges.length, d1: slash(ranges[0][0]), d2: slash(ranges[ranges.length - 1][0]) });
  if (res.notes.length) msg += '\n\n' + res.notes.join('\n');
  let choice;
  if (store.periods.length) {
    msg += '\n\n' + (skipped ? tr('addSkip', { n: fresh.length, m: skipped }) : tr('addOnly', { n: fresh.length })) +
           '\n' + tr('replaceExplain');
    choice = await ask(tr('importTitle'), msg, [
      { text: tr('addToHistory'), value: 'add', cls: 'primary' },
      { text: tr('replaceHistory'), value: 'replace', cls: 'danger' },
      { text: tr('cancel'), value: null }]);
  } else {
    choice = await ask(tr('importTitle'), msg, [
      { text: tr('cancel'), value: null }, { text: tr('import'), value: 'add', cls: 'primary' }]);
  }
  if (!choice) return;
  let n;
  if (choice === 'add') {
    if (!fresh.length) return info(tr('nothingToAdd'), tr('nothingToAddMsg'));
    safely(() => { for (const [s, e] of fresh) store.periods.push({ start: ds(s), end: ds(e) }); store.save(); });
    n = fresh.length;
  } else {
    safely(() => { store.periods = ranges.map(([s, e]) => ({ start: ds(s), end: ds(e) })); store.save(); });
    n = ranges.length;
  }
  render();
  info(tr('imported'), tr('importedMsg', { n }));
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
    h('h2', { text: tr('enterPasscode') }), dots, err);
  const paint = () => [...dots.children].forEach((d, i) => d.classList.toggle('f', i < entered.length));
  const press = async (k) => {
    if (entered.length >= 4) return;
    entered += k; paint();
    if (entered.length === 4) {
      const ok = (await hashPin(entered, meta.lock.salt)) === meta.lock.hash;
      if (ok) { lock.remove(); return; }
      err.textContent = tr('wrongPasscode'); dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
      entered = ''; setTimeout(paint, 150);
    }
  };
  const pad = h('div', { class: 'pad' });
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) pad.append(h('button', { text: k, onclick: () => press(k) }));
  pad.append(h('button', { class: 'plain', text: tr('forgot'), onclick: forgotPin }),
    h('button', { text: '0', onclick: () => press('0') }),
    h('button', { class: 'plain', text: '⌫', onclick: () => { entered = entered.slice(0, -1); paint(); } }));
  lock.append(pad);
  document.body.append(lock);
}

async function forgotPin() {
  const ok = await confirmBox(tr('forgotTitle'), tr('forgotMsg'), tr('eraseReset'), 'danger');
  if (!ok) return;
  const sure = await confirmBox(tr('areYouSure'), tr('areYouSureMsg'), tr('yesErase'), 'danger');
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
      const a = h('input', { type: 'password', inputmode: 'numeric', maxlength: '4', placeholder: tr('pin4'), autocomplete: 'off' });
      const b = h('input', { type: 'password', inputmode: 'numeric', maxlength: '4', placeholder: tr('pinAgain'), autocomplete: 'off' });
      const err = h('p', { class: 'muted' });
      s.append(h('h3', { text: title }), h('p', { text: note }), a, h('div', { class: 'field' }), b, err,
        h('div', { class: 'actions' },
          h('button', { class: 'btn', text: tr('cancel'), onclick: () => { done = true; close(); resolve(null); } }),
          h('button', { class: 'btn primary', text: tr('setPasscode'), onclick: () => {
            if (!/^\d{4}$/.test(a.value)) { err.textContent = tr('pinExact'); return; }
            if (a.value !== b.value) { err.textContent = tr('pinDiff'); return; }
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
    return info(tr('notAvailable'), tr('notAvailableMsg'));
  }
  if (!meta.lock) {
    const pin = await pinSheet(tr('lockTurnOn'), tr('lockTurnOnMsg'));
    if (!pin) return;
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    meta.lock = { salt, hash: await hashPin(pin, salt) };
    saveMeta(); render(); toast(tr('lockOnToast'));
  } else {
    const v = await ask(tr('lockIsOn'), tr('lockIsOnMsg'), [
      { text: tr('changePin'), value: 'change' }, { text: tr('turnOff'), value: 'off', cls: 'danger' },
      { text: tr('cancel'), value: null }]);
    if (!v) return;
    if (v === 'off') { meta.lock = null; saveMeta(); render(); toast(tr('lockOffToast')); return; }
    const pin = await pinSheet(tr('newPin'), tr('newPinMsg'));
    if (!pin) return;
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    meta.lock = { salt, hash: await hashPin(pin, salt) };
    saveMeta(); toast(tr('pinChanged'));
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
    return info(tr('updates'), tr('updatesMsg'));
  }
  if (!navigator.onLine) return info(tr('offline'), tr('offlineMsg'));
  if (!ui.updateReady) {
    toast(tr('checking'));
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
      return info(tr('couldNotCheck'), tr('couldNotCheckMsg') + '\n\n' + e.message);
    }
    await refreshUpdateStatus();
  }
  if (!ui.updateReady) return info(tr('upToDate'), tr('upToDateMsg', { v: ui.pinned || APP_VERSION }));
  const ok = await confirmBox(tr('updateAvail'), tr('updateAvailMsg', { v: ui.updateReady }), tr('updateNow'));
  if (!ok) return;
  await swMessage('apply-update');
  location.reload();
}

// ================================================================ screens
function render() {
  const scr = $('#screen');
  scr.innerHTML = '';
  for (const b of document.querySelectorAll('#tabs button')) {
    b.classList.toggle('on', b.dataset.tab === ui.tab);
    b.lastChild.textContent = tr('tab_' + b.dataset.tab);
  }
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
    h('div', {}, h('h1', { text: tr('greeting') }), h('div', { class: 'date', text: longDate(t) }))));

  if (!store.periods.length) {
    scr.append(h('div', { class: 'banner' }, tr('firstBanner'),
      h('button', { class: 'btn small', text: tr('import'), onclick: () => { ui.tab = 'more'; render(); } })));
  }

  const s = store.stats();
  const cur = s.current;
  // next period card
  let nv = '—', nsub = tr('needsPeriods');
  if (s.next !== null) {
    const [lo, hi] = s.range;
    let rng = null;
    if (hi !== null && hi !== lo) {
      const [ly, lm] = ymd(lo), [hy, hm] = ymd(hi);
      rng = ly === hy && lm === hm ? `${nice(lo)}–${ymd(hi)[2]}${LANG === 'zh' ? '日' : ''}` : `${nice(lo)}–${nice(hi)}`;
    }
    if (store.ongoing()) { nv = tr('onPeriod'); nsub = tr('dayOfPeriod', { n: t - cur.start + 1 }); }
    else if (s.late) { nv = tr('anyDay'); nsub = tr('laterThanUsual', { n: s.late }); }
    else {
      const n = s.next - t;
      let when = n === 0 ? tr('today') : n === 1 ? tr('tomorrow') : tr('inDays', { n });
      if (s.pastUsual) {
        when = tr('laterThanUsual', { n: s.pastUsual });
        if (hi === null) { nv = tr('anyDay'); nsub = tr('longerAll'); rng = null; }
      }
      if (nv === '—') {
        nv = nice(s.next);
        nsub = [when, rng ? tr('likely', { range: rng }) : ''].filter(Boolean).join(' · ') + (s.pmsWeight ? ' 🌙' : '');
      }
    }
  }
  const next = card(tr('cardNext'), nv, nsub, 'next');
  if (s.basis) {
    next.prepend(h('button', { class: 'why', text: tr('why') }));
    next.addEventListener('click', () => info(tr('howWorked'), s.basis +
      (s.pmsWeight ? '\n\n' + tr('pmsPart') : '') +
      '\n\n' + tr('calendarExplain')));
  }
  const n = s.pmsCycles;
  const pmsSub = s.pmsLead
    ? (n >= Store.PMS_FULL ? tr('pmsSubFull', { n }) : tr('pmsSubLearning', { n, total: Store.PMS_FULL }))
    : tr('pmsSubLog', { n, total: Store.PMS_FULL });
  scr.append(h('div', { class: 'cards' },
    next,
    card(tr('cardCurrent'), cur ? tr('dayN', { n: cur.length }) : '—', cur ? tr('startedOn', { date: nice(cur.start) }) : tr('logFirst')),
    card(tr('cardCycle'), s.cycle ? tr('nDays', { n: s.cycle }) : '—', tr('median12')),
    card(tr('cardPeriod'), s.pdays ? tr('nDays', { n: s.pdays }) : '—', tr('median12')),
    card(tr('cardPms'), s.pmsLead ? tr('approxDays', { n: s.pmsLead }) : '—', pmsSub, 'pmscard')));

  scr.append(h('div', { class: 'quick' },
    h('button', { class: 'btn primary', text: tr('btnStarted'), onclick: periodStarted }),
    h('button', { class: 'btn', text: tr('btnEnded'), onclick: periodEnded }),
    h('button', { class: 'btn pms', text: tr('btnPms'), onclick: pmsToday }),
    h('button', { class: 'btn', text: tr('btnAddPast'), onclick: addPast })));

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
    h('h3', { class: 'cal-month', text: monthTitle(ui.y, ui.m) }),
    h('button', { class: 'btn small', text: '‹', 'aria-label': tr('prevMonth'), onclick: () => shift(-1) }),
    h('button', { class: 'btn small', text: tr('todayBtn'), onclick: () => { ui.y = ty; ui.m = tm; render(); } }),
    h('button', { class: 'btn small', text: '›', 'aria-label': tr('nextMonth'), onclick: () => shift(1) })));
  const grid = h('div', { class: 'cal-grid' });
  for (const w of weekdaysShort()) grid.append(h('div', { class: 'wd', text: w }));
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
    h('span', {}, h('i', { class: 'lp' }), tr('legPeriod')), h('span', {}, h('i', { class: 'lm' }), tr('legPms')),
    h('span', {}, h('i', { class: 'lc' }), tr('legPredCycle')), h('span', {}, h('i', { class: 'lf' }), tr('legPredPms')),
    h('span', { text: tr('legNote') })));
  return panel;
}

function renderHistory(scr) {
  const cyc = store.cycles();
  scr.append(h('h2', { class: 'title', text: tr('historyTitle') }));
  const panel = h('div', { class: 'panel' });
  panel.append(h('div', { class: 'panel-head' },
    h('div', { class: 'muted', text: cyc.length ? tr('periodsSince', { n: cyc.length, year: ymd(cyc[cyc.length - 1].start)[0] }) : tr('noPeriods') }),
    h('button', { class: 'btn small', text: tr('addBtn'), onclick: addPast })));
  panel.append(h('div', { class: 'legend' },
    h('span', {}, h('i', { class: 'lp' }), tr('periodDaysLeg')), h('span', { text: tr('historyLegend') })));
  for (const c of cyc) {
    const row = h('div', { class: 'hrow' + (c.current ? ' current' : '') });
    const endTxt = c.current ? tr('todayEnd') : slash(c.cycleEnd);
    row.append(h('div', { class: 'top' }, h('span', { class: 'dates', text: `${slash(c.start)}  –  ${endTxt}` }),
      c.current ? h('span', { class: 'tagchip period', text: tr('now') }) : null));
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
        h('span', { class: 'tagchip ' + store.tagKind(name), text: `${store.emojiFor(name)} ${tagLabel(name)} ×${k}` }))));
    }
    row.addEventListener('click', async () => {
      const v = await ask(tr('periodFrom', { date: slash(c.start) }), null, [
        { text: tr('editDates'), value: 'edit' }, { text: tr('deleteBtn'), value: 'del', cls: 'danger' },
        { text: tr('cancel'), value: null }]);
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
  scr.append(h('h2', { class: 'title', text: tr('moreTitle') }));
  scr.append(h('div', { class: 'list-title', text: tr('backupData') }));
  scr.append(h('div', { class: 'list' },
    listButton('💾', tr('backUpNow'), lastBackupText() + ' · ' + tr('saveToFiles'), backupNow),
    listButton('♻️', tr('restore'), tr('restoreSub'), restoreBackup),
    listButton('📥', tr('importHist'), tr('importSub'), importHistory)));
  scr.append(h('div', { class: 'list-title', text: tr('privacy') }));
  scr.append(h('div', { class: 'list' },
    listButton('🔒', tr('appLock'), meta.lock ? tr('lockOnSub') : tr('lockOffSub'), lockSettings),
    listButton('🛡️', tr('whereData'), tr('whereSub'), () => info(tr('whereData'), tr('whereMsg')))));
  scr.append(h('div', { class: 'list-title', text: tr('app') }));
  scr.append(h('div', { class: 'list' },
    listButton('🌐', tr('language').replace(/^🌐\s*/, ''), LANGS[LANG], chooseLanguage),
    listButton('📈', tr('howPred'), tr('howPredSub'), () => info(tr('howPred'), tr('howPredMsg', { total: Store.PMS_FULL }))),
    listButton('🔄', ui.updateReady ? tr('updateReady', { v: ui.updateReady }) : tr('checkUpdate'),
      tr('versionInUse', { v: ui.pinned || APP_VERSION }), checkForUpdate)));
  scr.append(h('div', { class: 'about' }, `🌸 ${APP_NAME} · web ${ui.pinned || APP_VERSION}`, h('br'),
    tr('privateOffline'), h('br'), COPYRIGHT));
}

async function chooseLanguage() {      // the choice is remembered on this device
  const v = await ask(tr('language'), null, [
    ...Object.entries(LANGS).map(([k, label]) => ({ text: (k === LANG ? '✓ ' : '') + label, value: k,
      cls: k === LANG ? 'primary' : '' })),
    { text: tr('cancel'), value: null }]);
  if (!v || v === LANG) return;
  setLang(v);
  render();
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
  applyLangToPage();
  blockZoom();
  loadMeta();
  try { store.load(); } catch (e) {
    info(tr('couldNotReadData'), tr('couldNotReadDataMsg') + '\n\n' + e.message);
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
