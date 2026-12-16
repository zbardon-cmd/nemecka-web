(function () {
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var now = new Date(), today = iso(now);
  function days(a, b) { return Math.round((new Date(a) - new Date(b)) / 864e5); }

  // Úradná tabuľa: stav vyvesené / zvesené / pripravuje sa
  document.querySelectorAll('[data-od]').forEach(function (el) {
    var od = el.dataset.od, dd = el.dataset.do, b = el.querySelector('[data-status]');
    var st = od > today ? ['Pripravuje sa', 'soon'] : (dd && dd < today ? ['Zvesené', 'past'] : ['Vyvesené', 'live']);
    if (b) { b.textContent = st[0]; b.className = 'badge ' + st[1]; }
    el.classList.add('st-' + st[1]);
  });
  var arch = document.querySelector('[data-archiv]');
  if (arch) arch.addEventListener('change', function () { document.body.classList.toggle('show-past', arch.checked); });

  // Riadok tabuľky klikateľný celý
  document.querySelectorAll('tr[data-od]').forEach(function (tr) {
    var a = tr.querySelector('a.rowlink');
    if (a) tr.addEventListener('click', function (e) { if (e.target.tagName !== 'A') a.click(); });
  });

  // Aktuality: štítok Nové (do 7 dní)
  document.querySelectorAll('[data-pub]').forEach(function (el) {
    var d = days(today, el.dataset.pub), b = el.querySelector('[data-new]');
    if (b && d >= 0 && d <= 7) b.hidden = false;
  });

  // Podujatia: štítky Dnes / Čoskoro / Ukončené
  document.querySelectorAll('.events').forEach(function (list) {
    var upcoming = list.hasAttribute('data-upcoming'), shown = 0;
    list.querySelectorAll('.ev').forEach(function (ev) {
      var d = days(ev.dataset.date, today), b = ev.querySelector('[data-evstatus]');
      var st = d < 0 ? ['Ukončené', 'past'] : d === 0 ? ['Dnes', 'live'] : d <= 14 ? ['Čoskoro', 'soon'] : ['Plánované', 'plan'];
      b.textContent = st[0]; b.className = 'badge ' + st[1]; b.hidden = false;
      if (d < 0) { ev.classList.add('is-past'); var i = ev.querySelector('[data-ics]'); if (i) i.remove(); if (upcoming) ev.hidden = true; }
      if (!ev.hidden) shown++;
    });
    var em = list.querySelector('.ev-empty'); if (em && !shown) em.hidden = false;
  });

  // Uloženie do kalendára (.ics)
  document.querySelectorAll('[data-ics]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var ev = btn.closest('.ev'), d = ev.dataset.date.replace(/-/g, ''), t = (ev.dataset.cas || '').match(/(\d{1,2}):(\d{2})/);
      var start, end;
      if (t) { var hh = String(t[1]).padStart(2, '0'); start = 'DTSTART;TZID=Europe/Bratislava:' + d + 'T' + hh + t[2] + '00';
        end = 'DTEND;TZID=Europe/Bratislava:' + d + 'T' + String(+t[1] + 2).padStart(2, '0') + t[2] + '00'; }
      else { var n = new Date(ev.dataset.date); n.setDate(n.getDate() + 1); start = 'DTSTART;VALUE=DATE:' + d; end = 'DTEND;VALUE=DATE:' + iso(n).replace(/-/g, ''); }
      var esc = function (s) { return (s || '').replace(/([,;\\])/g, '\\$1'); };
      var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Obec Nemecka//SK', 'BEGIN:VEVENT',
        'UID:' + d + '-' + Math.random().toString(36).slice(2) + '@nemecka', 'DTSTAMP:' + now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z',
        start, end, 'SUMMARY:' + esc(ev.dataset.title), 'LOCATION:' + esc((ev.dataset.miesto ? ev.dataset.miesto + ', ' : '') + 'Nemecká'),
        'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
      a.download = 'podujatie-' + ev.dataset.date + '.ics'; document.body.appendChild(a); a.click(); a.remove();
    });
  });

  // Odvoz odpadu: len budúce termíny, najbližší zvýraznený
  document.querySelectorAll('.waste').forEach(function (ul) {
    var first = null;
    ul.querySelectorAll('li[data-datum]').forEach(function (li) {
      if (li.dataset.datum < today) li.hidden = true; else if (!first) first = li;
    });
    if (first) first.classList.add('next');
    else { var e = ul.parentNode.querySelector('.waste-empty'); if (e) e.hidden = false; }
  });

  // Úradné hodiny: zvýrazniť dnešok
  var wd = now.getDay(); // 0 = nedeľa
  document.querySelectorAll('.hours').forEach(function (ul) {
    var li = ul.querySelector('[data-den="' + wd + '"]'), note = ul.nextElementSibling;
    if (li) { li.classList.add('today'); li.querySelector('.d').insertAdjacentHTML('beforeend', ' <span class="badge live">dnes</span>'); }
    else if (note) { note.textContent = 'Dnes je víkend, úrad je zatvorený.'; note.hidden = false; }
    if (li && li.classList.contains('closed') && note) { note.textContent = 'Dnes je nestránkový deň. Telefonicky a e-mailom sme k dispozícii.'; note.hidden = false; }
  });
})();

// Mobilné menu (drawer)
(function () {
  var b = document.querySelector('[data-burger]'), d = document.getElementById('drawer'), bg = document.querySelector('.drawer-bg');
  if (!b || !d) return;
  if (location.hash === '#menu') setTimeout(function(){ b.click(); }, 0);
  function set(open) {
    d.hidden = !open; bg.hidden = !open; b.setAttribute('aria-expanded', open);
    document.body.classList.toggle('no-scroll', open);
    if (open) d.querySelector('a,summary,button').focus(); else b.focus();
  }
  b.addEventListener('click', function () { set(true); });
  document.querySelectorAll('[data-close]').forEach(function (x) { x.addEventListener('click', function () { set(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !d.hidden) set(false); });
})();
