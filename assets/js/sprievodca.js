/* Sprievodca životnými situáciami – výber, checklist (localStorage), kopírovanie, tlač */
(function () {
  'use strict';
  var KEY = 'sprievodca';
  var opts = Array.prototype.slice.call(document.querySelectorAll('[data-sg]'));
  var res = Array.prototype.slice.call(document.querySelectorAll('[data-sg-res]'));
  if (!res.length) return;
  var state = {};
  try { state = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { state = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  document.documentElement.classList.add('sg-js');

  function count(sec) {
    var boxes = sec.querySelectorAll('[data-sg-item]'), n = 0;
    boxes.forEach(function (b) { if (b.checked) n++; });
    var c = sec.querySelector('[data-sg-count]');
    if (c) { c.textContent = n + ' / ' + boxes.length; c.classList.toggle('done', n === boxes.length && n > 0); }
  }

  function show(id, focus) {
    var found = false;
    res.forEach(function (s) { var on = s.getAttribute('data-sg-res') === id; s.hidden = !on; if (on) found = true; });
    opts.forEach(function (o) { var on = o.getAttribute('data-sg') === id; o.classList.toggle('on', on); if (on) o.setAttribute('aria-current', 'true'); else o.removeAttribute('aria-current'); });
    document.documentElement.classList.toggle('sg-has', found);
    if (found && focus) { var el = document.getElementById(id); el.focus({ preventScroll: true }); el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
    return found;
  }

  res.forEach(function (sec) {
    sec.querySelectorAll('[data-sg-item]').forEach(function (b) {
      var k = b.getAttribute('data-sg-item');
      b.checked = !!state[k];
      b.addEventListener('change', function () { if (b.checked) state[k] = 1; else delete state[k]; save(); count(sec); });
    });
    count(sec);

    var msg = sec.querySelector('[data-sg-msg]');
    sec.querySelector('[data-sg-copy]').addEventListener('click', function () {
      var t = sec.querySelector('h2').textContent + '\n';
      sec.querySelectorAll('.sg-facts > div').forEach(function (d) { t += d.querySelector('dt').textContent + ': ' + d.querySelector('dd').textContent.trim() + '\n'; });
      t += '\nPRINIESŤ:\n';
      sec.querySelectorAll('[data-sg-item]').forEach(function (b) { t += (b.checked ? '[x] ' : '[ ] ') + b.nextElementSibling.textContent + '\n'; });
      t += '\nNEMUSÍTE:\n';
      sec.querySelectorAll('.sg-not li').forEach(function (l) { t += '- ' + l.textContent + '\n'; });
      t += '\nPOZOR: ' + sec.querySelector('.sg-warn p').textContent + '\n\n' + location.href.split('#')[0] + '#' + sec.id;
      var ok = function () { msg.textContent = 'Zhrnutie je skopírované – môžete ho vložiť do správy alebo poznámok.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { fallback(t); ok(); });
      else { fallback(t); ok(); }
    });
    sec.querySelector('[data-sg-print]').addEventListener('click', function () { window.print(); });
  });

  function fallback(t) {
    var a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e) {} a.remove();
  }

  opts.forEach(function (o) {
    o.addEventListener('click', function (e) { e.preventDefault(); var id = o.getAttribute('data-sg'); history.replaceState(null, '', '#' + id); show(id, true); });
  });
  window.addEventListener('hashchange', function () { show(location.hash.slice(1), true); });
  if (!show(location.hash.slice(1), true)) res.forEach(function (s) { s.hidden = true; });
})();
