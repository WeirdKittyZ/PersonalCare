/* PersonalCare (iPhone web app) - importing old history.
   Reads files the person picks from the Files app. Everything happens on the
   device: files are never uploaded anywhere.
   Supported: PersonalCare / Period Tracker backups (.json), CSV, Excel (.xlsx). */
'use strict';

// ---------------------------------------------------------------- dates in cells
function cellDate(v, order = 'dmy') {
  if (typeof v === 'number' && v > 20000 && v < 80000) {    // Excel date number
    return dnFromYMD(1899, 12, 30) + Math.floor(v);
  }
  let s = String(v == null ? '' : v).trim();
  if (!s) return null;
  s = s.split('T')[0].split(' ')[0];
  for (const ch of ['.', '/', '年', '月']) s = s.split(ch).join('-');
  const parts = s.replace('日', '').split('-').filter(Boolean);
  if (parts.length !== 3 || !parts.every((x) => /^\d+$/.test(x))) return null;
  const [a, b, c] = parts.map(Number);
  const make = (y, m, d) => {
    const n = dnFromYMD(y, m, d);
    const [yy, mm, dd] = ymd(n);
    return yy === y && mm === m && dd === d ? n : null;
  };
  if (parts[0].length === 4) return make(a, b, c);
  if (parts[2].length !== 4) return null;
  return order === 'mdy' ? make(c, a, b) : make(c, b, a);
}

function dateOrder(values) {           // text like 05/01/2024: day/month or month/day?
  for (const v of values) {
    if (typeof v !== 'string') continue;
    const parts = v.trim().split(' ')[0].replace(/[.-]/g, '/').split('/').filter(Boolean);
    if (parts.length === 3 && parts[2].length === 4 && parts.every((x) => /^\d+$/.test(x))) {
      if (+parts[0] > 12) return 'dmy';
      if (+parts[1] > 12) return 'mdy';
    }
  }
  return 'dmy';
}

function findHeader(rows) {            // -> [header row, start col, end col, days col]
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const names = rows[i].map((c) => String(c == null ? '' : c).trim().toLowerCase());
    let start = null, end = null, days = null;
    names.forEach((n, j) => {
      if (!n || n.includes('cycle') || n.includes('周期')) return;
      if (start === null && ['start', 'begin', 'first day', '开始'].some((k) => n.includes(k))) start = j;
      else if (end === null && ['end', 'last day', '结束'].some((k) => n.includes(k))) end = j;
      else if (days === null && ['day', 'length', 'duration', '天'].some((k) => n.includes(k))) days = j;
    });
    if (start !== null) return [i, start, end, days];
  }
  return [null, null, null, null];
}

function mergeRanges(ranges) {         // sort, and join ranges that overlap or touch
  const out = [];
  for (const [s, e] of [...ranges].sort((x, y) => x[0] - y[0] || x[1] - y[1])) {
    if (out.length && s <= out[out.length - 1][1] + 1) {
      out[out.length - 1][1] = Math.max(out[out.length - 1][1], e);
    } else out.push([s, e]);
  }
  return out;
}

function importRows(rows) {
  let [hi, sc, ec, dc] = findHeader(rows);
  if (hi === null) { hi = -1; sc = 0; ec = 1; dc = 1; }   // no header: A = start, B = end or days
  const body = rows.slice(hi + 1).filter((r) => r && r.length > sc);
  const order = dateOrder(body.map((r) => r[sc]).concat(
    ec === null ? [] : body.filter((r) => r.length > ec).map((r) => r[ec])));
  const ranges = [];
  let noEnd = 0;
  for (const r of body) {
    const s = cellDate(r[sc], order);
    if (s === null) continue;
    let e = ec !== null && r.length > ec ? cellDate(r[ec], order) : null;
    if (e === null && dc !== null && r.length > dc) {
      const n = Math.trunc(parseFloat(String(r[dc]).trim()));
      if (n >= 1 && n <= 20) e = s + n - 1;
    }
    if (e === null) { e = s; noEnd++; }
    if (e < s || e - s > 20) continue;
    ranges.push([s, e]);
  }
  const notes = noEnd ? [`${noEnd} period(s) had no end date or length, so they are saved as 1 day. ` +
                         'You can fix them with Edit in History.'] : [];
  return { ranges: mergeRanges(ranges), notes };
}

// ---------------------------------------------------------------- CSV
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const count = (ch) => first.split(ch).length - 1;
  const delim = [',', ';', '\t'].sort((a, b) => count(b) - count(a))[0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// ---------------------------------------------------------------- Excel (.xlsx = zip of XML files)
async function unzip(buf) {
  const v = new DataView(buf), u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('This file is not a valid Excel (.xlsx) file.');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const files = {};
  for (let k = 0; k < count; k++) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true);
    const off = v.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    files[name] = { method, size, off };
    p += 46 + nlen + xlen + clen;
  }
  const read = async (name) => {
    const f = files[name];
    if (!f) return null;
    const start = f.off + 30 + v.getUint16(f.off + 26, true) + v.getUint16(f.off + 28, true);
    const data = u8.subarray(start, start + f.size);
    if (f.method === 0) return dec.decode(data);
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This iPhone can\'t open Excel files. Save the sheet as CSV and import that instead.');
    }
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return dec.decode(await new Response(stream).arrayBuffer());
  };
  return { names: Object.keys(files), read };
}

function colIndex(ref) {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
}

async function readXlsx(buf) {
  const zip = await unzip(buf);
  const parse = (xml) => new DOMParser().parseFromString(xml, 'application/xml');
  const shared = [];
  const ss = await zip.read('xl/sharedStrings.xml');
  if (ss) {
    for (const si of parse(ss).getElementsByTagName('si')) {
      shared.push([...si.getElementsByTagName('t')].map((t) => t.textContent).join(''));
    }
  }
  const sheets = zip.names.filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
    .sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10));
  let rows = [];
  for (const name of sheets) {
    rows = [];
    for (const r of parse(await zip.read(name)).getElementsByTagName('row')) {
      const row = [];
      for (const c of r.getElementsByTagName('c')) {
        const i = colIndex(c.getAttribute('r') || 'A1'), t = c.getAttribute('t');
        const vEl = c.getElementsByTagName('v')[0];
        let val = vEl ? vEl.textContent : null;
        if (t === 's') val = shared[parseInt(val, 10)];
        else if (t === 'inlineStr') val = [...c.getElementsByTagName('t')].map((x) => x.textContent).join('');
        else if (t !== 'str' && t !== 'b' && val !== null && val !== '') val = parseFloat(val);
        while (row.length < i) row.push(null);
        row[i] = val;
      }
      rows.push(row);
    }
    if (findHeader(rows)[0] !== null) break;      // use the first sheet with a "start" column
  }
  return rows;
}

// ---------------------------------------------------------------- entry point
async function importHistoryFile(file) {
  const name = file.name.toLowerCase();
  let result;
  if (name.endsWith('.json')) {
    const tmp = new Store();
    tmp.fromDict(JSON.parse(await file.text()));
    result = { ranges: tmp.periods.map((p) => [dn(p.start), p.end ? dn(p.end) : dn(p.start)]), notes: [] };
  } else if (name.endsWith('.xlsx') || name.endsWith('.xlsm')) {
    result = importRows(await readXlsx(await file.arrayBuffer()));
  } else if (name.endsWith('.zip') || name.endsWith('.xml')) {
    throw new Error('Apple Health exports are too large to read on the phone. Import the export.zip ' +
                    'in the PC app, then make a backup there and restore it here.');
  } else {
    result = importRows(parseCSV(await file.text()));
  }
  if (!result.ranges.length) {
    throw new Error('No periods were found in this file.\n\nFor Excel or CSV, use a column called ' +
                    '"Start" (period start dates) and a column called "End" (end dates) or "Days" ' +
                    '(how many days it lasted).');
  }
  return result;
}
