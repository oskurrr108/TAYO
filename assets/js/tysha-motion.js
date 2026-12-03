/**
 * TAYO Finance Brokers — TYSHA Smooth Motion & Architectural UI Engine
 * Implements: preloader curtain, silky wheel lerp scrolling, viewport 3D section tilt,
 * hairline axis masking, blur-rise/scramble/count reveals, pinned pill statement,
 * panorama wipe, parallax cards, marquee scrub, 5-stage loan journey switcher,
 * Web Audio harmonic toggle, magnetic cursor, floating frosted bar, and menu drawer.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isFinePointer = window.matchMedia('(pointer: fine)').matches;
  var isDesktop = window.matchMedia('(min-width: 761px)').matches;

  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var easeCos = function (x) { return (1 - Math.cos(Math.PI * clamp(x, 0, 1))) / 2; };

  /* ---- 1. Preloader Curtain (#pre) ---- */
  function initPreloader() {
    var pre = document.getElementById('pre');
    if (!pre) return;

    var skipNow = prefersReduced || window.location.search.indexOf('no-pre') !== -1;
    try {
      if (sessionStorage.getItem('tayo-pre-seen')) skipNow = true;
    } catch (_) {}

    if (skipNow) {
      pre.classList.add('is-done');
      pre.setAttribute('aria-hidden', 'true');
      return;
    }

    var pctEl = pre.querySelector('[data-pre-pct]');
    var started = performance.now();
    var dismissed = false;

    function finish() {
      if (dismissed) return;
      dismissed = true;
      try { sessionStorage.setItem('tayo-pre-seen', '1'); } catch (_) {}
      pre.classList.add('is-opening');
      setTimeout(function () {
        pre.classList.add('is-done');
        pre.setAttribute('aria-hidden', 'true');
      }, 950);
    }

    function tick(now) {
      if (dismissed) return;
      var p = clamp((now - started) / 900, 0, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      if (pctEl) pctEl.textContent = String(Math.round(eased * 100)).padStart(3, '0');
      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        setTimeout(finish, 180);
      }
    }

    requestAnimationFrame(tick);
    ['click', 'wheel', 'keydown', 'touchstart'].forEach(function (ev) {
      pre.addEventListener(ev, finish, { once: true, passive: true });
    });
  }

  /* ---- 2. Silky Smooth Wheel Scrolling (Desktop) ---- */
  var scrollTarget = window.scrollY || 0;
  var scrollCurrent = scrollTarget;
  var wheelRaf = 0;

  function initSmoothWheel() {
    if (prefersReduced || !isFinePointer || !isDesktop) return;

    window.addEventListener('wheel', function (e) {
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      var t = e.target;
      if (t && t.closest('.t-menu, dialog, [data-wheel-native], table')) return;

      var menuEl = document.getElementById('t-menu');
      if (menuEl && !menuEl.hidden) return;

      var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (!wheelRaf) scrollCurrent = window.scrollY;
      scrollTarget = clamp(scrollCurrent + e.deltaY * 1.05, 0, maxScroll);
      if (e.cancelable) e.preventDefault();

      if (!wheelRaf) {
        wheelRaf = requestAnimationFrame(stepWheel);
      }
    }, { passive: false });

    function stepWheel() {
      scrollCurrent += (scrollTarget - scrollCurrent) * 0.12;
      window.scrollTo(0, scrollCurrent);
      if (Math.abs(scrollTarget - scrollCurrent) > 0.6) {
        wheelRaf = requestAnimationFrame(stepWheel);
      } else {
        window.scrollTo(0, scrollTarget);
        scrollCurrent = scrollTarget;
        wheelRaf = 0;
      }
    }
  }

  function smoothScrollTo(target) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    var top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 64);
    if (prefersReduced) {
      window.scrollTo(0, top);
      return;
    }
    scrollTarget = top;
    scrollCurrent = window.scrollY;
    window.scrollTo({ top: top, behavior: 'smooth' });
  }

  /* ---- 3. Fullscreen Menu Drawer (.t-menu) ---- */
  function initMenuDrawer() {
    var menu = document.getElementById('t-menu');
    if (!menu) return;
    var openers = Array.prototype.slice.call(document.querySelectorAll('[aria-controls="t-menu"]'));
    var closers = Array.prototype.slice.call(menu.querySelectorAll('[data-close], nav a'));
    var lastTrigger = null;

    function openMenu(btn) {
      lastTrigger = btn || openers[0];
      menu.hidden = false;
      requestAnimationFrame(function () { menu.classList.add('on'); });
      openers.forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
      var firstLink = menu.querySelector('a, button');
      if (firstLink) setTimeout(function () { firstLink.focus(); }, 60);
    }

    function closeMenu() {
      menu.classList.remove('on');
      openers.forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
      setTimeout(function () { menu.hidden = true; }, 320);
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    }

    openers.forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (menu.hidden) openMenu(btn);
        else closeMenu();
      });
    });

    closers.forEach(function (el) {
      el.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) closeMenu();
    });
  }

  /* ---- 4. Ambient Acoustic Sound Synthesizer (Pure Web Audio API) ---- */
  function initAudioToggle() {
    var btns = Array.prototype.slice.call(document.querySelectorAll('.t-sound, .t-bar-sound'));
    if (!btns.length) return;
    var ctx = null;
    var masterGain = null;
    var isOn = false;

    function syncBtns() {
      btns.forEach(function (b) {
        b.setAttribute('aria-pressed', isOn ? 'true' : 'false');
        var span = b.querySelector('.t-sound-s');
        if (span) span.textContent = isOn ? 'on' : 'off';
      });
    }

    function toggleAudio() {
      if (!ctx) {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = 0;

        var filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;

        [130.81, 196.0, 261.63].forEach(function (freq, idx) {
          var osc = ctx.createOscillator();
          var g = ctx.createGain();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.value = freq;
          g.gain.value = idx === 0 ? 0.045 : 0.018;
          osc.connect(g);
          g.connect(filter);
          osc.start();
        });

        filter.connect(masterGain);
        masterGain.connect(ctx.destination);
      }

      isOn = !isOn;
      if (ctx.state === 'suspended') ctx.resume();
      var now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(isOn ? 0.7 : 0, now, 0.25);
      syncBtns();
    }

    btns.forEach(function (b) {
      b.addEventListener('click', toggleAudio);
    });
    syncBtns();
  }

  /* ---- 5. Architectural Hairline Axis Gap Measurement ---- */
  function measureAxis() {
    var sections = Array.prototype.slice.call(document.querySelectorAll('section, footer.site-foot'));
    sections.forEach(function (sec) {
      var axis = sec.querySelector('[data-axis]');
      if (!axis) return;
      var secRect = sec.getBoundingClientRect();
      var axisX = axis.getBoundingClientRect().left;
      if (!secRect.height || !axisX) return;

      var blocks = Array.prototype.slice.call(sec.querySelectorAll('h1, h2, h3, blockquote, .calc, .ms, .pano-fig, .arch-card, .foot-wm, .hero-wm'));
      var gaps = [];
      blocks.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        if (axisX >= r.left - 12 && axisX <= r.right + 12) {
          gaps.push([
            Math.max(0, Math.round(r.top - secRect.top - 10)),
            Math.min(Math.round(secRect.height), Math.round(r.bottom - secRect.top + 10))
          ]);
        }
      });

      if (!gaps.length) {
        axis.style.maskImage = '';
        axis.style.webkitMaskImage = '';
        return;
      }

      gaps.sort(function (a, b) { return a[0] - b[0]; });
      var merged = [];
      gaps.forEach(function (g) {
        if (!merged.length || g[0] > merged[merged.length - 1][1]) merged.push(g);
        else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], g[1]);
      });

      var stops = ['rgb(0,0,0) 0px'];
      merged.forEach(function (g) {
        stops.push('rgb(0,0,0) ' + g[0] + 'px', 'transparent ' + g[0] + 'px', 'transparent ' + g[1] + 'px', 'rgb(0,0,0) ' + g[1] + 'px');
      });
      var grad = 'linear-gradient(' + stops.join(', ') + ')';
      axis.style.maskImage = grad;
      axis.style.webkitMaskImage = grad;
    });
  }

  /* ---- 6. Reveals (.rv, .rv-img, .rv-scr, [data-count]) ---- */
  function scrambleReveal(el) {
    var orig = el.textContent;
    if (!orig || el.dataset.scrambled) return;
    el.dataset.scrambled = '1';
    if (prefersReduced) return;

    var glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/·';
    var start = performance.now();
    var dur = 520;
    function step(now) {
      var p = clamp((now - start) / dur, 0, 1);
      var revealCount = Math.floor(p * orig.length);
      var out = '';
      for (var i = 0; i < orig.length; i++) {
        var ch = orig[i];
        if (ch === ' ' || i < revealCount) out += ch;
        else out += glyphs[Math.floor(Math.random() * glyphs.length)];
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = orig;
    }
    requestAnimationFrame(step);
  }

  function animateCounter(el) {
    if (el.dataset.counted) return;
    el.dataset.counted = '1';
    var raw = el.getAttribute('data-count');
    if (raw === null) return;
    var prefix = el.getAttribute('data-prefix') || '';
    var suffix = el.getAttribute('data-suffix') || '';
    var target = parseFloat(raw);
    var fromVal = parseFloat(el.getAttribute('data-from') || '0');
    var decimals = (raw.indexOf('.') !== -1) ? 1 : 0;

    if (prefersReduced || !isFinite(target)) {
      el.textContent = prefix + raw + suffix;
      return;
    }

    var start = performance.now();
    var dur = 980;
    function tick(now) {
      var p = clamp((now - start) / dur, 0, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var cur = lerp(fromVal, target, eased);
      var formatted = decimals ? cur.toFixed(decimals) : Math.round(cur).toLocaleString('en-AU');
      el.textContent = prefix + formatted + suffix;
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = prefix + (decimals ? target.toFixed(decimals) : target.toLocaleString('en-AU')) + suffix;
    }
    requestAnimationFrame(tick);
  }

  function initObservers() {
    var rvEls = Array.prototype.slice.call(document.querySelectorAll('.rv, .rv-img, .rv-scr, [data-count]'));
    if (!rvEls.length) return;

    if (prefersReduced || !('IntersectionObserver' in window)) {
      rvEls.forEach(function (el) {
        el.classList.add('in');
        if (el.hasAttribute('data-count')) animateCounter(el);
      });
      return;
    }

    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        el.classList.add('in');
        if (el.classList.contains('rv-scr')) scrambleReveal(el);
        if (el.hasAttribute('data-count')) animateCounter(el);
        obs.unobserve(el);
      });
    }, { threshold: 0.01, rootMargin: '0px 0px -20px 0px' });

    rvEls.forEach(function (el) { obs.observe(el); });
  }

  /* ---- 7. Scroll Choreography (Pinned Manifesto, Pano, Tilt, Marquee, Chrome Bar, Side Badge) ---- */
  function initScrollChoreography() {
    var tBar = document.querySelector('.t-bar');
    var tBarDb = document.querySelector('.t-bar-db');
    var dbBadge = document.querySelector('[data-db-badge]');
    var hero = document.querySelector('[data-hero]');
    var stPin = document.querySelector('[data-pin="320"]');
    var stLayer = stPin ? stPin.querySelector('[data-st-layer]') : null;
    var panoFigs = Array.prototype.slice.call(document.querySelectorAll('[data-pano]'));
    var floatCards = Array.prototype.slice.call(document.querySelectorAll('[data-float]'));
    var marquee = document.querySelector('[data-marquee]');
    var tiltSections = (!prefersReduced && isDesktop && isFinePointer)
      ? Array.prototype.slice.call(document.querySelectorAll('main > section:not([data-pin]):not([data-hero])'))
      : [];
    var indexedSections = Array.prototype.slice.call(document.querySelectorAll('main > section[data-sec-tag]'));

    var scheduled = false;

    function updateFrame() {
      scheduled = false;
      var sy = window.scrollY || 0;
      var vh = window.innerHeight || 900;

      /* Floating Top Frosted Bar & Side Telemetry Pill */
      if (tBar) {
        var threshold = hero ? Math.max(240, hero.offsetHeight * 0.55) : 140;
        var barOn = sy > threshold;
        tBar.classList.toggle('on', barOn);
        if (dbBadge) dbBadge.classList.toggle('on', barOn);
      }

      /* Active Section Telemetry Update */
      if (indexedSections.length && (tBarDb || dbBadge)) {
        var activeTag = indexedSections[0].getAttribute('data-sec-tag');
        indexedSections.forEach(function (s) {
          var r = s.getBoundingClientRect();
          if (r.top <= vh * 0.45) activeTag = s.getAttribute('data-sec-tag');
        });
        if (tBarDb && activeTag) tBarDb.textContent = activeTag;
        if (dbBadge && activeTag) dbBadge.textContent = activeTag;
      }

      /* 02 Pinned Statement Layer Reveal */
      if (stPin && stLayer && isDesktop && !prefersReduced) {
        var sr = stPin.getBoundingClientRect();
        var total = Math.max(1, sr.height - vh);
        var prog = clamp(-sr.top / total, 0, 1);
        var wipe = clamp((prog - 0.16) / 0.55, 0, 1);
        var insetTop = Math.round((1 - easeCos(wipe)) * 100);
        stLayer.style.clipPath = 'inset(' + insetTop + '% 0 0 0)';
        stLayer.style.pointerEvents = wipe > 0.72 ? 'auto' : 'none';
      }

      /* Panorama Wipe Reveal */
      if (!prefersReduced) {
        panoFigs.forEach(function (fig) {
          var pr = fig.getBoundingClientRect();
          var p = clamp((vh - pr.top) / (vh * 0.75), 0, 1);
          var side = (1 - easeCos(p)) * 18;
          fig.style.clipPath = 'inset(0 ' + side.toFixed(2) + '%)';
          var img = fig.querySelector('img');
          if (img) img.style.transform = 'scale(' + (1.16 - 0.16 * easeCos(p)).toFixed(4) + ')';
        });

        /* Parallax Floating Cards */
        if (isDesktop) {
          floatCards.forEach(function (card) {
            var amount = parseFloat(card.getAttribute('data-float')) || 40;
            var r = card.getBoundingClientRect();
            var centerNorm = clamp((r.top + r.height * 0.5 - vh * 0.5) / vh, -1, 1);
            card.style.transform = 'translate3d(0,' + (centerNorm * amount * 0.25).toFixed(1) + 'px,0)';
          });
        }

        /* Marquee Horizontal Scrub */
        if (marquee) {
          var mr = marquee.getBoundingClientRect();
          var shift = -(sy * 0.18 + mr.top * 0.08) % 600;
          marquee.style.transform = 'translate3d(' + shift.toFixed(1) + 'px,0,0)';
        }

        /* Viewport 3D Section Perspective Tilt (TYSHA signature) */
        tiltSections.forEach(function (sec) {
          var r = sec.getBoundingClientRect();
          if (r.bottom < 0 || r.top > vh) {
            if (sec.style.transform) sec.style.transform = '';
            return;
          }
          var enter = r.top > 0 ? easeCos(r.top / vh) : 0;
          var exit = r.bottom < vh ? easeCos(1 - r.bottom / vh) : 0;
          var mag = Math.max(enter, exit);
          if (mag < 0.015) {
            if (sec.style.transform) sec.style.transform = '';
            return;
          }
          var deg = (enter >= exit ? -1 : 1) * 1.9 * mag;
          var sc = 1 - 0.01 * mag;
          sec.style.transformOrigin = enter >= exit ? '50% 0' : '50% 100%';
          sec.style.transform = 'perspective(1800px) rotateX(' + deg.toFixed(3) + 'deg) scale(' + sc.toFixed(4) + ')';
        });
      }
    }

    function requestUpdate() {
      if (!scheduled) {
        scheduled = true;
        requestAnimationFrame(updateFrame);
      }
    }

    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    updateFrame();
  }

  /* ---- 8. 5-Stage Loan & Villa Journey Switcher ([data-pin="400"]) ---- */
  function initDayJourney() {
    var pin = document.querySelector('[data-pin="400"]');
    if (!pin) return;

    var STAGES = [
      {
        code: '01 · FIRST HOME',
        val: '$6,000',
        sub: 'LMI comparison saving · 10% deposit',
        caption: 'Compare LMI pricing across 30+ lenders so a lower-deposit purchase keeps more cash in your pocket.',
        villaWaypoint: 0,
        villaMood: 'dusk'
      },
      {
        code: '02 · BORROWING POWER',
        val: '$940M+',
        sub: 'Settled volume across 3,000+ files',
        caption: 'Every lender assesses income, overtime, and ABNs differently. Matching policy boosts capacity cleanly.',
        villaWaypoint: 1,
        villaMood: 'dusk'
      },
      {
        code: '03 · OFFSET & EXTRA',
        val: '$112K',
        sub: 'Indicative interest saved over 30 years',
        caption: 'Putting surplus cash in a 100% offset account shaves years off the mortgage without locking funds.',
        villaWaypoint: 2,
        villaMood: 'dusk'
      },
      {
        code: '04 · REFINANCE AUDIT',
        val: '5 MO',
        sub: 'Typical break-even keeping remaining term',
        caption: 'Never get fooled by a 30-year term reset. Compare true lifetime interest net of exit and switching fees.',
        villaWaypoint: 3,
        villaMood: 'blue'
      },
      {
        code: '05 · PORTFOLIO SCALE',
        val: '5.0★',
        sub: 'From 150 public Google reviews',
        caption: 'Uncrossed investment structures designed to protect borrowing capacity before your next acquisition.',
        villaWaypoint: 4,
        villaMood: 'day'
      }
    ];

    var btns = Array.prototype.slice.call(pin.querySelectorAll('[data-day-btn]'));
    var valEl = document.getElementById('day-db');
    var codeEl = document.getElementById('day-time');
    var captionEl = document.getElementById('day-caption');
    var barEl = pin.querySelector('[data-day-bar]');
    var svgs = Array.prototype.slice.call(pin.querySelectorAll('[data-day-layer]'));
    var current = 0;

    function setStage(idx, syncVilla) {
      current = clamp(idx, 0, STAGES.length - 1);
      var st = STAGES[current];
      btns.forEach(function (b, i) {
        b.setAttribute('aria-pressed', i === current ? 'true' : 'false');
      });
      if (valEl) valEl.textContent = st.val;
      if (codeEl) codeEl.textContent = st.code;
      if (captionEl) captionEl.textContent = st.caption;
      if (barEl) barEl.style.transform = 'scaleX(' + ((current + 1) / STAGES.length) + ')';
      svgs.forEach(function (s, i) {
        s.style.opacity = i === current ? '0.62' : '0';
        s.style.transform = i === current ? 'scale(1)' : 'scale(1.04)';
      });

      if (syncVilla && window.TAYO_VILLA) {
        window.TAYO_VILLA.setWaypoint(st.villaWaypoint);
        window.TAYO_VILLA.setMood(st.villaMood);
      }
    }

    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        setStage(Number(b.getAttribute('data-day-btn')), false);
      });
    });

    setStage(0, false);
  }

  /* ---- 9. Custom Magnetic Pill Cursor (.t-cursor) ---- */
  function initCursor() {
    if (prefersReduced || !isFinePointer || !isDesktop) return;
    var cursor = document.querySelector('.t-cursor');
    if (!cursor) return;
    var lab = cursor.querySelector('.tc-lab');
    var mx = -100, my = -100, cx = -100, cy = -100, shown = false;

    window.addEventListener('mousemove', function (e) {
      mx = e.clientX;
      my = e.clientY;
      if (!shown) {
        shown = true;
        cursor.classList.add('on');
      }
      var target = e.target && e.target.closest ? e.target.closest('[data-cursor]') : null;
      if (target) {
        cursor.classList.add('pill');
        if (lab) lab.textContent = target.getAttribute('data-cursor');
      } else {
        cursor.classList.remove('pill');
        if (lab) lab.textContent = '';
      }
    }, { passive: true });

    document.addEventListener('mouseleave', function () {
      shown = false;
      cursor.classList.remove('on');
    });

    window.addEventListener('scroll', function () {
      cursor.classList.remove('pill');
      if (lab) lab.textContent = '';
    }, { passive: true });

    function tick() {
      cx += (mx - cx) * 0.24;
      cy += (my - cy) * 0.24;
      cursor.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---- 10. Boot ---- */
  document.addEventListener('DOMContentLoaded', function () {
    initPreloader();
    initSmoothWheel();
    initMenuDrawer();
    initAudioToggle();
    initObservers();
    initScrollChoreography();
    initDayJourney();
    initCursor();

    setTimeout(measureAxis, 80);
    window.addEventListener('resize', measureAxis);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measureAxis);
    }
  });

  window.TAYO_MOTION = {
    scrollTo: smoothScrollTo,
    measureAxis: measureAxis
  };
})();
