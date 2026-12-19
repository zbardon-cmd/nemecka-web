/* Obec Nemecká – interaktívne funkcie webu (bez knižníc) */
(function () {
  'use strict';
  var BASE = (window.NEMECKA && window.NEMECKA.base) || '';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function days(a, b) { return Math.round((new Date(a) - new Date(b)) / 864e5); }
  function norm(s) { return (s || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  var now = new Date(), today = iso(now);

  /* ---------- Kalendár (.ics) ---------- */
  function downloadIcs(o) {
    var d = o.date.replace(/-/g, ''), start, end;
    var t = (o.time || '').match(/(\d{1,2}):(\d{2})/);
    if (t) {
      start = 'DTSTART;TZID=Europe/Bratislava:' + d + 'T' + pad(t[1]) + t[2] + '00';
      end = 'DTEND;TZID=Europe/Bratislava:' + d + 'T' + pad(Math.min(+t[1] + (o.hours || 2), 23)) + t[2] + '00';
    } else {
      var n = new Date(o.date); n.setDate(n.getDate() + 1);
      start = 'DTSTART;VALUE=DATE:' + d; end = 'DTEND;VALUE=DATE:' + iso(n).replace(/-/g, '');
    }
    var esc = function (s) { return (s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'); };
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Obec Nemecka//Web//SK', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + d + '-' + Math.random().toString(36).slice(2) + '@nemecka-web',
      'DTSTAMP:' + now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z',
      start, end, 'SUMMARY:' + esc(o.title), 'LOCATION:' + esc(o.place || 'Nemecká')];
    if (o.desc) lines.push('DESCRIPTION:' + esc(o.desc));
    if (o.alarm) lines.push('BEGIN:VALARM', 'TRIGGER:-PT12H', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(o.title), 'END:VALARM');
    lines.push('END:VEVENT', 'END:VCALENDAR');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }));
    a.download = o.file || ('nemecka-' + o.date + '.ics');
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- Veľkosť písma A / A+ / A++ ---------- */
  function setFont(v) {
    if (v) document.documentElement.dataset.pismo = v; else delete document.documentElement.dataset.pismo;
    store.set('pismo', v || '');
    $$('[data-pismo]').forEach(function (b) { if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', String((b.dataset.pismo || '') === (v || ''))); });
  }
  $$('button[data-pismo]').forEach(function (b) { b.addEventListener('click', function () { setFont(b.dataset.pismo); }); });
  setFont(store.get('pismo') || '');

  /* ---------- Moja časť obce ---------- */
  var CAST_KEY = 'mojaCast';
  function applyCast(c) {
    store.set(CAST_KEY, c || '');
    $$('[data-cast-select]').forEach(function (s) { s.value = c || ''; });
    document.documentElement.dataset.cast = c || '';
    todayPanel(c);
    // odpad
    $$('.waste').forEach(function (ul) {
      var first = null, shown = 0;
      $$('li[data-datum]', ul).forEach(function (li) {
        var cast = li.dataset.cast || '', past = li.dataset.datum < today;
        var match = !c || cast === 'Celá obec' || cast.indexOf(c) !== -1;
        li.hidden = past || !match;
        li.classList.remove('next');
        if (!li.hidden) { shown++; if (!first) first = li; }
      });
      if (first) first.classList.add('next');
      var box = ul.parentNode, em = $('.waste-empty', box), info = $('[data-part-info]', box), nx = $('[data-waste-next]', box);
      if (em) em.hidden = shown > 0;
      if (nx) nx.hidden = !first;
      if (info) { info.hidden = !c; info.textContent = c ? 'Zobrazené pre časť: ' + c + ' (a zvozy pre celú obec).' : ''; }
    });
    // zvýraznenie oznamov s uvedenou časťou
    $$('[data-casti]').forEach(function (el) {
      var cs = el.dataset.casti || '';
      el.classList.toggle('cast-hit', !!c && cs.indexOf(c) !== -1);
    });
    $$('[data-mc-label]').forEach(function (l) { l.textContent = c || 'Moja časť'; });
    try { document.dispatchEvent(new CustomEvent('mojacast', { detail: c || '' })); } catch (e) {}
  }
  $$('[data-cast-select]').forEach(function (s) { s.addEventListener('change', function () { applyCast(s.value); }); });
  /* ---------- Panel „Moja časť“ na úvode + hub ---------- */
  var MC_NEWS = [];
  try { MC_NEWS = (JSON.parse(($('#casti-news') || {}).textContent || '[]') || []).filter(Boolean); } catch (e) { MC_NEWS = []; }
  var WASTE = [];
  try { WASTE = JSON.parse(($('#odpad-data') || {}).textContent || '[]') || []; } catch (e) { WASTE = []; }
  var DN = ['nedeľa', 'pondelok', 'utorok', 'streda', 'štvrtok', 'piatok', 'sobota'];
  function dlabel(ds) {
    var n = days(ds, today), d = new Date(ds);
    var txt = d.getDate() + '. ' + (d.getMonth() + 1) + '.';
    return n === 0 ? 'dnes' : n === 1 ? 'zajtra' : DN[d.getDay()] + ' ' + txt;
  }
  function wasteFor(c) {
    return WASTE.filter(function (w) { return w.d >= today && (!c || w.c === 'Celá obec' || w.c.indexOf(c) !== -1); });
  }
  document.addEventListener('mojacast', function (ev) {
    var c = ev.detail;
    var pick = $('[data-mc-pick]');
    if (pick) pick.hidden = !!c;
    $$('[data-mc-panel]').forEach(function (p) {
      var on = p.getAttribute('data-mc-panel') === c; p.hidden = !on;
      if (!on) return;
      var ul = $('[data-mc-waste]', p), seen = {};
      ul.innerHTML = '';
      wasteFor(c).forEach(function (w) {
        if (seen[w.t]) return; seen[w.t] = 1;
        var li = document.createElement('li');
        li.innerHTML = '<span class="mc-wd"></span><strong></strong>';
        li.firstChild.textContent = w.t; li.lastChild.textContent = dlabel(w.d);
        ul.appendChild(li);
      });
      if (!ul.children.length) ul.innerHTML = '<li>Ďalšie termíny zatiaľ nie sú zverejnené.</li>';
      var nl = $('[data-mc-news]', p);
      var items = MC_NEWS.filter(function (n) { return n.c.indexOf(c) !== -1 && (!n.z || n.z >= today); }).sort(function (a, b) { return a.d < b.d ? 1 : -1; }).slice(0, 4);
      nl.innerHTML = '';
      items.forEach(function (n) {
        var li = document.createElement('li'), a = document.createElement('a');
        a.href = n.u; a.textContent = n.t;
        var sm = document.createElement('small'); sm.textContent = n.k + ' · ' + new Date(n.d).toLocaleDateString('sk-SK');
        li.appendChild(a); li.appendChild(sm); nl.appendChild(li);
      });
      if (!items.length) nl.innerHTML = '<li class="muted">Momentálne žiadne oznamy len pre túto časť. Všetko ostatné platí pre celú obec.</li>';
    });
    var ho = $('[data-hub-odpad]');
    if (ho) {
      var w = wasteFor(c).filter(function (x) { return /zmes/i.test(x.t); })[0];
      ho.textContent = w ? 'Najbližší zvoz' + (c ? ' (' + c + ')' : '') + ': ' + dlabel(w.d) : 'Termíny zvozu podľa vašej časti';
    }
  });
  $$('[data-set-cast]').forEach(function (b) { b.addEventListener('click', function () { applyCast(b.getAttribute('data-set-cast')); var p = $('[data-mc-panel="' + b.getAttribute('data-set-cast') + '"] h2'); if (p) { p.setAttribute('tabindex', '-1'); p.focus(); } }); });
  $$('[data-mc-change]').forEach(function (b) { b.addEventListener('click', function () { applyCast(''); var h = $('#mc-h'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); } }); });

  applyCast(store.get(CAST_KEY) || '');

  $$('[data-waste-ics]').forEach(function (b) {
    b.addEventListener('click', function () {
      var li = b.closest('li');
      downloadIcs({ date: li.dataset.datum, title: 'Odvoz odpadu: ' + li.dataset.druh + ' (' + li.dataset.cast + ')', place: 'Nemecká – ' + li.dataset.cast, desc: 'Vyložte nádobu pred zvozom. Obec Nemecká.', alarm: true, file: 'zvoz-' + li.dataset.datum + '.ics' });
    });
  });
  $$('[data-waste-next]').forEach(function (b) {
    b.addEventListener('click', function () {
      var li = $('.waste li.next', b.parentNode); if (li) $('[data-waste-ics]', li).click();
    });
  });

  /* ---------- Úradné hodiny: živý stav ---------- */
  var DNI = ['nedeľa', 'pondelok', 'utorok', 'streda', 'štvrtok', 'piatok', 'sobota'];
  var OB = {};
  try { OB = JSON.parse((document.getElementById('obec-data') || {}).textContent || '{}'); } catch (e) { OB = {}; }
  /* Ukážka „Rýchla správa“ (/sprava/) – prepisy uložené len v tomto prehliadači */
  var DEMO = {};
  try { DEMO = JSON.parse(localStorage.getItem('rychlaSprava') || '{}') || {}; } catch (e) { DEMO = {}; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseHours() {
    var map = {}, re = /(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/g;
    (OB.hodiny || []).forEach(function (cas, i) {
      var iv = [], m; re.lastIndex = 0;
      while ((m = re.exec(cas || ''))) iv.push([+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]]);
      map[i + 1] = iv;
    });
    return map;
  }
  function closedInfo(d) {
    var k = ymd(d), st = OB.stav || {};
    if (DEMO.stav && DEMO.stav.zatvorene && k === ymd(new Date())) return { why: DEMO.stav.dovod || 'mimoriadne zatvorené' };
    if (OB.sviatky && OB.sviatky[k]) return { why: OB.sviatky[k], holiday: true };
    if (st.od && k >= st.od && (!st.do || k <= st.do)) return { why: st.dovod || 'mimoriadne zatvorené' };
    return null;
  }
  window.nemecka = { closedInfo: closedInfo, parseHours: parseHours, ymd: ymd, obec: OB };
  function hm(min) { return Math.floor(min / 60) + ':' + pad(min % 60); }
  function openStatus() {
    var map = parseHours(); if (!Object.keys(map).length) return null;
    var d = new Date(), wd = d.getDay(), m = d.getHours() * 60 + d.getMinutes(), iv = map[wd] || [];
    var cl = closedInfo(d);
    if (!cl) for (var i = 0; i < iv.length; i++) {
      if (m >= iv[i][0] && m < iv[i][1]) return { cls: 'live', text: 'Práve otvorené (do ' + hm(iv[i][1]) + ')', short: 'Otvorené' };
      if (i + 1 < iv.length && m >= iv[i][1] && m < iv[i + 1][0]) return { cls: 'soon', text: 'Obedná prestávka (otvárame o ' + hm(iv[i + 1][0]) + ')', short: 'Prestávka' };
    }
    // najbližšie otvorenie – preskočí sviatky a mimoriadne zatvorenie
    var next = null;
    for (var k = 0; k < 21 && !next; k++) {
      var dd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + k), day = dd.getDay(), list = map[day] || [];
      if (closedInfo(dd)) continue;
      for (var j = 0; j < list.length; j++) {
        if (k > 0 || list[j][0] > m) { next = { k: k, day: day, at: list[j][0], d: dd }; break; }
      }
    }
    var when = !next ? '' : next.k === 0 ? 'dnes o ' + hm(next.at) : next.k === 1 ? 'zajtra o ' + hm(next.at) : next.k < 7 ? 'v ' + DNI[next.day] + ' o ' + hm(next.at) : next.d.getDate() + '. ' + (next.d.getMonth() + 1) + '. o ' + hm(next.at);
    if (cl) return { cls: 'past', text: (cl.holiday ? 'Dnes sviatok – ' : 'Zatvorené – ') + cl.why + ' · otvárame ' + when, short: 'Zatvorené' };
    if (wd === 4) return { cls: 'past', text: 'Dnes nestránkový deň · najbližšie otvorené ' + when, short: 'Zatvorené' };
    return { cls: 'past', text: 'Zatvorené · najbližšie otvorené ' + when, short: 'Zatvorené' };
  }
  function renderHours() {
    var st = openStatus();
    $$('[data-open-status]').forEach(function (p) {
      if (!st) return;
      p.innerHTML = '<span class="badge ' + st.cls + '">' + st.text + '</span>';
    });
    $$('[data-hours-short]').forEach(function (s) { if (st) s.textContent = st.short; });
    $$('[data-open-status-text]').forEach(function (s) { if (st) { s.textContent = st.text; s.className = 'hub-live hl-' + st.cls; } });
    var zt = (DEMO.stav && DEMO.stav.zastup) || (OB.stav && OB.stav.zastup) || '';
    $$('[data-zastup]').forEach(function (z) { z.textContent = zt; z.hidden = !zt; });
    var wd = new Date().getDay();
    $$('.hours').forEach(function (ul) {
      $$('li', ul).forEach(function (li) { li.classList.remove('today'); var b = $('.dnes', li); if (b) b.remove(); });
      var li = $('[data-den="' + wd + '"]', ul) || ((wd === 0 || wd === 6) ? $('.wknd', ul) : null);
      if (li) { li.classList.add('today'); $('.d', li).insertAdjacentHTML('beforeend', ' <span class="badge live dnes">dnes</span>'); }
    });
  }
  renderHours(); setInterval(renderHours, 60000);

  /* ---------- Úradná tabuľa ---------- */
  $$('tr[data-od], [data-od]').forEach(function (el) {
    var od = el.dataset.od, dd = el.dataset.do, b = $('[data-status]', el);
    var st = od > today ? ['Pripravuje sa', 'soon'] : (dd && dd < today ? ['Archív', 'past'] : ['Vyvesené', 'live']);
    el.dataset.state = st[1] === 'past' ? 'past' : 'live';
    if (b) { b.textContent = st[0]; b.className = 'badge ' + st[1]; }
  });
  $$('table.board').forEach(function (tb) {
    var tools = tb.hasAttribute('data-board') ? tb.closest('.page') : null;
    var state = tools ? 'live' : 'live', q = '';
    function apply() {
      var shown = 0;
      $$('tbody tr[data-od]', tb).forEach(function (tr) {
        var ok = (state === 'all' || tr.dataset.state === state) && (!q || norm(tr.dataset.title + ' ' + tr.dataset.cislo).indexOf(q) !== -1);
        tr.hidden = !ok; if (ok) shown++;
      });
      var em = $('.board-empty', tb); if (em) em.hidden = shown > 0;
    }
    if (tools) {
      $$('[data-board-f]', tools).forEach(function (b) {
        b.addEventListener('click', function () {
          state = b.dataset.boardF;
          $$('[data-board-f]', tools).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
          apply();
        });
      });
      var inp = $('[data-board-q]', tools);
      if (inp) inp.addEventListener('input', function () { q = norm(inp.value.trim()); apply(); });
    }
    apply();
    $$('tbody tr[data-od]', tb).forEach(function (tr) {
      tr.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.target.closest('.cms-btn')) return;
        e.preventDefault(); openDoc(tr);
      });
    });
  });
  var dlg = $('[data-doc]');
  function openDoc(tr) {
    if (!dlg || !dlg.showModal) { location.href = $('a', tr).href; return; }
    var f = function (n) { return $('[data-f="' + n + '"]', dlg); };
    var st = $('[data-status]', tr);
    f('title').textContent = tr.dataset.title;
    f('status').textContent = st.textContent; f('status').className = st.className;
    f('cislo').textContent = tr.dataset.cislo || '—';
    f('od').textContent = tr.dataset.odT; f('do').textContent = tr.dataset.doT;
    f('odbor').textContent = tr.dataset.odbor || 'Obecný úrad Nemecká';
    var tpl = $('template', tr); f('popis').innerHTML = tpl ? tpl.innerHTML : '';
    f('file').innerHTML = tr.dataset.subor
      ? '<a class="btn" href="' + tr.dataset.subor + '" target="_blank" rel="noopener">Otvoriť / stiahnuť PDF</a>'
      : '<div class="pdf-ph"><strong>Náhľad dokumentu</strong><span>PDF sa pripojí v editore (Úradná tabuľa → Dokument). Originál je k nahliadnutiu na obecnom úrade počas úradných hodín.</span></div>';
    f('link').href = $('a', tr).href;
    dlg.showModal();
  }
  if (dlg) {
    $('[data-doc-close]', dlg).addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }

  /* ---------- Dokumenty: filter + hľadanie ---------- */
  var docsT = $('table[data-docs]');
  if (docsT) {
    var typ = '', dq = '', rok = '';
    var applyDocs = function () {
      var shown = 0;
      $$('tbody tr[data-typ]', docsT).forEach(function (r) {
        var ok = (!typ || r.dataset.typ === typ) && (!rok || r.dataset.rok === rok) && (!dq || norm(r.dataset.title).indexOf(dq) !== -1);
        r.hidden = !ok; if (ok) shown++;
      });
      $('.board-empty', docsT).hidden = shown > 0;
    };
    $$('.chip[data-f]').forEach(function (b) {
      b.addEventListener('click', function () {
        typ = b.dataset.f; $$('.chip[data-f]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); applyDocs();
      });
    });
    var di = $('[data-docs-q]'); if (di) di.addEventListener('input', function () { dq = norm(di.value.trim()); applyDocs(); });
    var dr = $('[data-docs-rok]'); if (dr) dr.addEventListener('change', function () { rok = dr.value; applyDocs(); });
    var fromHash = function () { var h0 = decodeURIComponent(location.hash.slice(1)); if (h0) $$('.chip[data-f]').forEach(function (b) { if (b.dataset.f === h0) { b.click(); docsT.scrollIntoView({ behavior: 'smooth' }); } }); };
    fromHash(); window.addEventListener('hashchange', fromHash);
  }

  /* ---------- Aktuality: filter podľa kategórie ---------- */
  var katF = $$('[data-kat-f]');
  if (katF.length) {
    katF.forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.katF, shown = 0;
        katF.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        $$('.news [data-kat]').forEach(function (r) { var ok = !k || r.dataset.kat === k; r.hidden = !ok; if (ok) shown++; });
        var em = $('.news-empty'); if (em) em.hidden = shown > 0;
      });
    });
  }

  /* ---------- Režim úprav pre pracovníkov úradu ---------- */
  function cmsState() {
    var on = store.get('cms') === '1';
    document.documentElement.classList.toggle('cms-on', on);
    $$('[data-cms-state]').forEach(function (p) {
      p.innerHTML = on ? '<span class="badge ok">Zapnutý</span> Tlačidlá na úpravu sa zobrazujú na celom webe.' : '<span class="badge">Vypnutý</span> Web vyzerá tak, ako ho vidia obyvatelia.';
    });
  }
  $$('[data-cms-on]').forEach(function (b) { b.addEventListener('click', function () { store.set('cms', '1'); cmsState(); }); });
  $$('[data-cms-off]').forEach(function (b) { b.addEventListener('click', function () { store.set('cms', '0'); cmsState(); }); });
  cmsState();

  /* ---------- Aktuality: štítok Nové ---------- */
  $$('[data-pub]').forEach(function (el) {
    var d = days(today, el.dataset.pub), b = $('[data-new]', el);
    if (b && d >= 0 && d <= 7) b.hidden = false;
  });

  /* ---------- Podujatia: štítky + .ics ---------- */
  $$('.events').forEach(function (list) {
    var upcoming = list.hasAttribute('data-upcoming'), shown = 0;
    $$('.ev', list).forEach(function (ev) {
      var d = days(ev.dataset.date, today), b = $('[data-evstatus]', ev);
      var st = d < 0 ? ['Ukončené', 'past'] : d === 0 ? ['Dnes', 'live'] : d <= 14 ? ['Čoskoro', 'soon'] : ['Plánované', 'plan'];
      if (b) { b.textContent = st[0]; b.className = 'badge ' + st[1]; b.hidden = false; }
      if (d < 0) { ev.classList.add('is-past'); var i = $('[data-ics]', ev); if (i) i.remove(); if (upcoming) ev.hidden = true; }
      if (!ev.hidden) shown++;
    });
    var em = $('.ev-empty', list); if (em) em.hidden = shown > 0;
  });
  $$('[data-ics]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var ev = btn.closest('.ev');
      downloadIcs({ date: ev.dataset.date, time: ev.dataset.cas, title: ev.dataset.title, place: (ev.dataset.miesto ? ev.dataset.miesto + ', ' : '') + 'Nemecká', file: 'podujatie-' + ev.dataset.date + '.ics' });
    });
  });

  /* ---------- Živé vyhľadávanie (Ctrl+K) ---------- */
  var sd = $('[data-search]'), si = $('[data-search-input]'), sr = $('[data-search-results]'), sc = $('[data-search-clear]');
  var index = null, loading = null;
  var ORDER = ['Ako vybaviť', 'Stránky', 'Úradná tabuľa', 'Dokumenty', 'Odvoz odpadu', 'Aktuality', 'Podujatia', 'Kontakty'];
  function loadIndex() {
    if (index) return Promise.resolve(index);
    if (!loading) loading = fetch(BASE + '/search.json').then(function (r) { return r.json(); }).then(function (d) {
      index = d.map(function (it) { it._t = norm(it.t); it._a = norm(it.t + ' ' + it.d + ' ' + it.x); return it; });
      return index;
    }).catch(function () { index = []; return index; });
    return loading;
  }
  function escH(s) { return (s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function search(q) {
    var words = norm(q).split(/\s+/).filter(function (w) { return w.length > 1 || /\d/.test(w); });
    if (!words.length) { sr.innerHTML = '<p class="s-hint">Začnite písať. Hľadám v návodoch, úradnej tabuli, dokumentoch, odpade, aktualitách aj kontaktoch.</p>'; return; }
    var hits = index.map(function (it) {
      var score = 0;
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (it._t.indexOf(w) !== -1) score += 3;
        else if (it._a.indexOf(w) !== -1) score += 1;
        else if (w.length > 3 && it._a.indexOf(w.slice(0, -1)) !== -1) score += 0.5; // jednoduché skloňovanie
        else return null;
      }
      return { it: it, s: score };
    }).filter(Boolean).sort(function (a, b) { return b.s - a.s; });
    if (!hits.length) { sr.innerHTML = '<p class="s-hint">Nič sme nenašli. Skúste iné slovo alebo zavolajte na úrad: <a href="tel:+421486182168">048/618 21 68</a>.</p>'; return; }
    var groups = {};
    hits.slice(0, 40).forEach(function (h) { (groups[h.it.k] = groups[h.it.k] || []).push(h.it); });
    var html = '';
    ORDER.concat(Object.keys(groups)).filter(function (k, i, a) { return groups[k] && a.indexOf(k) === i; }).forEach(function (k) {
      html += '<section class="s-group"><h3>' + escH(k) + '</h3><ul>';
      groups[k].slice(0, 8).forEach(function (it) { html += '<li><a href="' + escH(it.u) + '"><strong>' + escH(it.t) + '</strong><span>' + escH(it.d) + '</span></a></li>'; });
      html += '</ul></section>';
    });
    sr.innerHTML = html;
  }
  function openSearch() {
    if (!sd) return;
    if (sd.showModal) sd.showModal(); else sd.setAttribute('open', '');
    si.focus(); si.select();
    loadIndex().then(function () { search(si.value); });
  }
  function closeSearch() { if (sd && sd.open) sd.close(); }
  $$('[data-search-open]').forEach(function (b) { b.addEventListener('click', openSearch); });
  if (sd) {
    si.addEventListener('input', function () { sc.hidden = !si.value; loadIndex().then(function () { search(si.value); }); });
    sc.addEventListener('click', function () { si.value = ''; sc.hidden = true; search(''); si.focus(); });
    $('[data-search-close]').addEventListener('click', closeSearch);
    sd.addEventListener('click', function (e) { if (e.target === sd) closeSearch(); });
    sr.addEventListener('click', function (e) { var a = e.target.closest('a'); if (a && a.getAttribute('href').indexOf('#') !== -1) closeSearch(); });
    si.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { var a = $('a', sr); if (a) { e.preventDefault(); a.click(); } }
      if (e.key === 'ArrowDown') { var f = $('a', sr); if (f) { e.preventDefault(); f.focus(); } }
    });
  }
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openSearch(); }
  });
  if (location.hash === '#hladat') setTimeout(openSearch, 0);

  /* ---------- Mobilné menu ---------- */
  var burger = $('[data-burger]'), drawer = $('#drawer'), bg = $('.drawer-bg');
  if (burger && drawer) {
    var setD = function (open) {
      drawer.hidden = !open; bg.hidden = !open; burger.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('no-scroll', open);
      if (open) $('a,summary,button', drawer).focus(); else burger.focus();
    };
    burger.addEventListener('click', function () { setD(true); });
    $$('[data-close]').forEach(function (x) { x.addEventListener('click', function () { setD(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !drawer.hidden) setD(false); });
    if (location.hash === '#menu') setTimeout(function () { burger.click(); }, 0);
  }

  /* ---------- Obrázky: bezpečný fallback ---------- */
  $$('img[data-fallback]').forEach(function (img) {
    var fail = function () { img.classList.add('img-failed'); img.removeAttribute('src'); };
    if (img.complete && !img.naturalWidth) fail(); else img.addEventListener('error', fail);
  });

  /* ---------- Dnes v obci (úvod) ---------- */
  function todayPanel(c) {
    var w = $('[data-today-waste]'), src = document.getElementById('odpad-data');
    if (!w || !src) return;
    var d = new Date(), iso = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    var dt = $('[data-today-date]');
    if (dt) { var t = d.toLocaleDateString('sk-SK', { weekday: 'long', day: 'numeric', month: 'long' }); dt.textContent = 'Dnes je ' + t; }
    var list = []; try { list = JSON.parse(src.textContent); } catch (e) {}
    var n = list.filter(function (o) { return o.d >= iso && (!c || o.c === 'Celá obec' || o.c.indexOf(c) !== -1); }).sort(function (a, b) { return a.d < b.d ? -1 : 1; })[0];
    var evEl = $('[data-today-ev]'), evSrc = document.getElementById('podujatia-data');
    if (evEl && evSrc) { var evs = []; try { evs = JSON.parse(evSrc.textContent); } catch (e) {}
      var ev = evs.filter(function (o) { return o.d >= iso; })[0];
      if (ev) { var ed = new Date(ev.d + 'T00:00:00'); $('[data-ev-when]', evEl).textContent = 'Najbližšie podujatie · ' + ed.toLocaleDateString('sk-SK', { weekday: 'short', day: 'numeric', month: 'numeric' }) + (ev.c ? ' o ' + ev.c : ''); $('[data-ev-title]', evEl).textContent = ev.t; evEl.hidden = false; } }
    var lab = $('[data-today-cast]'); if (lab) lab.textContent = c ? '· ' + c : '';
    if (!n) { w.textContent = 'termíny zatiaľ nie sú zverejnené'; return; }
    var nd = new Date(n.d + 'T00:00:00'), diff = Math.round((nd - new Date(iso + 'T00:00:00')) / 864e5);
    var kedy = diff === 0 ? 'dnes' : diff === 1 ? 'zajtra' : nd.toLocaleDateString('sk-SK', { weekday: 'long', day: 'numeric', month: 'numeric' });
    w.textContent = n.t + ' – ' + kedy;
  }

  /* ---------- Satelitná mapa územia ---------- */
  (function () {
    var el = document.getElementById('mapa');
    if (!el) return;
    function init() {
      var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = el.dataset.leafletCss; document.head.appendChild(css);
      var js = document.createElement('script'); js.src = el.dataset.leafletJs;
      js.onload = function () {
        var L = window.L;
        var map = L.map(el, { scrollWheelZoom: false, attributionControl: true, zoomControl: true });
        map.attributionControl.setPrefix(false);
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Snímky © Esri' }).addTo(map);
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, opacity: .9 }).addTo(map);
        fetch(el.dataset.geo).then(function (r) { return r.json(); }).then(function (g) {
          var hr = L.geoJSON(g, { style: { color: '#E3121B', weight: 4, opacity: .95, fillColor: '#E3121B', fillOpacity: .06 } }).addTo(map);
          map.fitBounds(hr.getBounds(), { padding: [24, 24] });
        });
        el.addEventListener('click', function () { map.scrollWheelZoom.enable(); });
        el.addEventListener('mouseleave', function () { map.scrollWheelZoom.disable(); });
      };
      document.body.appendChild(js);
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); init(); } }, { rootMargin: '400px' });
      io.observe(el);
    } else init();
  })();

  /* ---------- Živé počasie v banneri (Open-Meteo, bez kľúča) ---------- */
  (function () {
    var hx = $('.hx'), box = $('[data-wx]');
    if (!hx || !box) return;
    var IC = {
      slnko: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#C98A00" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5" fill="#FFC83D"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
      mesiac: '<svg width="20" height="20" viewBox="0 0 24 24" fill="#7A8AA8"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
      oblacno: '<svg width="20" height="20" viewBox="0 0 24 24" fill="#9AA7B2"><path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5 4.3 4.3 0 0 1 17.5 18z"/></svg>',
      hmla: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7D8A94" stroke-width="2" stroke-linecap="round"><path d="M4 9h16M3 13h18M5 17h14"/></svg>',
      dazd: '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="#9AA7B2" d="M7 14a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 6.5 3.8 3.8 0 0 1 16.5 14z"/><path stroke="#2F7FD1" stroke-width="2" stroke-linecap="round" d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/></svg>',
      sneh: '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="#9AA7B2" d="M7 13a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 5.5 3.8 3.8 0 0 1 16.5 13z"/><g fill="#5B9BD5"><circle cx="8" cy="17" r="1.4"/><circle cx="12" cy="20" r="1.4"/><circle cx="16" cy="17" r="1.4"/></g></svg>',
      burka: '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="#7D8A94" d="M7 13a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 5.5 3.8 3.8 0 0 1 16.5 13z"/><path fill="#FFC83D" d="M12 13l-3 5h3l-1 4 4-6h-3l1-3z"/></svg>'
    };
    function druh(c, day) {
      if (c === 0 || c === 1) return day ? ['slnko', c ? 'prevažne jasno' : 'jasno'] : ['mesiac', 'jasno'];
      if (c === 2) return [day ? 'slnko' : 'oblacno', 'polooblačno'];
      if (c === 3) return ['oblacno', 'zamračené'];
      if (c === 45 || c === 48) return ['hmla', 'hmla'];
      if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['sneh', c === 71 || c === 85 ? 'slabé sneženie' : 'sneženie'];
      if (c >= 95) return ['burka', 'búrka'];
      if (c === 56 || c === 57 || c === 66 || c === 67) return ['dazd', 'mrznúci dážď'];
      if (c >= 51 && c <= 55) return ['dazd', 'mrholenie'];
      if (c >= 61 && c <= 82) return ['dazd', c === 61 || c === 80 ? 'slabý dážď' : 'dážď'];
      return ['oblacno', ''];
    }
    function show(t, c, day) {
      var d = druh(c, day), k = d[0];
      $('[data-wx-icon]').innerHTML = IC[k];
      $('[data-wx-t]').textContent = Math.round(t).toLocaleString('sk-SK').replace('-', '−') + ' °C';
      $('[data-wx-d]').textContent = d[1];
      box.title = 'Aktuálne počasie v Nemeckej (Open-Meteo)';
      box.hidden = false;
      var fx = k === 'sneh' ? 'sneh' : (k === 'dazd' || k === 'burka') ? 'dazd' : k === 'hmla' ? 'hmla' : (k === 'slnko' && day) ? 'slnko' : '';
      hx.dataset.wx = fx;
      if (fx === 'sneh' || fx === 'dazd') particles(fx, c);
    }
    function particles(kind, c) {
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var cv = $('.hx-fx', hx); if (!cv || !cv.getContext) return;
      var ctx = cv.getContext('2d'), W, H, P = [], run = true, vis = true;
      var heavy = kind === 'sneh' ? (c === 75 || c === 86) : (c === 65 || c === 82 || c >= 95);
      var mobile = innerWidth < 760, n = (kind === 'sneh' ? 70 : 90) * (mobile ? .45 : 1) * (heavy ? 1.6 : 1);
      function size() { var r = Math.min(devicePixelRatio || 1, 2); W = hx.clientWidth; H = hx.clientHeight; cv.width = W * r; cv.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0); }
      function mk(y) { return kind === 'sneh'
        ? { x: Math.random() * W, y: y == null ? Math.random() * H : y, r: 1.4 + Math.random() * 3, v: .35 + Math.random() * .9, s: Math.random() * 6.28, a: .55 + Math.random() * .4 }
        : { x: Math.random() * W, y: y == null ? Math.random() * H : y, l: 10 + Math.random() * 14, v: 7 + Math.random() * 6, a: .18 + Math.random() * .25 }; }
      size(); for (var i = 0; i < n; i++) P.push(mk());
      addEventListener('resize', size);
      document.addEventListener('visibilitychange', function () { run = !document.hidden; if (run && vis) loop(); });
      if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { vis = e[0].isIntersecting; if (vis && run) loop(); }).observe(hx);
      var going = false;
      function loop() { if (going) return; going = true; requestAnimationFrame(step); }
      function step() {
        if (!run || !vis) { going = false; return; }
        ctx.clearRect(0, 0, W, H);
        for (var i = 0; i < P.length; i++) { var p = P[i];
          if (kind === 'sneh') { p.s += .012; p.y += p.v; p.x += Math.sin(p.s) * .45 + .15;
            ctx.globalAlpha = p.a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
          else { p.y += p.v; p.x -= p.v * .18;
            ctx.globalAlpha = p.a; ctx.strokeStyle = '#DCE9F5'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.l * .18, p.y - p.l); ctx.stroke(); }
          if (p.y > H + 10 || p.x > W + 10 || p.x < -10) P[i] = mk(-10);
        }
        ctx.globalAlpha = 1; requestAnimationFrame(step);
      }
      loop();
    }
    var test = (location.search.match(/[?&]pocasie=(\w+)/) || [])[1];
    if (test) { var T = { sneh: [-3, 73, 1], dazd: [6, 63, 1], slnko: [12, 0, 1], hmla: [1, 45, 1], burka: [18, 95, 1] }[test]; if (T) return show(T[0], T[1], T[2]); }
    try { var c0 = JSON.parse(sessionStorage.getItem('wx') || 'null'); if (c0 && Date.now() - c0.ts < 15 * 60 * 1000) return show(c0.t, c0.c, c0.d); } catch (e) {}
    fetch('https://api.open-meteo.com/v1/forecast?latitude=48.81&longitude=19.42&current=temperature_2m,weather_code,is_day&timezone=Europe%2FBratislava')
      .then(function (r) { return r.json(); })
      .then(function (j) { var cu = j.current; if (!cu) return;
        try { sessionStorage.setItem('wx', JSON.stringify({ ts: Date.now(), t: cu.temperature_2m, c: cu.weather_code, d: cu.is_day })); } catch (e) {}
        show(cu.temperature_2m, cu.weather_code, cu.is_day); })
      .catch(function () {});
  })();

  /* ---------- Striedanie fotiek v banneri ---------- */
  (function () {
    var all = $$('.hx-slides img'), zima = all.filter(function (i) { return i.hasAttribute('data-zima'); });
    var mes = new Date().getMonth(), jeZima = mes === 11 || mes <= 1;
    var im = all;
    if (zima.length) {
      if (jeZima) { all.forEach(function (i) { i.classList.toggle('on', false); if (!i.hasAttribute('data-zima')) i.hidden = true; });
        zima.forEach(function (i) { i.src = i.dataset.src; }); zima[0].classList.toggle('on', true); im = zima; }
      else { zima.forEach(function (i) { i.hidden = true; }); im = all.filter(function (i) { return !i.hasAttribute('data-zima'); }); }
    }
    if (im.length < 2 || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var k = 0;
    setInterval(function () {
      if (document.hidden) return;
      im[k].classList.toggle('on', false); k = (k + 1) % im.length; im[k].classList.toggle('on', true);
    }, 7000);
  })();
})();

/* Fotogaléria: filter rokov + prehliadač fotiek na celú obrazovku */
(function () {
  var chips = document.querySelectorAll('[data-rok-f]');
  if (chips.length) {
    var cards = document.querySelectorAll('.album-card[data-rok]'), empty = document.querySelector('.alb-empty');
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        var r = c.getAttribute('data-rok-f'), n = 0;
        chips.forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); });
        cards.forEach(function (a) { var ok = !r || a.getAttribute('data-rok') === r; a.hidden = !ok; if (ok) n++; });
        if (empty) empty.hidden = n > 0;
      });
    });
  }
  var box = document.querySelector('[data-lb]');
  if (!box) return;
  var links = Array.prototype.slice.call(box.querySelectorAll('a'));
  var ico = function (d) { return '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  var lb = document.createElement('div');
  lb.className = 'lb'; lb.hidden = true;
  lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Prehliadač fotiek');
  lb.innerHTML = '<img alt=""><p class="lb-c" aria-live="polite"></p>' +
    '<button type="button" class="lb-p" aria-label="Predchádzajúca fotka">' + ico('M15 6l-6 6 6 6') + '</button>' +
    '<button type="button" class="lb-n" aria-label="Ďalšia fotka">' + ico('M9 6l6 6-6 6') + '</button>' +
    '<button type="button" class="lb-x" aria-label="Zavrieť">' + ico('M6 6l12 12M18 6L6 18') + '</button>';
  document.body.appendChild(lb);
  var img = lb.querySelector('img'), cap = lb.querySelector('.lb-c'), i = 0, last = null;
  function show(k) {
    i = (k + links.length) % links.length;
    img.src = links[i].href; img.alt = links[i].querySelector('img').alt;
    cap.textContent = (i + 1) + ' / ' + links.length;
    [i + 1, i - 1].forEach(function (j) { var a = links[(j + links.length) % links.length]; if (a) { var p = new Image(); p.src = a.href; } });
  }
  function open(k) { last = document.activeElement; lb.hidden = false; document.body.style.overflow = 'hidden'; show(k); lb.querySelector('.lb-x').focus(); }
  function close() { lb.hidden = true; img.src = ''; document.body.style.overflow = ''; if (last) last.focus(); }
  links.forEach(function (a, k) { a.addEventListener('click', function (e) { e.preventDefault(); open(k); }); });
  lb.querySelector('.lb-p').addEventListener('click', function () { show(i - 1); });
  lb.querySelector('.lb-n').addEventListener('click', function () { show(i + 1); });
  lb.querySelector('.lb-x').addEventListener('click', close);
  lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(i - 1);
    else if (e.key === 'ArrowRight') show(i + 1);
  });
  var x0 = null;
  lb.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) show(dx < 0 ? i + 1 : i - 1);
  });
})();

/* Napíšte nám – pripraví e-mail (statický web nemá server) */
(function () {
  var f = document.querySelector('[data-mailform]');
  if (!f) return;
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = function (n) { return (f.elements[n].value || '').trim(); };
    var err = f.querySelector('.f-err');
    if (!v('meno') || !v('sprava')) { err.hidden = false; return; }
    err.hidden = true;
    var body = v('sprava') + '\n\n--\n' + v('meno') + (v('adresa') ? '\n' + v('adresa') : '') + (v('telefon') ? '\nTel.: ' + v('telefon') : '');
    location.href = 'mailto:' + f.getAttribute('data-mailform') + '?subject=' + encodeURIComponent('[Web] ' + v('predmet')) + '&body=' + encodeURIComponent(body);
  });
})();

/* Tabuľky: popisky stĺpcov pre mobilné karty */
(function () {
  document.querySelectorAll('table').forEach(function (t) {
    var th = t.querySelectorAll('thead th');
    if (!th.length) return;
    var labels = Array.prototype.map.call(th, function (h) { return h.textContent.trim(); });
    t.querySelectorAll('tbody tr').forEach(function (tr) {
      Array.prototype.forEach.call(tr.children, function (td, i) {
        if (labels[i] && !td.hasAttribute('data-label')) td.setAttribute('data-label', labels[i]);
        if (i > 0 && td.childNodes.length > 1 && !td.querySelector(':scope > .tdv')) {
          var w = document.createElement('span'); w.className = 'tdv';
          while (td.firstChild) w.appendChild(td.firstChild);
          td.appendChild(w);
        }
      });
    });
    t.classList.add('t-cards');
  });
})();
