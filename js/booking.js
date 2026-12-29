/* Demo booking flow (#booking), Design A "Work order" restyle. Classic deferred script, no modules.
   Demo mode: state lives in memory only. No fetch, no storage, nothing is sent. Works on file://. */
(function () {
  'use strict';
  var root = document.getElementById('booking');
  var flow = document.getElementById('bkFlow');
  var form = document.getElementById('bkForm');
  if (!root || !flow || !form) return;
  flow.hidden = false;

  var TZ = 'America/New_York';
  var SHOP = '+15555550100';
  /* shop hours in minutes after midnight, by weekday (0 = Sunday) */
  var HOURS = { 0: [720, 1020], 1: [540, 1140], 2: [540, 1140], 3: [540, 1140], 4: [540, 1140], 5: [540, 1140], 6: [540, 1140] };
  var STEP = 90; /* slot spacing in minutes */
  var SERVICES = {
    full: { name: 'Full detail', mins: 240 },
    interior: { name: 'Interior detail', mins: 150 },
    wax: { name: 'Wash & hand wax', mins: 90 },
    tint: { name: 'Window tint', mins: 120 },
    oil: { name: 'Oil change', mins: 45 },
    express: { name: 'Express wash', mins: 30 }
  };
  var NEXT_LABEL = { 1: 'Choose a date', 2: 'Choose a time', 3: 'Add your details', 4: 'Confirm booking' };
  var NEED = { 1: 'Choose a service to continue.', 2: 'Choose a day to continue.', 3: 'Choose a time to continue.' };

  var state = { step: 1, reached: 1, service: null, date: null, time: null };
  /* which zones of the little sedan each service covers (step 1) */
  var ZONES = { full: 'int glass paint wheels hood', interior: 'int', wax: 'paint wheels', tint: 'glass', oil: 'hood', express: 'paint' };

  var $ = function (id) { return document.getElementById(id); };
  var panes = form.querySelectorAll('.bk-pane');
  var stepBtns = root.querySelectorAll('.bk-step');
  var live = $('bkLive'), msg = $('bkMsg'), back = $('bkBack'), next = $('bkNext'), foot = $('bkFoot');
  var F = form.elements;
  var datesEl = $('bkDates'), timesEl = $('bkTimes');

  /* ---------- time helpers (all in shop time, America/New_York) ---------- */
  function nyNow() {
    var p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return { y: +p.year, m: +p.month, d: +p.day, mins: (+p.hour % 24) * 60 + (+p.minute) };
  }
  var NOW = nyNow();
  /* work-order number: WO- plus 4 digits, fixed for this visit */
  var WO = 'WO-' + String(1000 + (Date.now() % 9000));
  if ($('woNo')) $('woNo').textContent = WO;

  /* keep the sticky step strip (mobile) clear of any fixed or sticky site header */
  var hdr = document.querySelector('header.top'), ticking = false;
  function topOffset() {
    if (!hdr) return 0;
    var cs = getComputedStyle(hdr);
    if (cs.position !== 'fixed' && cs.position !== 'sticky') return 0;
    var b = hdr.getBoundingClientRect().bottom;
    return b > 0 && cs.visibility !== 'hidden' && +cs.opacity > 0.1 ? Math.round(b) : 0;
  }
  function syncTop() { ticking = false; root.style.setProperty('--stick-top', topOffset() + 'px'); }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(syncTop); } }, { passive: true });
  window.addEventListener('resize', syncTop);
  syncTop();
  /* calendar days are UTC-noon Dates so DST never shifts them */
  function day(offset) { return new Date(Date.UTC(NOW.y, NOW.m - 1, NOW.d + offset, 12)); }
  function key(dt) { return dt.toISOString().slice(0, 10); }
  function fromKey(k) { var a = k.split('-'); return new Date(Date.UTC(+a[0], a[1] - 1, +a[2], 12)); }
  var fmtW = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });
  var fmtM = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
  var fmtLong = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
  var fmtShort = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  var fmtT = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
  function clock(mins) { return fmtT.format(new Date(Date.UTC(2000, 0, 1, Math.floor(mins / 60), mins % 60))); }
  function shortHour(mins) { var h = Math.floor(mins / 60) % 12 || 12; return String(h); }

  /* seeded "Taken" slots: 2 or 3 per day, stable for a given date */
  function seed(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function slotsFor(dt, svc) {
    var hrs = HOURS[dt.getUTCDay()], all = [], s;
    for (s = hrs[0]; s + 30 <= hrs[1]; s += STEP) all.push(s);
    var r = seed(key(dt)), n = 2 + (r % 2), taken = {};
    for (var i = 0; i < n; i++) { taken[all[(r >>> (i * 5)) % all.length]] = true; }
    var isToday = key(dt) === key(day(0));
    var dur = svc ? SERVICES[svc].mins : 30;
    return all.filter(function (m) { return m + dur <= hrs[1]; }).map(function (m) {
      return { mins: m, taken: !!taken[m], past: isToday && m <= NOW.mins + 30 };
    });
  }
  function openCount(dt) { return slotsFor(dt, state.service).filter(function (x) { return !x.taken && !x.past; }).length; }

  /* ---------- rendering ---------- */
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function renderDates() {
    datesEl.textContent = '';
    for (var i = 0; i < 14; i++) {
      var dt = day(i), k = key(dt), hrs = HOURS[dt.getUTCDay()], free = openCount(dt);
      var lab = el('label', 'tile' + (free ? '' : ' is-off'));
      var inp = el('input'); inp.type = 'radio'; inp.name = 'date'; inp.value = k; inp.disabled = !free;
      inp.checked = state.date === k && !!free;
      var aria = fmtLong.format(dt) + (i === 0 ? ', today' : '') + (free ? ', ' + free + ' times open' : (i === 0 ? ', closed for the rest of today' : ', fully booked'));
      inp.setAttribute('aria-label', aria);
      lab.appendChild(inp);
      lab.appendChild(el('span', 'd-w', i === 0 ? 'Today' : fmtW.format(dt)));
      lab.appendChild(el('span', 'd-n', String(dt.getUTCDate())));
      lab.appendChild(el('span', 'd-m', fmtM.format(dt)));
      lab.appendChild(el('span', 'd-h', free ? shortHour(hrs[0]) + '&ndash;' + shortHour(hrs[1]) : (i === 0 ? 'Closed' : 'Full')));
      datesEl.appendChild(lab);
    }
    if (state.date && !form.querySelector('input[name="date"]:checked')) { state.date = null; state.time = null; }
  }

  function renderTimes() {
    timesEl.textContent = '';
    if (!state.date) return;
    var list = slotsFor(fromKey(state.date), state.service);
    var svc = state.service ? SERVICES[state.service].name : 'this service';
    $('bkTimeSub').textContent = 'Times on ' + fmtShort.format(fromKey(state.date)) + '. Slots that would run past closing for ' + svc.toLowerCase() + ' are left out.';
    if (!list.length) { timesEl.appendChild(el('p', 'bk-empty', 'No times fit this service on that day. Go back and pick another day, or call the shop.')); return; }
    list.forEach(function (s) {
      var off = s.taken || s.past;
      var lab = el('label', 'tile' + (off ? ' is-off' : ''));
      var inp = el('input'); inp.type = 'radio'; inp.name = 'time'; inp.value = String(s.mins); inp.disabled = off;
      inp.checked = state.time === s.mins && !off;
      lab.appendChild(inp);
      var t = clock(s.mins);
      if (off) {
        lab.appendChild(el('s', '', t));
        lab.appendChild(el('small', '', s.taken ? 'Taken' : 'Passed'));
        inp.setAttribute('aria-label', t + ', ' + (s.taken ? 'taken' : 'already passed'));
      } else {
        lab.appendChild(el('span', '', t));
        lab.appendChild(el('small', '', 'until ' + clock(s.mins + SERVICES[state.service].mins)));
      }
      timesEl.appendChild(lab);
    });
    if (state.time != null && !form.querySelector('input[name="time"]:checked')) state.time = null;
  }

  function sum(name, text, done) {
    var v = root.querySelector('[data-sum="' + name + '"]');
    if (v) v.textContent = text;
  }
  function details() {
    return { name: F.name.value.trim(), phone: F.phone.value.trim(), car: F.car.value.trim(), note: F.note.value.trim() };
  }
  function refreshSummary() {
    sum('service', state.service ? SERVICES[state.service].name : 'Not chosen yet');
    sum('date', state.date ? fmtShort.format(fromKey(state.date)) : 'Not chosen yet');
    sum('time', state.time != null ? clock(state.time) : 'Not chosen yet');
    var d = details();
    sum('details', d.name || d.car ? [d.name, d.car].filter(Boolean).join(', ') : 'Not filled in yet');
    var done = { 1: !!state.service, 2: !!state.date, 3: state.time != null, 4: state.step === 5 };
    stepBtns.forEach(function (b) {
      var n = +b.getAttribute('data-go');
      b.classList.toggle('is-done', done[n] && n !== state.step);
      b.disabled = state.step === 5 || n > state.reached || n === state.step;
      if (n === state.step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
  }

  /* ---------- navigation ---------- */
  var HEADS = { 1: 'Step 1 of 4: choose a service', 2: 'Step 2 of 4: choose a day', 3: 'Step 3 of 4: choose a time', 4: 'Step 4 of 4: your details', 5: 'Booking confirmed (demo, nothing sent)' };
  function go(n, focus) {
    state.step = n;
    if (n > state.reached && n < 5) state.reached = n;
    if (n === 2) renderDates();
    if (n === 3) renderTimes();
    panes.forEach(function (p) { p.hidden = +p.getAttribute('data-pane') !== n; });
    root.setAttribute('data-step', String(n));
    foot.hidden = n === 5;
    back.disabled = n === 1;
    if (n < 5) next.textContent = NEXT_LABEL[n];
    msg.textContent = '';
    clearPaneError();
    refreshSummary();
    live.textContent = HEADS[n];
    if (focus !== false) {
      var h = form.querySelector('.bk-pane[data-pane="' + n + '"] .bk-h');
      if (h) {
        var r = root.querySelector('.bk-card').getBoundingClientRect();
        if (r.top < topOffset()) root.querySelector('.bk-card').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        h.focus({ preventScroll: true });
      }
    }
    root.dispatchEvent(new CustomEvent('booking:step', { bubbles: true, detail: { step: n } }));
  }
  function zone() { var c = $('woCar'); if (c) c.setAttribute('data-z', state.service ? ZONES[state.service] : ''); }
  function clearPaneError() { panes.forEach(function (p) { p.classList.remove('has-err'); }); }
  function paneError(n) {
    msg.textContent = NEED[n];
    var p = form.querySelector('.bk-pane[data-pane="' + n + '"]'); p.classList.add('has-err');
    var first = p.querySelector('input:not(:disabled)'); if (first) first.focus();
  }

  /* ---------- details validation ---------- */
  var RULES = {
    name: function (v) { return v.length >= 2 ? '' : 'Enter your name so the shop knows who to expect.'; },
    phone: function (v) { var d = v.replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? '' : 'Enter a 10-digit mobile number, like (555) 555-0142.'; },
    car: function (v) { return v.length >= 2 ? '' : 'Enter the make and model, like Honda CR-V.'; }
  };
  var touched = {};
  function check(name) {
    var input = F[name], err = RULES[name](input.value.trim());
    input.setAttribute('aria-invalid', err ? 'true' : 'false');
    $(input.id + 'Err').textContent = err;
    return !err;
  }
  ['name', 'phone', 'car'].forEach(function (n) {
    F[n].addEventListener('blur', function () { if (F[n].value.trim() || touched[n]) { touched[n] = true; check(n); } });
    F[n].addEventListener('input', function () { if (touched[n]) check(n); refreshSummary(); });
  });

  /* ---------- events ---------- */
  form.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'service') { state.service = t.value; zone(); if (state.date) renderDates(); state.time = null; }
    else if (t.name === 'date') { state.date = t.value; state.time = null; }
    else if (t.name === 'time') { state.time = +t.value; }
    else return;
    msg.textContent = ''; clearPaneError();
    /* changing an earlier answer re-locks the steps that depend on it */
    if (t.name === 'service') state.reached = Math.min(state.reached, state.date ? 3 : 2);
    if (t.name === 'date') state.reached = Math.min(state.reached, 3);
    refreshSummary();
  });

  /* Enter on a tile advances, like the Next button */
  form.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.type === 'radio') { e.preventDefault(); next.click(); }
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var n = state.step;
    if (n === 1 && !state.service) return paneError(1);
    if (n === 2 && !state.date) return paneError(2);
    if (n === 3 && state.time == null) return paneError(3);
    if (n < 4) return go(n + 1);
    if (n === 4) {
      var bad = ['name', 'phone', 'car'].filter(function (k) { touched[k] = true; return !check(k); });
      if (bad.length) { msg.textContent = bad.length === 1 ? 'One detail needs a fix before you confirm.' : bad.length + ' details need a fix before you confirm.'; F[bad[0]].focus(); return; }
      finish();
    }
  });
  back.addEventListener('click', function () { if (state.step > 1) go(state.step - 1); });
  stepBtns.forEach(function (b) { b.addEventListener('click', function () { var n = +b.getAttribute('data-go'); if (n <= state.reached) go(n); }); });

  /* menu "Book this" links preselect a service */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-book]');
    if (!a) return;
    var v = a.getAttribute('data-book'), r = form.querySelector('input[name="service"][value="' + v + '"]');
    if (!r || state.step === 5) return;
    r.checked = true; state.service = v; state.time = null; zone();
    if (state.step !== 1) go(1, false); else refreshSummary();
  });

  /* ---------- confirmation ---------- */
  var booking = null;
  function finish() {
    next.disabled = true; back.disabled = true; next.setAttribute('aria-busy', 'true'); next.textContent = 'Booking…';
    setTimeout(function () {
      next.disabled = false; next.removeAttribute('aria-busy');
      var d = details(), dt = fromKey(state.date), svc = SERVICES[state.service];
      var ref = WO;
      booking = { ref: ref, svc: svc, dt: dt, start: state.time, end: state.time + svc.mins, d: d };
      $('tkRef').textContent = ref;
      $('tkSvc').textContent = svc.name;
      $('tkDate').textContent = fmtLong.format(dt);
      $('tkTime').textContent = clock(booking.start) + ' – ' + clock(booking.end);
      $('tkCar').textContent = d.car;
      if ($('tkName')) $('tkName').textContent = d.name;
      var body = 'Hi, I’d like to book: ' + svc.name + ' on ' + fmtShort.format(dt) + ' at ' + clock(booking.start) + '. Car: ' + d.car + '. Name: ' + d.name + (d.note ? '. Note: ' + d.note : '') + ' (ref ' + ref + ')';
      $('tkSms').href = 'sms:' + SHOP + '?body=' + encodeURIComponent(body);
      go(5);
      var done = form.querySelector('.bk-done');
      done.classList.remove('is-in'); void done.offsetWidth; done.classList.add('is-in');
      root.dispatchEvent(new CustomEvent('booking:confirmed', { bubbles: true, detail: { ref: ref } }));
    }, 650);
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  $('tkIcs').addEventListener('click', function () {
    if (!booking) return;
    var ymd = key(booking.dt).replace(/-/g, '');
    var t = function (m) { return ymd + 'T' + pad(Math.floor(m / 60)) + pad(m % 60) + '00'; };
    var now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    var esc = function (s) { return s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'); };
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Auto Care//Demo booking//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + booking.ref + '-' + ymd + '@auto-care.example', 'DTSTAMP:' + now,
      'DTSTART;TZID=America/New_York:' + t(booking.start), 'DTEND;TZID=America/New_York:' + t(booking.end),
      'SUMMARY:' + esc(booking.svc.name + ' at Auto Care'),
      'LOCATION:' + esc('123 Main St, Unit 2, Your Town'),
      'DESCRIPTION:' + esc('Demo booking ' + booking.ref + ' (not sent). Car: ' + booking.d.car + '. Text or call (555) 555-0100 to confirm.'),
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    var a = el('a'); a.href = url; a.download = 'auto-care-' + booking.ref + '.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    live.textContent = 'Calendar file downloaded.';
  });

  $('bkAgain').addEventListener('click', function () {
    form.reset(); booking = null; touched = {};
    ['name', 'phone', 'car'].forEach(function (n) { F[n].removeAttribute('aria-invalid'); $(F[n].id + 'Err').textContent = ''; });
    state = { step: 1, reached: 1, service: null, date: null, time: null };
    form.querySelector('.bk-done').classList.remove('is-in');
    zone();
    go(1);
  });

  go(1, false);
})();
