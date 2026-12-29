/* "Inspection sheet" motion
   Signature: "The Inspection" (sedan draws itself, leader labels pop with orange ticks,
   shine sweep, scrubbed on scroll). End moment: "SCHEDULED" stamp on the booking work order.
   Deps (classic UMD, defer, before this file): gsap, ScrollTrigger, SplitText, Lenis. Works on file://.
   Head script sets html.mo (full motion only: strokes/labels/header/pill wait) and removes it after
   2.5 s if this file never runs. H1 + lede are never hidden (LCP rule).
   Reduced motion: no Lenis, no transforms or stroke draws, .4 s fades only, stamp just appears. */
(function () {
  var root = document.documentElement;
  function release() { root.classList.remove('mo'); }
  if (!window.gsap || !window.ScrollTrigger) { release(); return; }
  window.__qcMotion = true;

  try {
    gsap.registerPlugin(ScrollTrigger);
    if (window.SplitText) gsap.registerPlugin(SplitText);

    var NS = 'http://www.w3.org/2000/svg';
    var $ = function (s, c) { return (c || document).querySelector(s); };
    var $$ = function (s, c) { return gsap.utils.toArray((c || document).querySelectorAll(s)); };
    var mk = function (tag, attrs, parent) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
    var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // stroke prep: dash = length, returns elements ready for { strokeDashoffset: 0 }
    var prep = function (els) {
      els.forEach(function (el) {
        var L = 0; try { L = el.getTotalLength(); } catch (e) {}
        L = Math.ceil(L || 600) + 2;
        el.style.strokeDasharray = L; el.style.strokeDashoffset = L;
      });
      return els;
    };

    /* ================= static enhancements (every mode) ================= */
    var sheet = $('.sheet'), svg = sheet && $('svg', sheet), car = svg && $('svg > g', sheet);
    var labels = $$('.sheet .lbl');                     // order: interior, glass, paint, wheels
    var dots = svg ? $$(':scope > .dot', svg) : [], leads = svg ? $$(':scope > .ld', svg) : [];
    var sweep = car && $('.sweep', car);
    var rows = $$('.svc li');
    var zoneX = [300, 470, 330, 650], zoneRow = [1, 3, 2, 0], rowZone = { 0: 3, 1: 0, 2: 2, 3: 1 };

    // orange tick beside each label name
    var tickFor = function (l) {
      var b = $('b', l); if (!b) return null;
      var t = mk('svg', { 'class': 'tick', viewBox: '0 0 13 11', 'aria-hidden': 'true' });
      var p = mk('path', { d: 'M1.5 6L5 9.5L11.5 1.5' }, t);
      if (l.classList.contains('l-gls')) b.insertBefore(t, b.firstChild); else b.appendChild(t);
      return p;
    };
    var ticks = labels.map(tickFor).filter(Boolean);

    // header Book: pen tick
    var hb = $('.top .btn');
    if (hb) { var pen = mk('svg', { 'class': 'pen', viewBox: '0 0 14 12', 'aria-hidden': 'true' }, hb); mk('path', { d: 'M1.5 6.5L5 10L12.5 1.5' }, pen); }

    // hand-drawn ring around each step number
    var rings = $$('.step .k').map(function (k) {
      var s = mk('svg', { 'class': 'ring', viewBox: '0 0 76 76', 'aria-hidden': 'true' }, k);
      return mk('path', { d: 'M40 6.5C59 7 70.5 21 70 39C69.5 58 54 70.5 36 70C17 69.5 5.5 55 6.5 37C7.5 19 21 7.5 43 8.5' }, s);
    });

    // directions arrow wrapped so it can nudge; today's hours row
    var mapLbl = $('.map span');
    if (mapLbl && mapLbl.innerHTML.indexOf('→') > -1) mapLbl.innerHTML = mapLbl.innerHTML.replace('→', '<i class="arr" aria-hidden="true">→</i>');
    try {
      var day = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'America/New_York' }).format(new Date());
      $$('.hours li').forEach(function (li) { var s = li.firstElementChild; if (s && s.textContent.trim() === day) li.classList.add('today'); });
    } catch (e) {}

    // active section stays ruled in the nav
    $$('.top nav a[href^="#"]').forEach(function (a) {
      var sec = document.getElementById(a.getAttribute('href').slice(1));
      if (sec) ScrollTrigger.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%', toggleClass: { targets: a, className: 'is-active' } });
    });

    // label hover/tap: mini shine on that zone, nudge outward, highlight the matching service row
    var miniShine = function (i) {
      if (!sweep || reduced) return;
      var x = zoneX[i] || 400;
      gsap.fromTo(sweep, { attr: { x: x - 190 }, opacity: 1 }, { attr: { x: x + 110 }, duration: .65, ease: 'power2.inOut', overwrite: true,
        onComplete: function () { gsap.set(sweep, { opacity: 0 }); } });
    };
    var hlRow = function (i) {
      var r = rows[zoneRow[i]]; if (!r) return;
      r.classList.add('is-hl'); clearTimeout(r._hl); r._hl = setTimeout(function () { r.classList.remove('is-hl'); }, 1800);
    };
    labels.forEach(function (l, i) {
      var dir = l.classList.contains('l-gls') ? 1 : -1;
      l.addEventListener('mouseenter', function () { miniShine(i); hlRow(i); if (!reduced) gsap.to(l, { x: 4 * dir, duration: .3, ease: 'power3.out' }); });
      l.addEventListener('mouseleave', function () { if (!reduced) gsap.to(l, { x: 0, duration: .4, ease: 'power3.out' }); });
      l.addEventListener('click', function () { miniShine(i); hlRow(i); });
    });
    // service row hover: matching hero zone glows if the drawing is in view
    rows.forEach(function (r, i) {
      r.addEventListener('mouseenter', function () {
        var z = rowZone[i]; if (z == null || reduced || !sheet) return;
        var bx = sheet.getBoundingClientRect(); if (bx.bottom < 0 || bx.top > innerHeight) return;
        if (dots[z]) gsap.fromTo(dots[z], { scale: 1 }, { scale: 1.9, duration: .25, yoyo: true, repeat: 1, ease: 'power2.out', transformOrigin: '50% 50%' });
        miniShine(z);
      });
    });

    /* END MOMENT ("SCHEDULED" stamp + stub) is owned by the booking markup: .bk-done.is-in CSS keyframes. */
    var bk = document.getElementById('booking');

    var mm = gsap.matchMedia();

    /* ================= REDUCED MOTION: fades only ================= */
    mm.add('(prefers-reduced-motion: reduce)', function () {
      release();
      ScrollTrigger.batch('.rv, #booking > .wrap > *, .final .wrap > *', {
        start: 'top 92%', once: true,
        onEnter: function (els) { gsap.fromTo(els, { autoAlpha: 0 }, { autoAlpha: 1, duration: .4, stagger: .05 }); }
      });
    });

    /* ================= FULL MOTION ================= */
    mm.add({ ok: '(prefers-reduced-motion: no-preference)', desk: '(min-width: 1000px)' }, function (ctx) {
      if (!ctx.conditions.ok) return;
      var isDesk = ctx.conditions.desk;

      /* ---- Lenis smooth scroll ---- */
      var lenis = null, raf = null;
      if (window.Lenis) {
        lenis = new Lenis({ autoRaf: false, anchors: true, lerp: .1 });
        lenis.on('scroll', ScrollTrigger.update);
        raf = function (t) { lenis.raf(t * 1000); };
        gsap.ticker.add(raf);
        gsap.ticker.lagSmoothing(0);
      }

      /* ---- reusable pop-in batch ---- */
      var pop = function (sel, from, to, start) {
        var els = typeof sel === 'string' ? $$(sel) : sel; if (!els.length) return;
        gsap.set(els, from);
        ScrollTrigger.batch(els, { start: start || 'top 88%', once: true,
          onEnter: function (b) { gsap.to(b, Object.assign({ autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, overwrite: true }, to)); } });
      };

      /* ---- Header: slide down; hide on scroll down, return on up ---- */
      var top = $('.top');
      if (top) {
        gsap.fromTo(top, { yPercent: -100, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: .5, ease: 'power3.out', delay: .05 });
        var shown = true;
        ScrollTrigger.create({ start: 160, end: 'max',
          onUpdate: function (s) { var want = s.direction < 0; if (want !== shown) { shown = want; gsap.to(top, { yPercent: want ? 0 : -105, duration: .45, ease: 'power3.out', overwrite: 'auto' }); } },
          onLeaveBack: function () { shown = true; gsap.to(top, { yPercent: 0, duration: .3, overwrite: 'auto' }); } });
      }

      /* ---- Hero copy: H1 visible at paint, settles + gets ruled; lede settles; pill/proof fade up ---- */
      var h1 = $('.hero h1');
      if (h1) {
        gsap.from($$('span', h1).filter(function (s) { return s.parentNode === h1; }), { y: 12, duration: .7, ease: 'expo.out', stagger: .08 });
        setTimeout(function () { h1.classList.add('ruled'); }, 250);
      }
      gsap.from('.hero .lede', { y: 20, duration: .8, ease: 'expo.out', delay: .1 });
      gsap.fromTo(['.hero .pill', '.hero .proof'], { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: .8, ease: 'power3.out', stagger: .1, delay: .2 });

      /* ---- SIGNATURE: "The Inspection" ---- */
      var intro = gsap.timeline({ defaults: { ease: 'power2.inOut' }, paused: true });
      if (car) {
        // group each wheel (tire + spokes + caliper) so it can spin while drawing
        var wheels = [];
        $$(':scope > .tire', car).forEach(function (t) {
          var g = mk('g', { 'class': 'wheel' }); car.insertBefore(g, t);
          var n = t; while (n && !(n !== t && n.classList && (n.classList.contains('tire') || n.classList.contains('spark')))) { var nx = n.nextElementSibling; g.appendChild(n); n = nx; }
          wheels.push({ g: g, cx: +t.getAttribute('cx'), cy: +t.getAttribute('cy') });
        });
        var body = prep($$(':scope > .body', car));
        var trim = prep($$(':scope > .t, :scope > .d', car));
        var glass = $$(':scope > .gl', car), shadow = $(':scope > .shadow', car), sparks = $$(':scope > .spark', car);
        gsap.set(glass, { autoAlpha: 0 });
        if (shadow) gsap.set(shadow, { scaleX: 0, transformOrigin: '50% 50%' });
        gsap.set(sparks, { scale: 0, transformOrigin: '50% 50%' });

        intro.to(body, { strokeDashoffset: 0, duration: .75 }, 0)
          .to(shadow, { scaleX: 1, duration: .8, ease: 'power3.out' }, .1)
          .to(glass, { autoAlpha: 1, duration: .45, stagger: .1 }, .4)
          .to(trim, { strokeDashoffset: 0, duration: .5, stagger: .025 }, .45);
        wheels.forEach(function (w, i) {
          var strokes = prep($$('.tire, .t, .d', w.g)), cal = $$('.cal', w.g);
          gsap.set(cal, { scale: 0, transformOrigin: '50% 50%' });
          intro.fromTo(w.g, { rotation: -160, svgOrigin: w.cx + ' ' + w.cy }, { rotation: 0, svgOrigin: w.cx + ' ' + w.cy, duration: .75, ease: 'power3.out' }, .95 + i * .1)
            .to(strokes, { strokeDashoffset: 0, duration: .45, stagger: .012 }, .95 + i * .1)
            .to(cal, { scale: 1, duration: .3, ease: 'back.out(3)' }, 1.4 + i * .1);
        });
        intro.to(sparks, { scale: 1, duration: .35, ease: 'back.out(3)', stagger: .1 }, 1.55)
          .add(function () { sparks.forEach(function (s, i) { gsap.to(s, { scale: .6, opacity: .55, duration: 1.3, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: i * .5 }); }); });

        // leader lines extend from their dots, labels pop in one by one with an orange tick
        prep(leads); prep(ticks);
        gsap.set(dots, { scale: 0, transformOrigin: '50% 50%' });
        gsap.set(labels, { autoAlpha: 0, scale: .7, y: 8 });
        labels.forEach(function (l, i) {
          var at = 1.85 + i * .16;
          intro.to(dots[i] || {}, { scale: 1, duration: .3, ease: 'back.out(3)' }, at)
            .to(leads[i] || {}, { strokeDashoffset: 0, duration: .35, ease: 'power2.out' }, at + .05)
            .to(l, { autoAlpha: 1, scale: 1, y: 0, duration: .5, ease: 'back.out(2.2)' }, at + .25)
            .to(ticks[i] || {}, { strokeDashoffset: 0, duration: .3, ease: 'power2.out' }, at + .45);
        });
        // shine sweep, once, across the body clip
        if (sweep) intro.fromTo(sweep, { attr: { x: -300 }, opacity: 1 }, { attr: { x: 900 }, duration: .9, ease: 'power2.inOut' }, 2.6).set(sweep, { opacity: 0 });
        if (!isDesk) intro.timeScale(1.5);   // 1.8 s draw becomes 1.2 s on phones
      }
      release();
      intro.play();

      // scroll scrub (after the intro): shine re-runs, labels pop out in reverse, car slides 6% left
      var scrubHero = function () {
        if (!sheet) return;
        var tl = gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: .6 } });
        if (sweep) tl.fromTo(sweep, { attr: { x: -300 }, opacity: 1 }, { attr: { x: 900 }, opacity: 1, ease: 'none', duration: 1, immediateRender: false }, 0);
        tl.fromTo(labels.slice().reverse(), { autoAlpha: 1, scale: 1 }, { autoAlpha: 0, scale: .8, duration: isDesk ? .25 : .15, stagger: isDesk ? .08 : .04, ease: 'power2.in', immediateRender: false }, isDesk ? .1 : 0) // mobile: gone before they reach the header zone (no ghost row)
          .fromTo(sheet, { xPercent: 0 }, { xPercent: -6, ease: 'none', duration: 1, immediateRender: false }, 0);
      };
      intro.eventCallback('onComplete', scrubHero);
      if (!car) scrubHero();

      // hero copy exit: H1 parallax up 10%, lede/pill/proof fade out by 60%
      if (h1) gsap.to(h1, { yPercent: -10, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.fromTo(['.hero .lede', '.hero .pill', '.hero .proof'], { autoAlpha: 1 }, { autoAlpha: 0, ease: 'none', immediateRender: false,
        scrollTrigger: { trigger: '.hero', start: isDesk ? '10% top' : '35% top', end: '60% top', scrub: true } });

      /* ---- generic section heads / eyebrows / claims ---- */
      var special = '.svc li, .step, .quote';
      pop($$('.rv').filter(function (e) { return !e.matches(special); }), { autoAlpha: 0, y: 48 }, { duration: .9, ease: 'expo.out', stagger: .1 });

      /* ---- Services: rows pop (y 40, scale .97), numbers count up; rows dim as How nears ---- */
      if (rows.length) {
        gsap.set(rows, { autoAlpha: 0, y: 40, scale: .97 });
        ScrollTrigger.batch(rows, { start: 'top 90%', once: true, onEnter: function (b) {
          gsap.to(b, { autoAlpha: 1, y: 0, scale: 1, duration: .9, ease: 'power4.out', stagger: .08, overwrite: true });
          b.forEach(function (r, i) {
            var n = $('.n', r); if (!n) return; var end = parseInt(n.textContent, 10) || 1, o = { v: 0 };
            gsap.to(o, { v: end, duration: .5 + end * .06, delay: i * .08, ease: 'power1.out', onUpdate: function () { n.textContent = ('0' + Math.max(1, Math.round(o.v))).slice(-2); } });
          });
        } });
        if ($('#how')) gsap.to($$('.svc li > *'), { opacity: .55, ease: 'none', stagger: .02,
          scrollTrigger: { trigger: '#how', start: 'top 95%', end: 'top 40%', scrub: true } });
      }

      /* ---- How: steps pop, rings draw, example card ticks + time types; interior drawing ---- */
      var steps = $$('.step');
      prep(rings);
      gsap.set(steps, { autoAlpha: 0, y: 60, scale: .96 });
      ScrollTrigger.batch(steps, { start: 'top 88%', once: true, onEnter: function (b) {
        gsap.to(b, { autoAlpha: 1, y: 0, scale: 1, duration: .9, ease: 'power4.out', stagger: .12, overwrite: true });
        b.forEach(function (s, i) { var r = $('.ring path', s); if (r) gsap.to(r, { strokeDashoffset: 0, duration: .8, delay: .35 + i * .12, ease: 'power2.inOut' }); });
      } });
      var phone = $('.phone');
      if (phone) {
        var done = $$('.g', phone), time = $('.r', phone), full = time ? time.textContent : '';
        gsap.set(done, { autoAlpha: 0, scale: 1.6, transformOrigin: '100% 50%' });
        if (time) time.textContent = ' ';
        var ph = gsap.timeline({ paused: true });
        ph.to(done, { autoAlpha: 1, scale: 1, duration: .4, ease: 'back.out(3)', stagger: .45 }, .3);
        if (time) { var o2 = { i: 0 }; ph.to(o2, { i: full.length, duration: full.length * .07, ease: 'none', onUpdate: function () { time.textContent = full.slice(0, Math.round(o2.i)) || ' '; } }, '+=.25'); }
        ScrollTrigger.create({ trigger: phone, start: 'top 82%', once: true, onEnter: function () { ph.play(); } });
      }
      // second line drawing (interior cabin): draws on scroll (scrub), then leaders + labels; pinned 40vh on desktop
      var cab = $('#cabinArt') || $$('#how svg').filter(function (x) { return !x.closest('.k, .phone') && x.querySelectorAll('path, ellipse, rect').length > 3; })[0];
      if (cab) {
        var fig = cab.closest('figure') || cab;
        var cg = $(':scope > g', cab) || cab;
        var cStroke = prep($$('path, line, polyline, circle, ellipse, rect', cg).filter(function (p) { return !p.matches('.spark, .shadow, .cal'); }));
        var cFill = $$('.gl, .cal, .spark, .shadow', cg);
        var cLeads = prep($$(':scope > .ld', cab)), cDots = $$(':scope > .dot', cab), cLbls = $$('.clbl', fig);
        var cTicks = prep(cLbls.map(tickFor).filter(Boolean));
        gsap.set(cFill, { autoAlpha: 0 });
        gsap.set(cDots, { scale: 0, transformOrigin: '50% 50%' });
        gsap.set(cLbls, { autoAlpha: 0, scale: .7, y: 8 });
        var ct = gsap.timeline({ scrollTrigger: { trigger: fig, start: 'top 85%', end: isDesk ? 'center 50%' : 'bottom 55%', scrub: .6 } });
        // filled shapes (.body/.tire) start with no fill; each fill fades in only once its own stroke has finished
        var cBody = cStroke.filter(function (p) { return p.matches('.body, .tire'); });
        gsap.set(cBody, { fillOpacity: 0 });
        ct.to(cStroke, { strokeDashoffset: 0, duration: .5, stagger: .04, ease: 'none' }, 0);
        cBody.forEach(function (p) { ct.to(p, { fillOpacity: 1, duration: .2, ease: 'none' }, cStroke.indexOf(p) * .04 + .5); });
        ct.to(cFill, { autoAlpha: 1, duration: .3, stagger: .03 }, cStroke.length * .04 + .2);
        cLbls.forEach(function (l, i) {
          ct.to(cDots[i] || {}, { scale: 1, duration: .15, ease: 'back.out(3)' }, '-=.05')
            .to(cLeads[i] || {}, { strokeDashoffset: 0, duration: .2 })
            .to(l, { autoAlpha: 1, scale: 1, y: 0, duration: .25, ease: 'back.out(2.2)' })
            .to(cTicks[i] || {}, { strokeDashoffset: 0, duration: .15 });
        });
        // no pin: on desktop the drawing now sits beside the step list (critic r1 fix 2)
      }

      /* ---- Booking: work order slides up 80 px, ruled lines draw across ---- */
      if (bk) {
        var card = $('.bk-card', bk) || $('[class*="order"], form', bk);
        if (card && !card.matches('.rv')) pop([card], { autoAlpha: 0, y: 80 }, { duration: .8, ease: 'expo.out' }, 'top 85%');
        var rules = $$('hr, .rule, .ruled, .wo-perf', bk).filter(function (r) { return r.offsetParent !== null; }).slice(0, 30);
        if (rules.length) {
          gsap.set(rules, { scaleX: 0, transformOrigin: '0 50%' });
          ScrollTrigger.create({ trigger: card || bk, start: 'top 80%', once: true, onEnter: function () { gsap.to(rules, { scaleX: 1, duration: .7, ease: 'power3.out', stagger: .05 }); } });
        }
      }

      /* ---- Proof: review slots fan in ±2°, photo clips in, pop out on leave ---- */
      var quotes = $$('.quote');
      quotes.forEach(function (q, i) { gsap.set(q, { autoAlpha: 0, y: 50, rotate: i % 2 ? 2 : -2 }); });
      ScrollTrigger.batch(quotes, { start: 'top 88%', once: true, onEnter: function (b) {
        gsap.to(b, { autoAlpha: 1, y: 0, rotate: 0, duration: .9, ease: 'power4.out', stagger: .12, overwrite: true });
      } });
      quotes.forEach(function (q) {
        ScrollTrigger.create({ trigger: q, start: 'top 88%', end: 'bottom 12%',
          onLeave: function () { gsap.to(q, { scale: .95, opacity: .5, duration: .5 }); },
          onEnterBack: function () { gsap.to(q, { scale: 1, opacity: 1, duration: .5 }); } });
      });
      $$('#services img, #proof img').forEach(function (im) {
        gsap.fromTo(im, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: im, start: 'top 85%', once: true } });
      });

      /* ---- Visit: roads draw, pin drops, hours tick in ---- */
      var map = $('.map svg');
      if (map) {
        var roads = prep($$('.rd, .rd2, .lot', map)), soft = $$('.cl, .ld, text', map), pin = $('.pin', map);
        gsap.set(soft, { autoAlpha: 0 });
        if (pin) gsap.set(pin, { autoAlpha: 0, y: -60 });
        var mt = gsap.timeline({ paused: true });
        mt.to(roads, { strokeDashoffset: 0, duration: 1, stagger: .1, ease: 'power2.inOut' })
          .to(soft, { autoAlpha: 1, duration: .5, stagger: .04 }, .6);
        if (pin) mt.to(pin, { autoAlpha: 1, y: 0, duration: .6, ease: 'back.out(3)' }, .9);
        ScrollTrigger.create({ trigger: map, start: 'top 85%', once: true, onEnter: function () { mt.play(); } });
      }
      pop('.hours li', { autoAlpha: 0, x: -16 }, { duration: .5, ease: 'power3.out', stagger: .05 }, 'top 95%');

      /* ---- Final: H2 word rise, pill pops ---- */
      var fh = $('.final h2');
      if (fh) {
        var sp = window.SplitText ? SplitText.create(fh, { type: 'words', wordsClass: 'sp-w' }) : null;
        var ft = gsap.timeline({ paused: true });
        ft.from(sp ? sp.words : fh, { yPercent: 70, autoAlpha: 0, rotate: 3, duration: .9, ease: 'expo.out', stagger: .07 });
        var fp = $('.final .pill');
        if (fp) { gsap.set(fp, { autoAlpha: 0, scale: .85 }); ft.to(fp, { autoAlpha: 1, scale: 1, duration: .6, ease: 'back.out(2.2)' }, .45); }
        ScrollTrigger.create({ trigger: '.final', start: 'top 75%', once: true, onEnter: function () { ft.play(); } });
        pop('.final .side > p, .final .what', { autoAlpha: 0, y: 30 }, { duration: .8, ease: 'power3.out', stagger: .1 }, 'top 92%');
      }

      return function () {
        if (lenis) { gsap.ticker.remove(raf); lenis.destroy(); }
      };
    });

    // refresh once fonts settle (layout can shift with the display face)
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
  } catch (err) {
    release();
    if (window.console) console.warn('motion fallback:', err);
  }
})();
