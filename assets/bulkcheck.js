/* "Check a whole list" on gstin.niveshsahayak.in and hsn.niveshsahayak.in (byof-bulkcheck, 28 Nov 2026).
   Drop or choose an Excel/CSV file (or paste a list) of up to 5,000 GSTINs or HSN / SAC codes: the column with the codes is found by
   its heading or by what its cells hold, every row is checked in this browser (chkcore.js), and the visitor's own list comes back with
   new columns, as Excel or CSV. Nothing leaves the browser: the HSN check reads only this site's own copy of the official lists.
   The tool page puts <div data-bulk-mount="gstin|hsn"> where the card goes; gstin.js / hsn.js call NS.bulkMount after every redraw.
   Designed & Developed by: Nivesh Sahayak (https://www.niveshsahayak.in/) */
(function () {
  'use strict';
  var NS = window.NS, B = window.NSBulk, esc = NS.esc, t = function (k, v) { return NS.t(k, v); };
  var SHOW = 300, STEP = 250, BAND = 'ns-hsn-band';
  var S = { gstin: null, hsn: null };   /* the last list and result per kind, kept across language changes */

  function band() { var b = ''; try { b = localStorage.getItem(BAND) || ''; } catch (e) {} return b || 'le5'; }
  function rateTxt(g) { return g === 0 ? t('hs.r.nil') : g + '%'; }

  function card(kind) {
    var gst = kind === 'gstin';
    return '<section class="gt-card gt-noprint bk" aria-labelledby="bk-h-' + kind + '"><h2 id="bk-h-' + kind + '">' + esc(t('bl.h')) + '</h2>' +
      '<p class="soft">' + esc(t(gst ? 'bl.help.g' : 'bl.help.h', { n: B.MAX.toLocaleString('en-IN') })) + '</p>' +
      '<ol class="bk-steps"><li>' + esc(t('bl.s1')) + '</li><li>' + esc(t('bl.s2')) + '</li><li>' + esc(t('bl.s3')) + '</li></ol>' +
      '<div class="bk-drop" data-bk-drop tabindex="0" role="button" aria-describedby="bk-dh-' + kind + '"><b>' + esc(t('bl.drop')) + '</b>' +
      '<span id="bk-dh-' + kind + '" class="soft">' + esc(t('bl.drophow')) + '</span>' +
      '<span class="row"><span class="btn primary" data-bk-pick>' + esc(t('bl.choose')) + '</span><button type="button" class="btn" data-bk-sample>' + esc(t('bl.sample')) + '</button></span>' +
      '<input type="file" data-bk-file accept=".xlsx,.csv,.txt,text/csv" hidden></div>' +
      '<details class="bk-paste"><summary>' + esc(t('bl.paste')) + '</summary>' +
      '<label class="gt-lbl" for="bk-txt-' + kind + '">' + esc(t(gst ? 'bl.pastelbl.g' : 'bl.pastelbl.h')) + '</label>' +
      '<textarea id="bk-txt-' + kind + '" data-bk-txt rows="5" dir="ltr" class="mono" spellcheck="false"></textarea>' +
      '<div class="row"><button type="button" class="btn primary" data-bk-go>' + esc(t('bl.go')) + '</button></div></details>' +
      (gst ? '' : '<div class="fg2"><label class="gt-lbl" for="bk-band">' + esc(t('hs.band')) + '</label><select id="bk-band" data-bk-band><option value="le5"' + (band() === 'le5' ? ' selected' : '') + '>' + esc(t('hs.b.le5')) + '</option><option value="gt5"' + (band() === 'gt5' ? ' selected' : '') + '>' + esc(t('hs.b.gt5')) + '</option></select></div>') +
      '<p class="bk-priv">🔒 ' + esc(t('bl.priv')) + '</p>' +
      '<div data-bk-out aria-live="polite"></div></section>';
  }

  /* where to show it: the mount the tool page drew */
  NS.bulkMount = function (el, kind) {
    if (!el || !B) return;
    el.innerHTML = card(kind);
    wire(el, kind);
    if (S[kind] && S[kind].res) draw(el, kind);
  };

  function wire(el, kind) {
    var drop = NS.$('[data-bk-drop]', el), file = NS.$('[data-bk-file]', el);
    NS.$('[data-bk-pick]', el).addEventListener('click', function (e) { e.stopPropagation(); file.click(); });
    drop.addEventListener('click', function (e) { if (!e.target.closest('button')) file.click(); });
    drop.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === drop) { e.preventDefault(); file.click(); } });
    file.addEventListener('change', function () { if (file.files[0]) fromFile(el, kind, file.files[0]); file.value = ''; });
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('on'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('on'); }); });
    drop.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) fromFile(el, kind, f); });
    NS.$('[data-bk-sample]', el).addEventListener('click', function (e) {
      e.stopPropagation();
      start(el, kind, B.sample(kind, NS.gstinCheckChar), t('bl.samplename'), true);
    });
    NS.$('[data-bk-go]', el).addEventListener('click', function () {
      var tx = NS.$('[data-bk-txt]', el).value;
      if (!tx.trim()) { NS.toast(t('bl.nothing'), 'bad'); return; }
      start(el, kind, B.textRows(tx, kind), t('bl.pasted'));
    });
    var bd = NS.$('[data-bk-band]', el);
    if (bd) bd.addEventListener('change', function () { try { localStorage.setItem(BAND, bd.value); } catch (e) {} if (S[kind] && S[kind].rows) run(el, kind); });
  }

  function fromFile(el, kind, f) {
    if (/\.xls$/i.test(f.name)) { NS.toast(t('bl.xls'), 'bad'); return; }
    var out = NS.$('[data-bk-out]', el); out.innerHTML = '<div class="shim" style="height:90px"></div>';
    NS.xlsx.read(f, { keepEmpty: true }).then(function (rows) { start(el, kind, rows, f.name); }, function (er) {
      out.innerHTML = '<p class="note bad-note">' + esc(t(er && er.message === 'xls' ? 'bl.xls' : 'bl.unread', { f: f.name })) + '</p>';
    });
  }

  /* a new list: find the code column, then check */
  function start(el, kind, rows, from, sample) {
    var L = B.layout(rows, kind, window.NSTpl);
    S[kind] = { rows: rows, from: from, sample: !!sample, L: L, only: false };
    if (!L) { S[kind].res = null; NS.$('[data-bk-out]', el).innerHTML = '<p class="note bad-note">' + esc(t(kind === 'gstin' ? 'bl.nocol.g' : 'bl.nocol.h')) + '</p>'; return; }
    run(el, kind);
  }

  /* check every row, a few hundred at a time so the page never freezes (progress bar + Cancel for long lists) */
  function run(el, kind) {
    var st = S[kind], all = B.body(st.rows, st.L), items = all.slice(0, B.MAX), out = NS.$('[data-bk-out]', el);
    st.more = Math.max(0, all.length - B.MAX); st.heads = B.headings(st.rows, st.L, kind);
    out.innerHTML = '<div class="shim" style="height:90px"></div>';
    var go = kind === 'hsn' ? NS.hsnBulk() : Promise.resolve(null);
    go.then(function (api) {
      if (kind === 'hsn' && !api) throw new Error('data');
      st.api = api;
      var ctx = B.newCtx(kind, { t: t, band: band(), rateTxt: rateTxt }), res = [], chunks = [];
      for (var i = 0; i < items.length; i += STEP) chunks.push(items.slice(i, i + STEP));
      return NS.eachSeq(chunks, function (ch) {
        ch.forEach(function (r) { res.push(kind === 'gstin' ? B.gstinRow(r, st.L, ctx, NS.gstinAnalyse) : B.hsnRow(r, st.L, ctx, api)); });
      }, { label: t('bl.working') }).then(function (x) { st.res = res; st.cut = x.cancelled; st.sum = B.summary(res); draw(el, kind); });
    }).catch(function () { out.innerHTML = '<p class="note bad-note">' + esc(t('bl.nodata')) + '</p>'; });
  }

  function cls(o) { return o.st === 'bad' ? 'bad' : o.st === 'dup' ? 'dup' : o.st === 'warn' ? 'warn' : o.st === 'empty' ? 'empty' : ''; }
  function mark(o) { return o.st === 'bad' ? '✕ ' + t('bl.r.bad') : o.st === 'dup' ? '⟳ ' + t('bl.r.dup') : o.st === 'warn' ? '⚠ ' + t('bl.r.warn') : o.st === 'empty' ? '– ' + t('bl.r.empty') : '✓ ' + t('bl.r.ok'); }

  function draw(el, kind) {
    var st = S[kind], out = NS.$('[data-bk-out]', el), m = st.sum, gst = kind === 'gstin';
    var opts = st.heads.map(function (h, i) { return '<option value="' + i + '"' + (i === st.L.map.code ? ' selected' : '') + '>' + esc(h || t('bl.col', { n: i + 1 })) + '</option>'; }).join('');
    var nopt = '<option value="">' + esc(t('bl.nonecol')) + '</option>' + st.heads.map(function (h, i) { return '<option value="' + i + '"' + (i === st.L.map.name ? ' selected' : '') + '>' + esc(h || t('bl.col', { n: i + 1 })) + '</option>'; }).join('');
    var list = st.res.filter(function (o) { return !st.only || o.st !== 'ok'; }), shown = list.slice(0, SHOW);
    var h = '<div class="bk-res">' +
      '<p class="bk-from"><b>' + esc(st.from) + '</b>' + (st.sample ? ' <span class="bk-tag">' + esc(t('bl.sampletag')) + '</span>' : '') + '</p>' +
      '<div class="fg2"><label class="gt-lbl" for="bk-col-' + kind + '">' + esc(t(gst ? 'bl.colg' : 'bl.colh')) + '</label><select id="bk-col-' + kind + '" data-bk-col>' + opts + '</select>' +
      '<label class="gt-lbl" for="bk-ncol-' + kind + '">' + esc(t(gst ? 'bl.colname' : 'bl.colitem')) + '</label><select id="bk-ncol-' + kind + '" data-bk-ncol>' + nopt + '</select></div>' +
      (st.L.by === 'cells' ? '<p class="soft">' + esc(t('bl.bycells')) + '</p>' : '') +
      '<ul class="bk-sum" aria-label="' + esc(t('bl.sumlbl')) + '"><li><b>' + m.n + '</b> ' + esc(t('bl.n')) + '</li><li class="ok"><b>' + m.ok + '</b> ' + esc(t('bl.r.ok')) + '</li>' +
      '<li class="bad"><b>' + m.bad + '</b> ' + esc(t('bl.r.bad')) + '</li><li class="dup"><b>' + m.dup + '</b> ' + esc(t('bl.r.dup')) + '</li>' +
      (m.warn ? '<li class="warn"><b>' + m.warn + '</b> ' + esc(t('bl.r.warn')) + '</li>' : '') + (m.empty ? '<li><b>' + m.empty + '</b> ' + esc(t('bl.r.empty')) + '</li>' : '') + '</ul>' +
      (st.more ? '<p class="note bad-note">' + esc(t('bl.more', { n: B.MAX.toLocaleString('en-IN'), m: st.more })) + '</p>' : '') +
      (st.cut ? '<p class="note bad-note">' + esc(t('bl.cut', { n: st.res.length })) + '</p>' : '') +
      (!gst && st.api ? '<p class="note">' + esc(t('bl.rates', { f: NS.fmtDate(st.api.inForce), c: NS.fmtDate(st.api.checked), l: NS.fmtDate(st.api.listDate) })) + '</p>' : '') +
      (gst ? '<p class="note">' + esc(t('bl.onlyg')) + '</p>' : '') +
      '<div class="row"><button type="button" class="btn primary" data-bk-x>' + esc(t('bl.xlsx')) + '</button><button type="button" class="btn" data-bk-csv>' + esc(t('bl.csv')) + '</button>' +
      '<label class="chk"><input type="checkbox" data-bk-only' + (st.only ? ' checked' : '') + '> ' + esc(t('bl.only')) + '</label></div>' +
      '<div class="gt-scroll"><table class="gt-tbl gt-list bk-tbl"><thead><tr><th>' + esc(t('bl.th.row')) + '</th><th>' + esc(gst ? 'GSTIN' : t('bl.th.code')) + '</th><th>' + esc(t(gst ? 'bl.th.name' : 'bl.th.item')) + '</th><th>' + esc(t('gi.m.res')) + '</th><th>' + esc(t(gst ? 'bl.th.gd' : 'bl.th.hd')) + '</th></tr></thead><tbody>' +
      shown.map(function (o) {
        var code = gst ? (o.g || o.cells[st.L.map.code] || '') : (o.code || o.cells[st.L.map.code] || '');
        var det = gst ? [o.stateName && o.state + ' ' + o.stateName, o.pan && 'PAN ' + o.pan + (o.holder ? ' (' + o.holder + ')' : ''), o.tan && 'TAN ' + o.tan, o.fix && t('bl.fixed') + ' ' + o.fix].filter(Boolean)
          : [o.desc, o.rate && (!o.rateNote || o.rateNote.indexOf(o.rate) !== 0) && t('bl.gst') + ' ' + o.rate, o.rateNote].filter(Boolean);
        return '<tr class="' + cls(o) + '"><td>' + o.n + '</td><td class="mono" dir="ltr">' + esc(code) + '</td><td>' + esc(o.name || '') + '</td><td><b>' + esc(mark(o)) + '</b>' + (o.msg && o.st !== 'empty' ? '<br><small>' + esc(o.msg) + '</small>' : '') + '</td><td>' + det.map(function (d) { return esc(d); }).join('<br>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (list.length > SHOW ? '<p class="soft">' + esc(t('bl.shown', { a: SHOW, n: list.length })) + '</p>' : '') +
      (!list.length ? '<p class="soft">' + esc(t('bl.allok')) + '</p>' : '') + '</div>';
    out.innerHTML = h;
    NS.$('[data-bk-col]', out).addEventListener('change', function (e) { st.L = Object.assign({}, st.L, { map: Object.assign({}, st.L.map, { code: +e.target.value }) }); run(el, kind); });
    NS.$('[data-bk-ncol]', out).addEventListener('change', function (e) { var mp = Object.assign({}, st.L.map); if (e.target.value === '') delete mp.name; else mp.name = +e.target.value; st.L = Object.assign({}, st.L, { map: mp }); run(el, kind); });
    NS.$('[data-bk-only]', out).addEventListener('change', function (e) { st.only = e.target.checked; draw(el, kind); });
    NS.$('[data-bk-x]', out).addEventListener('click', function () { save(kind, 'xlsx'); });
    NS.$('[data-bk-csv]', out).addEventListener('click', function () { save(kind, 'csv'); });
  }

  /* the visitor's list with the new columns (English headings, like every file the tools make), plus a summary sheet */
  function save(kind, how) {
    var st = S[kind], tb = B.table(st.heads, st.res, kind), m = st.sum, base = (kind === 'gstin' ? 'gstin' : 'hsn') + '-list-checked-' + NS.today();
    var sum = [['Checked list', st.from], ['Checked on', NS.today()], ['Codes checked', m.n], ['Correct', m.ok], ['Wrong', m.bad], ['Repeated', m.dup], ['To check', m.warn], ['Empty rows', m.empty]];
    if (st.more) sum.push(['Rows not checked (over ' + B.MAX + ')', st.more]);
    if (kind === 'hsn' && st.api) sum.push(['GST rates', 'Notifications in force from ' + st.api.inForce + ', checked on ' + st.api.checked], ['HSN list', 'GST portal HSN directory of ' + st.api.listDate]);
    if (kind === 'gstin') sum.push(['Note', 'A correct GSTIN is well formed. Whether it is registered and active, only the GST portal search shows.']);
    sum.push(['Made with', 'https://' + location.host + '/ (checked in your browser; nothing was sent)']);
    var blob = how === 'csv' ? new Blob([B.toCsv(tb)], { type: 'text/csv' }) : NS.xlsx.write([['Checked list', tb], ['Summary', sum, [28, 80]]]);
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = base + '.' + how;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  /* the tool page may already have drawn its mount before this file ran */
  function boot() { NS.$$('[data-bulk-mount]').forEach(function (el) { if (!el.firstChild) NS.bulkMount(el, el.getAttribute('data-bulk-mount')); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
