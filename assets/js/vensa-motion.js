/**
 * TAYO Finance Brokers — Vensa One Smooth Motion, Drawer, Audio & Carousel Controller
 */
(function () {
  'use strict';

  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isFine = window.matchMedia('(pointer: fine)').matches;
  var isDesktop = window.matchMedia('(min-width: 761px)').matches;

  /* ---- 1. Smooth Wheel Scrolling (Desktop) ---- */
  function initSmoothScroll() {
    if (prefersReduced || !isFine || !isDesktop) return;
    var target = window.scrollY || 0;
    var cur = target;
    var raf = 0;

    window.addEventListener('wheel', function (e) {
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      var t = e.target;
      if (t && t.closest('.v-nav-drawer, select, table')) return;
      var drawer = document.getElementById('v-nav-drawer');
      if (drawer && !drawer.hidden) return;

      var maxS = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (!raf) cur = window.scrollY;
      target = Math.max(0, Math.min(maxS, cur + e.deltaY * 1.05));
      if (e.cancelable) e.preventDefault();
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: false });

    function step() {
      cur += (target - cur) * 0.12;
      window.scrollTo(0, cur);
      if (Math.abs(target - cur) > 0.6) raf = requestAnimationFrame(step);
      else { window.scrollTo(0, target); cur = target; raf = 0; }
    }
  }

  /* ---- 2. Scroll Progress Rail ---- */
  function initScrollRail() {
    var thumb = document.querySelector('[data-v-scroll-thumb]');
    if (!thumb) return;
    function upd() {
      var maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      var pct = Math.max(0, Math.min(1, window.scrollY / maxS));
      thumb.style.transform = 'translateY(' + (pct * 316).toFixed(1) + '%)';
    }
    window.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
    upd();
  }

  /* ---- 3. Fullscreen Black NAV Drawer ---- */
  function initNavDrawer() {
    var drawer = document.getElementById('v-nav-drawer');
    if (!drawer) return;
    var triggers = Array.prototype.slice.call(document.querySelectorAll('[data-nav-toggle]'));
    var closers = Array.prototype.slice.call(drawer.querySelectorAll('[data-nav-close], a'));
    var lastBtn = null;

    function openDrawer(btn) {
      lastBtn = btn || triggers[0];
      drawer.hidden = false;
      requestAnimationFrame(function () { drawer.classList.add('on'); });
      triggers.forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
      var firstLink = drawer.querySelector('a, button');
      if (firstLink) setTimeout(function () { firstLink.focus(); }, 60);
    }

    function closeDrawer() {
      drawer.classList.remove('on');
      triggers.forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
      setTimeout(function () { drawer.hidden = true; }, 320);
      if (lastBtn && typeof lastBtn.focus === 'function') lastBtn.focus();
    }

    triggers.forEach(function (b) {
      b.addEventListener('click', function () {
        if (drawer.hidden) openDrawer(b);
        else closeDrawer();
      });
    });
    closers.forEach(function (el) { el.addEventListener('click', closeDrawer); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !drawer.hidden) closeDrawer();
    });
  }

  /* ---- 4. Ambient Acoustic Equalizer Toggle (Local Web Audio) ---- */
  function initAudio() {
    var btns = Array.prototype.slice.call(document.querySelectorAll('.v-sound-btn'));
    if (!btns.length) return;
    var ctx = null, gain = null, on = false;

    function sync() {
      btns.forEach(function (b) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    }

    function toggle() {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        gain = ctx.createGain();
        gain.gain.value = 0;
        var flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = 320;
        [110.0, 164.81, 220.0].forEach(function (f, i) {
          var o = ctx.createOscillator();
          var g = ctx.createGain();
          o.type = i === 0 ? 'sine' : 'triangle';
          o.frequency.value = f;
          g.gain.value = i === 0 ? 0.045 : 0.016;
          o.connect(g); g.connect(flt); o.start();
        });
        flt.connect(gain);
        gain.connect(ctx.destination);
      }
      on = !on;
      if (ctx.state === 'suspended') ctx.resume();
      gain.gain.setTargetAtTime(on ? 0.72 : 0, ctx.currentTime, 0.25);
      sync();
    }

    btns.forEach(function (b) { b.addEventListener('click', toggle); });
    sync();
  }

  /* ---- 5. Vensa Ivory Carousel (01 / 08 <- ->) ---- */
  function initCarousel() {
    var wrap = document.querySelector('[data-v-carousel]');
    if (!wrap) return;
    var slides = Array.prototype.slice.call(wrap.querySelectorAll('[data-v-slide]'));
    var countEl = wrap.querySelector('[data-v-count]');
    var prevBtn = wrap.querySelector('[data-v-prev]');
    var nextBtn = wrap.querySelector('[data-v-next]');
    var hexImg = document.querySelector('[data-v-hex-img]');
    if (!slides.length) return;
    var cur = 0;

    function render() {
      slides.forEach(function (s, i) { s.classList.toggle('is-active', i === cur); });
      if (countEl) countEl.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
      var imgSrc = slides[cur].getAttribute('data-img');
      if (hexImg && imgSrc) hexImg.src = imgSrc;
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { cur = (cur - 1 + slides.length) % slides.length; render(); });
    if (nextBtn) nextBtn.addEventListener('click', function () { cur = (cur + 1) % slides.length; render(); });
    render();
  }

  /* ---- 6. Scroll Reveals (.v-rv) ---- */
  function initReveals() {
    var els = Array.prototype.slice.call(document.querySelectorAll('.v-rv'));
    if (!els.length) return;
    if (prefersReduced || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        obs.unobserve(e.target);
      });
    }, { threshold: 0.01, rootMargin: '0px 0px -15px 0px' });
    els.forEach(function (el) { obs.observe(el); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initSmoothScroll();
    initScrollRail();
    initNavDrawer();
    initAudio();
    initCarousel();
    initReveals();
  });
})();
