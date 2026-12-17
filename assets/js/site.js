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
  }
  $$('[data-cast-select]').forEach(function (s) { s.addEventListener('change', function () { applyCast(s.value); }); });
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
  function parseHours() {
    var map = {};
    $$('.hours li[data-den]').forEach(function (li) {
      var wd = +li.dataset.den; // 1 = pondelok
      var iv = [], re = /(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/g, m;
      while ((m = re.exec(li.dataset.cas || ''))) iv.push([+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]]);
      map[wd] = iv;
    });
    return map;
  }
  function hm(min) { return Math.floor(min / 60) + ':' + pad(min % 60); }
  function openStatus() {
    var map = parseHours(); if (!Object.keys(map).length) return null;
    var d = new Date(), wd = d.getDay(), m = d.getHours() * 60 + d.getMinutes(), iv = map[wd] || [];
    for (var i = 0; i < iv.length; i++) {
      if (m >= iv[i][0] && m < iv[i][1]) return { cls: 'live', text: 'Práve otvorené (do ' + hm(iv[i][1]) + ')', short: 'Otvorené' };
      if (i + 1 < iv.length && m >= iv[i][1] && m < iv[i + 1][0]) return { cls: 'soon', text: 'Obedná prestávka (otvárame o ' + hm(iv[i + 1][0]) + ')', short: 'Prestávka' };
    }
    // najbližšie otvorenie
    var next = null;
    for (var k = 0; k < 8 && !next; k++) {
      var day = (wd + k) % 7, list = map[day] || [];
      for (var j = 0; j < list.length; j++) {
        if (k > 0 || list[j][0] > m) { next = { k: k, day: day, at: list[j][0] }; break; }
      }
    }
    var when = !next ? '' : next.k === 0 ? 'dnes o ' + hm(next.at) : next.k === 1 ? 'zajtra o ' + hm(next.at) : 'v ' + DNI[next.day] + ' o ' + hm(next.at);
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
    var typ = '', dq = '';
    var applyDocs = function () {
      var shown = 0;
      $$('tbody tr[data-typ]', docsT).forEach(function (r) {
        var ok = (!typ || r.dataset.typ === typ) && (!dq || norm(r.dataset.title).indexOf(dq) !== -1);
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
})();
