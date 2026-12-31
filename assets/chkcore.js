/* NSBulk: check a whole list of GSTINs or HSN / SAC codes (byof-bulkcheck, 28 Nov 2026). Pure, no screen: bulkcheck.js (the page)
   and node tests use it. The list comes from an Excel/CSV sheet (rows from NS.xlsx.read) or pasted text; the column with the codes
   is found by its heading (NSTpl.matchCols, the same heading matching as the import screen) or, with no heading, by what the cells hold.
   Every other column of the visitor's list is kept, and new columns are added after them. Nothing is sent anywhere: GSTINs are
   checked from the number itself (gstin.js), HSN / SAC codes against the site's own copy of the official lists (hsn.js data).
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function (G) {
  'use strict';
  var MAX = 5000;
  function s(v) { return String(v == null ? '' : v).trim(); }
  function en(k, v) { var x = EN[k] || k; Object.keys(v || {}).forEach(function (p) { x = x.split('{' + p + '}').join(v[p]); }); return x; }
  /* English words for node tests; the page passes NS.t, which has the same keys in every language */
  var EN = {
    'bl.dupof': 'Repeated: same as row {r}', 'bl.panalso': 'Same PAN also in row {r} (another registration)',
    'bl.empty': 'Empty: no code in this row',
    'bl.h.notlist': 'Not in the official HSN/SAC list', 'bl.h.near': 'Nearest heading: {c} {d}', 'bl.h.zero': 'Leading zero added ({c}): Excel drops it',
    'bl.h.pick': '{r}: depends on the description, pick the entry that fits', 'bl.h.none': 'No rate entry found for this code',
    'bl.h.svcexm': 'Some services of this heading are exempt (12/2017-CT(Rate) S. No. {n}): check which fits', 'bl.h.nil': 'Nil rate: {n}', 
    'bl.h.yourgst': 'Your GST {g}% is not a rate the notifications give for this code ({r})', 'bl.h.badgst': 'Your GST % "{g}" is not a number',
    'bl.h.svcpick': 'Service: the rate depends on the conditions written for it; open the code on this site'
  };

  /* ---------- the columns each kind of list can have (heading words, as in tplcore.js) ---------- */
  var COLS = {
    gstin: [
      { k: 'code', h: 'GSTIN', need: 1, a: ['gstin/uin', 'gstin uin', 'gst no', 'gst number', 'gstin no', 'gstin number', 'gst no.', 'party gstin', 'customer gstin', 'supplier gstin', 'buyer gstin', 'gstin of supplier', 'gstin of recipient', 'ctin', 'gst', 'gst in', 'gst registration no', 'gst reg no', 'uin'] },
      { k: 'name', h: 'Name', a: ['party', 'party name', 'customer', 'customer name', 'supplier', 'supplier name', 'trade name', 'legal name', 'trade/legal name', 'account name', 'ledger', 'ledger name', 'name of ledger', 'particulars', 'name of the party', 'name of party', 'name of supplier', 'buyer', 'firm name', 'business name', 'receiver name'] }],
    hsn: [
      { k: 'code', h: 'HSN or SAC', need: 1, a: ['hsn', 'sac', 'hsn code', 'sac code', 'hsn/sac', 'hsn / sac', 'hsn sac', 'hsn/sac code', 'hsn or sac code', 'hsn no', 'hsn number', 'tariff', 'tariff code', 'commodity code', 'hsn_sc', 'hsn code (goods)'] },
      { k: 'name', h: 'Item', a: ['item', 'item name', 'name', 'description', 'item description', 'product', 'product name', 'particulars', 'stock item', 'stock item name', 'service', 'goods', 'name of item', 'description of goods'] },
      { k: 'gst', h: 'GST %', a: ['gst rate', 'gst', 'tax %', 'tax rate', 'rate of tax', 'igst %', 'igst rate', 'gst%', 'gst rate %', 'rate %', 'integrated tax rate'] }]
  };
  var LOOKS = {
    gstin: function (v) { return /^[0-9]{2}[A-Z0-9]{11,14}$/.test(s(v).toUpperCase().replace(/[\s\-.]/g, '')); },
    hsn: function (v) { return /^[0-9]{2,8}$/.test(s(v).replace(/[\s.\-]/g, '')); }
  };

  /* ---------- pasted text -> rows ---------- */
  function textRows(text, kind) {
    var lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (!lines.length) return [];
    var tab = lines.some(function (l) { return l.indexOf('\t') >= 0; });
    if (tab) return lines.map(function (l) { return l.split('\t').map(s); });
    /* "Name, GSTIN" style: a comma or semicolon on most lines and the first line not a bare list of codes */
    var sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
    var withSep = lines.filter(function (l) { return l.indexOf(sep) >= 0; }).length;
    var parts0 = lines[0].split(sep).map(s), allCodes = parts0.every(function (p) { return !p || LOOKS[kind](p); });
    if (withSep >= lines.length * 0.6 && !(allCodes && lines.length === 1)) return csv(lines.join('\n'), sep);
    /* one code per line, or several codes on a line separated by spaces / commas (the old "Check many" box) */
    var out = [];
    lines.forEach(function (l) {
      var toks = l.split(/[\s,;|]+/).filter(Boolean);
      if (toks.length > 1 && toks.every(function (t) { return LOOKS[kind](t); })) toks.forEach(function (t) { out.push([t]); });
      else out.push([s(l)]);
    });
    return out;
  }
  function csv(text, sep) {
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(s(cell)); cell = ''; }
      else if (ch === '\n') { row.push(s(cell)); rows.push(row); row = []; cell = ''; }
      else if (ch !== '\r') cell += ch;
    }
    if (cell || row.length) { row.push(s(cell)); rows.push(row); }
    return rows;
  }

  /* ---------- where the codes are ----------
     -> { row: heading row (-1 = no heading row), map: { code, name, gst }, heads, by: 'head' | 'cells' } or null */
  function layout(rows, kind, tpl) {
    rows = rows || [];
    var L = tpl && tpl.matchCols ? tpl.matchCols(rows, COLS[kind]) : null;
    if (L && 'code' in L.map) return { row: L.row, map: L.map, heads: L.heads, by: 'head' };
    /* no heading names the column: the column whose cells look most like codes */
    var width = rows.reduce(function (m, r) { return Math.max(m, (r || []).length); }, 0), best = -1, bestN = 0;
    for (var c = 0; c < width; c++) {
      var n = 0; for (var r = 0; r < Math.min(rows.length, 400); r++) if (LOOKS[kind]((rows[r] || [])[c])) n++;
      if (n > bestN) { bestN = n; best = c; }
    }
    if (best < 0) return null;
    /* a first row that is not a code but the rows under it are: that is a heading row nobody named */
    var head = rows.length > 1 && !LOOKS[kind]((rows[0] || [])[best]) && s((rows[0] || [])[best]) && /[a-z]/i.test(s((rows[0] || [])[best])) ? 0 : -1;
    return { row: head, map: { code: best }, heads: head === 0 ? rows[0] : [], by: 'cells' };
  }

  /* the visitor's own headings, or Column 1, 2... (the code column named by its kind) */
  function headings(rows, L, kind) {
    var width = rows.reduce(function (m, r) { return Math.max(m, (r || []).length); }, 0), out = [];
    for (var c = 0; c < width; c++) out.push(L.row >= 0 && s(L.heads[c]) ? s(L.heads[c]) : c === L.map.code ? COLS[kind][0].h : 'Column ' + (c + 1));
    return out;
  }
  /* the data rows under the heading row, each with its row number in the visitor's sheet */
  function body(rows, L) {
    var out = [];
    for (var r = L.row + 1; r < rows.length; r++) { var row = rows[r] || []; if (row.some(function (x) { return s(x); })) out.push({ n: r + 1, cells: row.map(s) }); }
    return out;
  }

  /* ---------- GSTIN: one row ----------
     ctx = { seen: { gstin: row no }, pan: { pan: [row no, gstin] }, t } ; analyse = NS.gstinAnalyse (gstin.js) */
  function gstinRow(row, L, ctx, analyse) {
    var t = ctx.t || en, raw = s(row.cells[L.map.code]), o = { n: row.n, cells: row.cells, name: 'name' in L.map ? s(row.cells[L.map.name]) : '' };
    if (!raw) { o.st = 'empty'; o.msg = t('bl.empty'); return o; }
    var r = analyse(raw) || { g: raw, errs: [t('bl.empty')], warns: [] };
    o.g = r.g; o.state = r.state || ''; o.stateName = r.stateName || ''; o.pan = r.idKind === 'pan' && r.id ? r.id : ''; o.tan = r.idKind === 'tan' && r.id ? r.id : '';
    o.holder = r.holder || ''; o.kind = r.kind || '';
    o.errs = (r.errs || []).slice(); o.warns = (r.warns || []).slice(); o.st = r.ok ? 'ok' : 'bad';
    if (!r.ok && r.want && r.g.length === 15 && r.errs.length === 1 && r.want !== r.g[14]) o.fix = r.g.slice(0, 14) + r.want;
    if (r.hint) o.warns.push(r.hint);
    if (ctx.seen[r.g]) { o.dupOf = ctx.seen[r.g]; if (o.st === 'ok') o.st = 'dup'; }
    else ctx.seen[r.g] = row.n;
    if (r.ok && o.pan && !o.dupOf) {
      var p = ctx.pan[o.pan];
      if (p && p[1] !== r.g) o.panAlso = p[0]; else if (!p) ctx.pan[o.pan] = [row.n, r.g];
    }
    if (o.st === 'ok' && o.warns.length) o.st = 'warn';
    o.msg = o.errs.concat(o.dupOf ? [t('bl.dupof', { r: o.dupOf })] : [], o.warns, o.panAlso ? [t('bl.panalso', { r: o.panAlso })] : []).join(' · ');   /* the check-character message already names the right character; the corrected GSTIN has its own column */
    return o;
  }
  var GSTIN_OUT = ['Result', 'Problem or note', 'Corrected GSTIN (if one character was wrong)', 'State code', 'State', 'PAN or TAN', 'Registered as', 'Kind of registration', 'Repeated of row'];
  function gstinOut(o) {
    return [o.st === 'empty' ? 'Empty' : o.st === 'bad' ? 'Wrong' : o.st === 'dup' ? 'Repeated' : 'Correct', o.msg || '', o.fix || '', o.state || '', o.stateName || '', o.pan || o.tan || '', o.holder || '', o.kind || '', o.dupOf || ''];
  }

  /* ---------- HSN / SAC: one row ----------
     api (hsn.js NS.hsnBulk): { desc, check(code, band, b2c), rate(code) -> { one, all, entries }, exempt(code) -> [{ s }], svc(code) -> [entries], inForce, checked };
     ctx = { seen: { code: row no }, band, t, rateTxt(g) } */
  function hsnRow(row, L, ctx, api) {
    var t = ctx.t || en, raw = s(row.cells[L.map.code]), o = { n: row.n, cells: row.cells, name: 'name' in L.map ? s(row.cells[L.map.name]) : '' };
    var rt = ctx.rateTxt || function (g) { return g === 0 ? 'Nil' : g + '%'; };
    if (!raw) { o.st = 'empty'; o.msg = t('bl.empty'); return o; }
    var c = raw.replace(/[\s.\-]/g, ''), notes = [], errs = [];
    /* Excel turns 0401 into 401: put the zero back when that makes a code of the official list */
    if (/^\d+$/.test(c) && c.length % 2 === 1 && c.length < 8 && api.desc['0' + c]) { c = '0' + c; notes.push(t('bl.h.zero', { c: c })); }
    o.code = c; o.rate = ''; o.rateNote = '';
    var chk = api.check(c, ctx.band, false) || { errs: [], notes: [] };
    errs = errs.concat(chk.errs || []);
    o.title = chk.title || '';
    if (/^\d+$/.test(c)) {
      if (api.desc[c]) o.desc = api.desc[c];
      else {
        if (!(chk.errs || []).length) errs.push(t('bl.h.notlist'));
        if (!(chk.errs || []).length) for (var k = c.length - 1; k >= 2; k--) if (api.desc[c.slice(0, k)]) { o.near = c.slice(0, k); o.nearDesc = api.desc[o.near]; break; }
        if (o.near) notes.push(t('bl.h.near', { c: o.near, d: o.nearDesc }));
      }
      var look = o.desc ? c : o.near || '';
      if (look && look.length >= 4) {
        if (look.slice(0, 2) === '99') {
          /* services: the rate options of the services Table under this SAC heading; with an exemption entry for the heading the
             rate is never given as settled (same rule as the single-code check on this site) */
          var ex = api.exempt(look) || [], sv = api.svc(look) || [], gs = [];
          sv.forEach(function (e) { (e.o || []).forEach(function (x) { if (x.g != null && gs.indexOf(x.g) < 0) gs.push(x.g); }); });
          gs.sort(function (a, b) { return a - b; });
          o.rateSet = gs; o.rate = gs.map(rt).join(' / ');
          if (ex.length) { o.exempt = ex.map(function (e) { return e.s; }).join(', '); o.rateNote = t('bl.h.svcexm', { n: o.exempt }); }
          else o.rateNote = gs.length ? t('bl.h.svcpick') : t('bl.h.none');
        } else {
          var R = api.rate(look);
          o.rateSet = R.all;
          if (R.one != null) { o.rate = rt(R.one); o.rateNote = ''; if (R.one === 0) { var ns = R.entries.filter(function (x) { return x.e.g === 0; }).map(function (x) { return x.e.n + ' S. No. ' + x.e.s; }); o.exempt = ns.join(', '); o.rateNote = t('bl.h.nil', { n: o.exempt }); } }
          else if (R.all.length) { o.rate = R.all.map(rt).join(' / '); o.rateNote = t('bl.h.pick', { r: o.rate }); }
          else { o.rate = ''; o.rateNote = t('bl.h.none'); }
        }
      }
      /* the visitor's own GST % against the rates the notifications give for this code */
      if ('gst' in L.map) {
        var yg = s(row.cells[L.map.gst]).replace(/%/g, '').trim();
        if (yg) {
          var g = parseFloat(yg); if (/^0?\.\d+$/.test(yg) && g < 1 && !(o.rateSet && o.rateSet.indexOf(g) >= 0)) g = Math.round(g * 10000) / 100;   /* 0.18 = 18% (an Excel percent cell) */
          if (!isFinite(g)) notes.push(t('bl.h.badgst', { g: yg }));
          else if (o.rateSet && o.rateSet.length && !o.exempt && o.rateSet.indexOf(g) < 0) { notes.push(t('bl.h.yourgst', { g: g, r: o.rateSet.map(rt).join(' / ') })); o.gstOff = 1; }
        }
      }
    }
    o.errs = errs; o.notes = notes.concat(chk.notes || []);
    if (ctx.seen[c]) o.also = ctx.seen[c]; else ctx.seen[c] = row.n;
    o.st = errs.length ? 'bad' : o.notes.length ? 'warn' : 'ok';
    o.msg = errs.concat(o.notes).join(' · ');
    return o;
  }
  var HSN_OUT = ['Result', 'Problem or note', 'Code as checked', 'Official description', 'Chapter or SAC heading', 'Nearest heading', 'GST rate', 'Rate note', 'Same code also in row'];
  function hsnOut(o) {
    return [o.st === 'empty' ? 'Empty' : o.st === 'bad' ? 'Wrong' : o.st === 'warn' ? 'Check' : 'Correct', o.msg || '', o.code || '', o.desc || '', o.title || '', o.near ? o.near + ' ' + o.nearDesc : '', o.rate || '', o.rateNote || '', o.also || ''];
  }

  /* ---------- the whole list (node tests; the page runs the rows in steps with NS.eachSeq) ---------- */
  function newCtx(kind, o) { o = o || {}; return { seen: {}, pan: {}, t: o.t, band: o.band || 'le5', rateTxt: o.rateTxt }; }
  function runAll(rows, kind, deps, o) {
    var L = layout(rows, kind, deps.tpl); if (!L) return null;
    var ctx = newCtx(kind, o), items = body(rows, L).slice(0, MAX);
    var res = items.map(function (r) { return kind === 'gstin' ? gstinRow(r, L, ctx, deps.analyse) : hsnRow(r, L, ctx, deps.api); });
    return { L: L, heads: headings(rows, L, kind), res: res, sum: summary(res), more: Math.max(0, body(rows, L).length - MAX) };
  }
  function summary(res) {
    var m = { n: 0, ok: 0, bad: 0, dup: 0, warn: 0, empty: 0 };
    res.forEach(function (o) { m[o.st]++; if (o.st !== 'empty') m.n++; });
    return m;
  }
  /* the cleaned list: the visitor's columns, then the new ones */
  function table(heads, res, kind) {
    var add = kind === 'gstin' ? GSTIN_OUT : HSN_OUT, w = heads.length;
    return [heads.concat(add)].concat(res.map(function (o) { var c = o.cells.slice(0, w); while (c.length < w) c.push(''); return c.concat((kind === 'gstin' ? gstinOut : hsnOut)(o)); }));
  }
  function toCsv(rows) {
    var q = function (v) { v = String(v == null ? '' : v); return /[",\r\n]/.test(v) || /^[0-9]{8,}$/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return '﻿' + rows.map(function (r) { return r.map(q).join(','); }).join('\r\n');
  }

  /* ---------- made-up sample lists (marked SAMPLE; GSTINs with the right check character unless meant to be wrong) ---------- */
  function sample(kind, checkChar) {
    if (kind === 'hsn') return [['SAMPLE LIST: made-up items to try the check'], ['Item', 'HSN/SAC', 'GST %'], ['Wheat flour (atta) 10 kg', '1101', '5'], ['Steel screws', '7318', '18'], ['Plastic crates', '392310', '18'],
      ['Milk', '401', '0'], ['LED lamp', '8539', '12'], ['Mobile phone', '85171300', '18'], ['Notebook', '4820', ''], ['Accounting services', '998222', '18'],
      ['Goods transport by truck', '9965', '5'], ['Wrong code', '7799', '18'], ['Typed with a dot', '8471.30', '18'], ['Cotton shirt', '6205', '5']];
    var g = function (st, pan, n) { var x = st + pan + n + 'Z'; return x + checkChar(x); };
    var a = g('03', 'AAACG1234A', '1'), b = g('07', 'AAACD9999B', '1'), c = g('27', 'ABCPS1234K', '1'), d = g('03', 'AAFFR5678C', '1'), e = g('24', 'AAACG1234A', '1');
    var wrong = a.slice(0, 14) + (a[14] === 'X' ? 'Y' : 'X');
    return [['SAMPLE LIST: made-up parties to try the check, not real businesses'], ['Party name', 'GSTIN', 'City'], ['Garg Traders', a, 'Ludhiana'], ['Delhi Steels Pvt Ltd', b, 'New Delhi'], ['Sharma Hardware', c, 'Pune'],
      ['Rana Brothers', d, 'Jalandhar'], ['Garg Traders Gujarat branch', e, 'Surat'], ['Typing mistake', wrong, 'Ludhiana'], ['Repeated entry', a, 'Ludhiana'],
      ['Too short', '03AAACG1234A1Z', 'Amritsar'], ['With spaces', c.slice(0, 2) + ' ' + c.slice(2, 12) + ' ' + c.slice(12), 'Pune'], ['No GSTIN', '', 'Patiala']];
  }

  var API = { MAX: MAX, COLS: COLS, textRows: textRows, layout: layout, headings: headings, body: body, gstinRow: gstinRow, hsnRow: hsnRow, newCtx: newCtx,
    runAll: runAll, summary: summary, table: table, toCsv: toCsv, sample: sample, EN: EN };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else G.NSBulk = API;
})(typeof window !== 'undefined' ? window : this);
