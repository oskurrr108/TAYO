/* FIND Real Estate Interactive Motion, Scroll Parallax, Dropdowns & Testimonials Engine */
(function () {
  "use strict";

  var SITE_ROOT = (function () {
    var el = document.currentScript;
    if (!el) {
      var scripts = document.getElementsByTagName("script");
      for (var i = scripts.length - 1; i >= 0; i--) {
        if (/\/assets\/js\//.test(scripts[i].src || "")) {
          el = scripts[i];
          break;
        }
      }
    }
    var match = el && el.src ? el.src.match(/^(.*\/)assets\/js\/[^\/?#]+/) : null;
    return match ? match[1] : "/";
  })();

  var header = document.querySelector("[data-fre-header]");
  var lastScrollY = window.scrollY || 0;

  /* 1. Sticky Header Scroll Behaviour (.is-fixed / .is-hidden) */
  function updateHeader() {
    if (!header) return;
    var y = window.scrollY || 0;
    if (y > 40) header.classList.add("is-fixed");
    else header.classList.remove("is-fixed");

    if (y > 420 && y > lastScrollY + 12 && !header.classList.contains("is-menu-open")) {
      header.classList.add("is-hidden");
    } else if (y < lastScrollY - 8 || y <= 140) {
      header.classList.remove("is-hidden");
    }
    lastScrollY = y;
  }

  /* 2. Hero 3D Cutout Logo Reveal, Intro Timeline & Scroll-Scrubbed Parallax Engine */
  var heroEl = document.querySelector("[data-fre-hero]") || document.querySelector(".fre-hero");
  var backEl = document.querySelector("[data-hero-back]");
  var houseEl = document.querySelector("[data-hero-house]");
  var houseCompEl = document.querySelector("[data-hero-house-comp]");
  var compositeEl = document.querySelector("[data-hero-composite]");
  var cloudL = document.querySelector("[data-hero-cloud-l]");
  var cloudR = document.querySelector("[data-hero-cloud-r]");
  var logoEl = document.querySelector("[data-hero-logo]");
  var smokeEl = document.querySelector("[data-hero-smoke]");
  var contentEl = document.querySelector("[data-hero-content]");
  var headlineEl = document.querySelector("[data-hero-headline]");
  var staggerEls = Array.prototype.slice.call(document.querySelectorAll("[data-hero-stagger]"));
  var outroBg = document.querySelector("[data-outro-parallax]");
  var arrowsTrack = document.querySelector(".fre-arrows-track");
  var arrowBlades = arrowsTrack ? Array.prototype.slice.call(arrowsTrack.querySelectorAll(".fre-arrow-blade:not(:first-child)")) : [];

  var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }
  function easeExpoOut(t) {
    return t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t, 0, 1));
  }
  function easePower4Out(t) {
    var u = 1 - clamp(t, 0, 1);
    return 1 - u * u * u * u;
  }

  // Prepare SVG stroke-draw lengths for .fre-hero-logo
  var logoPaths = [];
  if (logoEl) {
    Array.prototype.slice.call(logoEl.querySelectorAll("svg path")).forEach(function (p) {
      try {
        var len = p.getTotalLength();
        if (len > 0) {
          p.style.strokeDasharray = len.toFixed(2);
          p.style.strokeDashoffset = len.toFixed(2);
          logoPaths.push({ el: p, len: len });
        }
      } catch (_) {}
    });
  }

  // Prepare word-split reveal for hero H1 and initial intro states
  var wordInners = [];
  var cloudLImg = cloudL ? cloudL.querySelector("img") : null;
  var cloudRImg = cloudR ? cloudR.querySelector("img") : null;
  var houseImg = houseEl ? houseEl.querySelector("img") : null;
  var houseCompImg = houseCompEl ? houseCompEl.querySelector("img") : null;

  var introActive = false;
  var introStart = 0;

  if (heroEl && !reducedMotion) {
    heroEl.style.opacity = "0";
    heroEl.style.visibility = "hidden";
    if (backEl) backEl.style.transform = "scale(1.1)";
    if (cloudLImg) cloudLImg.style.transform = "translate3d(0,50%,0)";
    if (cloudRImg) cloudRImg.style.transform = "translate3d(0,100%,0)";
    if (houseImg) {
      houseImg.style.opacity = "0";
      houseImg.style.transform = "translate3d(0,10%,0)";
    }
    if (houseCompImg) {
      houseCompImg.style.opacity = "0";
      houseCompImg.style.transform = "translate3d(0,10%,0)";
    }
    if (headlineEl) {
      var rawHeadline = (headlineEl.textContent || "").trim();
      if (rawHeadline) {
        headlineEl.setAttribute("aria-label", rawHeadline);
        var words = rawHeadline.split(/\s+/);
        headlineEl.innerHTML = words.map(function (w) {
          return '<span class="fre-word-clip" aria-hidden="true"><span class="fre-word-inner">' +
            w.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") +
            "</span></span>";
        }).join(" ");
        wordInners = Array.prototype.slice.call(headlineEl.querySelectorAll(".fre-word-inner"));
        wordInners.forEach(function (w) {
          w.style.transform = "translate3d(0,115%,0)";
        });
      }
    }
    staggerEls.forEach(function (el) {
      el.style.opacity = "0";
      el.style.transform = "translate3d(0,70px,0)";
    });
  }

  function applyIntroAt(sec) {
    if (!heroEl) return;
    // Hero fade in (0 -> 0.6s)
    var heroAlpha = clamp(sec / 0.6, 0, 1);
    heroEl.style.opacity = heroAlpha.toFixed(4);
    heroEl.style.visibility = heroAlpha > 0.001 ? "visible" : "hidden";

    // Title word reveal (duration 2s, stagger 0.1s or 0.4/n)
    var wordStagger = wordInners.length > 5 ? 0.4 / wordInners.length : 0.1;
    wordInners.forEach(function (w, i) {
      var wt = clamp((sec - i * wordStagger) / 2.0, 0, 1);
      var wy = 115 * (1 - easePower4Out(wt));
      w.style.transform = wy > 0.02 ? "translate3d(0," + wy.toFixed(2) + "%,0)" : "translate3d(0,0,0)";
    });

    // Stagger eyebrow / lead / actions / rating (0.4s start, 0.1s stagger, T6)
    staggerEls.forEach(function (el, i) {
      var st = sec - (0.4 + i * 0.1);
      var op = clamp(st / 0.1, 0, 1);
      var yp = 70 * (1 - easeExpoOut(clamp(st / 2.0, 0, 1)));
      el.style.opacity = op.toFixed(4);
      el.style.transform = yp > 0.05 ? "translate3d(0," + yp.toFixed(2) + "px,0)" : "translate3d(0,0,0)";
    });

    // Sky scale (1.1 -> 1.0 over 5s expo.out)
    if (backEl) {
      var bs = 1.1 - 0.1 * easeExpoOut(clamp(sec / 5.0, 0, 1));
      backEl.style.transform = "scale(" + bs.toFixed(5) + ")";
    }

    // Left cloud rise (50% -> 0% over 3s expo.out)
    if (cloudLImg) {
      var cly = 50 * (1 - easeExpoOut(clamp(sec / 3.0, 0, 1)));
      cloudLImg.style.transform = "translate3d(0," + cly.toFixed(2) + "%,0)";
    }

    // Right cloud rise (100% -> 0% over 4s expo.out at 0.1s)
    if (cloudRImg) {
      var cry = 100 * (1 - easeExpoOut(clamp((sec - 0.1) / 4.0, 0, 1)));
      cloudRImg.style.transform = "translate3d(0," + cry.toFixed(2) + "%,0)";
    }

    // House images opacity (0.2s..0.8s) & rise (10% -> 0% over 3s expo.out at 0.2s)
    var hOp = clamp((sec - 0.2) / 0.6, 0, 1);
    var hY = 10 * (1 - easeExpoOut(clamp((sec - 0.2) / 3.0, 0, 1)));
    var hTf = "translate3d(0," + hY.toFixed(3) + "%,0)";
    if (houseImg) {
      houseImg.style.opacity = hOp.toFixed(4);
      houseImg.style.transform = hTf;
    }
    if (houseCompImg) {
      houseCompImg.style.opacity = hOp.toFixed(4);
      houseCompImg.style.transform = hTf;
    }

    if (sec >= 5.1) {
      introActive = false;
      wordInners.forEach(function (w) { w.style.willChange = "auto"; });
      staggerEls.forEach(function (el) { el.style.transform = ""; });
      if (backEl) backEl.style.transform = "scale(1)";
      if (cloudLImg) cloudLImg.style.transform = "translate3d(0,0,0)";
      if (cloudRImg) cloudRImg.style.transform = "translate3d(0,0,0)";
      if (houseImg) { houseImg.style.opacity = "1"; houseImg.style.transform = "translate3d(0,0,0)"; }
      if (houseCompImg) { houseCompImg.style.opacity = "1"; houseCompImg.style.transform = "translate3d(0,0,0)"; }
    }
  }

  var heroP = 0;
  var heroTarget = 0;
  var arrowsP = reducedMotion ? 1 : 0;
  var arrowsTarget = reducedMotion ? 1 : 0;
  var rafId = 0;
  var lastTick = 0;

  function applyHeroScroll(p) {
    if (!heroEl || reducedMotion) return;

    // Houses rise & zoom (-40%, scale 1 -> 1.3)
    var hy = (-40 * p).toFixed(3);
    var hsc = (1 + 0.3 * p).toFixed(5);
    var houseTf = "translate3d(0," + hy + "%,0) scale(" + hsc + ")";
    if (houseEl) houseEl.style.transform = houseTf;
    if (houseCompEl) houseCompEl.style.transform = houseTf;

    // Smoke rises from translateY(70%) -> translateY(0%)
    if (smokeEl) {
      var smy = (70 * (1 - p)).toFixed(3);
      smokeEl.style.transform = "translate3d(0," + smy + "%,0)";
    }

    // Clouds drift outward (-15% / +15%)
    if (cloudL) cloudL.style.transform = "translate3d(" + (-15 * p).toFixed(3) + "%,0,0)";
    if (cloudR) cloudR.style.transform = "translate3d(" + (15 * p).toFixed(3) + "%,0,0)";

    // Content recedes (y: 20%, scale: 0.9) and fades out cleanly by p = 0.2
    if (contentEl) {
      var cOp = clamp(1 - p / 0.2, 0, 1);
      contentEl.style.transform = "translate3d(0," + (20 * p).toFixed(3) + "%,0) scale(" + (1 - 0.1 * p).toFixed(5) + ")";
      contentEl.style.opacity = cOp.toFixed(4);
      contentEl.style.pointerEvents = cOp < 0.05 ? "none" : "";
    }

    // Logo outline draw (0.1 -> 0.4) & outline visibility (in at 0.1, fades 0.28 -> 0.48)
    if (logoEl) {
      var logoOp = p < 0.28
        ? clamp((p - 0.1) / 0.01, 0, 1)
        : 1 - clamp((p - 0.28) / 0.2, 0, 1);
      logoEl.style.opacity = logoOp.toFixed(4);
      var drawP = clamp((p - 0.1) / 0.3, 0, 1);
      for (var i = 0; i < logoPaths.length; i++) {
        var lp = logoPaths[i];
        lp.el.style.strokeDashoffset = (lp.len * (1 - drawP)).toFixed(2);
      }
    }

    // Masked composite reveal vs unmasked foreground house crossfade (0.3 -> 0.4)
    var compOp = clamp((p - 0.3) / 0.1, 0, 1);
    if (compositeEl) compositeEl.style.opacity = compOp.toFixed(4);
    if (houseEl) houseEl.style.opacity = (1 - compOp).toFixed(4);
  }

  function applyArrowsScroll(p) {
    if (!arrowBlades.length || reducedMotion) return;
    for (var i = 0; i < arrowBlades.length; i++) {
      var lp = clamp((p * 1.4 - i * 0.2) / 1.0, 0, 1);
      var ax = (-10 * (1 - lp)).toFixed(2);
      var asc = (0.8 + 0.2 * lp).toFixed(4);
      var aop = (0.1 + 0.9 * lp).toFixed(4);
      arrowBlades[i].style.transform = "translate3d(" + ax + "%,0,0) scale(" + asc + ")";
      arrowBlades[i].style.opacity = aop;
    }
  }

  function computeScrollTargets() {
    var vh = Math.max(window.innerHeight || 900, 400);

    if (heroEl) {
      var hRect = heroEl.getBoundingClientRect();
      var hLen = Math.max(heroEl.offsetHeight || vh * 4, 1);
      heroTarget = clamp(-hRect.top / hLen, 0, 1);
    }

    if (arrowsTrack && arrowBlades.length) {
      var aRect = arrowsTrack.getBoundingClientRect();
      var span = Math.max(vh * 0.5 + aRect.height * 0.5, 1);
      arrowsTarget = clamp((vh - aRect.top) / span, 0, 1);
    }

    if (outroBg) {
      var oRect = outroBg.getBoundingClientRect();
      var shift = (oRect.top / vh) * -28;
      outroBg.style.transform = "translate3d(0," + shift.toFixed(1) + "px,0) scale(1.06)";
    }
  }

  function tick(now) {
    var dt = lastTick ? Math.min(0.05, (now - lastTick) / 1000) : 0.016;
    lastTick = now;
    var needsMore = false;

    if (introActive) {
      var sec = (now - introStart) / 1000;
      applyIntroAt(sec);
      if (introActive) needsMore = true;
    }

    if (heroEl && !reducedMotion) {
      var hDiff = heroTarget - heroP;
      if (Math.abs(hDiff) > 0.00015) {
        heroP += hDiff * (1 - Math.exp(-dt / 0.045));
        needsMore = true;
      } else {
        heroP = heroTarget;
      }
      applyHeroScroll(heroP);
    }

    if (arrowBlades.length && !reducedMotion) {
      var aDiff = arrowsTarget - arrowsP;
      if (Math.abs(aDiff) > 0.0002) {
        arrowsP += aDiff * (1 - Math.exp(-dt / 0.35));
        needsMore = true;
      } else {
        arrowsP = arrowsTarget;
      }
      applyArrowsScroll(arrowsP);
    }

    if (needsMore) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = 0;
      lastTick = 0;
    }
  }

  function ensureRaf() {
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function onScrollOrResize() {
    updateHeader();
    computeScrollTargets();
    if (!reducedMotion) ensureRaf();
  }

  window.addEventListener("scroll", onScrollOrResize, { passive: true });
  window.addEventListener("resize", onScrollOrResize, { passive: true });

  updateHeader();
  computeScrollTargets();
  heroP = heroTarget;
  arrowsP = arrowsTarget;
  applyHeroScroll(heroP);
  applyArrowsScroll(arrowsP);

  if (heroEl && !reducedMotion) {
    setTimeout(function () {
      requestAnimationFrame(function (ts) {
        introActive = true;
        introStart = ts;
        ensureRaf();
      });
    }, 200);
  }

  /* 3. Frosted Line Wipe Reveals & Fade Elements */
  var reveals = document.querySelectorAll(".fre-reveal, .fre-fade");
  if ("IntersectionObserver" in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.01, rootMargin: "140px 0px 140px 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("in"); });
  }

  /* 4. Desktop Dropdown Menus & Mobile Hamburger Drawer */
  var triggers = Array.prototype.slice.call(document.querySelectorAll("[data-fre-dd-trigger]"));
  function closeAllDropdowns() {
    triggers.forEach(function (btn) {
      btn.setAttribute("aria-expanded", "false");
      var id = btn.getAttribute("aria-controls");
      var menu = id ? document.getElementById(id) : null;
      if (menu) menu.setAttribute("hidden", "");
    });
  }

  triggers.forEach(function (btn) {
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var wasOpen = btn.getAttribute("aria-expanded") === "true";
      closeAllDropdowns();
      if (!wasOpen) {
        btn.setAttribute("aria-expanded", "true");
        var id = btn.getAttribute("aria-controls");
        var menu = id ? document.getElementById(id) : null;
        if (menu) menu.removeAttribute("hidden");
      }
    });
  });

  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-fre-dd-wrap]")) closeAllDropdowns();
  });

  var burger = document.querySelector("[data-fre-burger]");
  var mobMenu = document.getElementById("freMobMenu");
  function setMobMenu(open) {
    if (!burger || !mobMenu) return;
    burger.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      mobMenu.removeAttribute("hidden");
      if (header) header.classList.add("is-menu-open");
      document.body.style.overflow = "hidden";
    } else {
      mobMenu.setAttribute("hidden", "");
      if (header) header.classList.remove("is-menu-open");
      document.body.style.overflow = "";
    }
  }
  if (burger) {
    burger.addEventListener("click", function () {
      var open = burger.getAttribute("aria-expanded") === "true";
      setMobMenu(!open);
    });
  }
  if (mobMenu) {
    mobMenu.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () { setMobMenu(false); });
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeAllDropdowns();
      setMobMenu(false);
    }
  });

  /* 5. Testimonials Numbered Circle Carousel */
  document.querySelectorAll("[data-fre-testimonials]").forEach(function (box) {
    var dots = Array.prototype.slice.call(box.querySelectorAll("[data-t-dot]"));
    var slides = Array.prototype.slice.call(box.querySelectorAll("[data-t-slide]"));
    if (!slides.length) return;
    var active = 0;

    function go(idx) {
      active = (idx + slides.length) % slides.length;
      slides.forEach(function (s, i) { s.classList.toggle("is-active", i === active); });
      dots.forEach(function (d, i) {
        d.classList.toggle("is-active", i === active);
        d.setAttribute("aria-pressed", i === active ? "true" : "false");
      });
    }

    dots.forEach(function (btn, idx) {
      btn.addEventListener("click", function () { go(idx); });
    });
  });

  /* 6. Interactive Calculator Tabs on Homepage (Borrowing / Repayments / Refinance) */
  document.querySelectorAll("[data-calc-tab]").forEach(function (tabBtn) {
    tabBtn.addEventListener("click", function () {
      var target = tabBtn.getAttribute("data-calc-tab");
      document.querySelectorAll("[data-calc-tab]").forEach(function (b) {
        var on = b === tabBtn;
        b.classList.toggle("is-primary", on);
        b.classList.toggle("is-secondary", !on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      document.querySelectorAll("[data-calc-panel]").forEach(function (p) {
        if (p.getAttribute("data-calc-panel") === target) p.removeAttribute("hidden");
        else p.setAttribute("hidden", "");
      });
    });
  });

  /* 7. Footer Quick Email / Callback Form */
  var fForm = document.querySelector("[data-fre-subscribe]");
  if (fForm) {
    var fInput = fForm.querySelector('input[type="email"], input[name="email"]');
    var fMsg = document.querySelector("[data-fre-subscribe-msg]");
    fForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var val = ((fInput && fInput.value) || "").trim();
      if (!val || val.indexOf("@") === -1) {
        if (fMsg) fMsg.textContent = "Please enter a valid email address.";
        if (fInput) fInput.focus();
        return;
      }
      if (fMsg) fMsg.textContent = "Sending request...";
      fetch(SITE_ROOT + "tayo-api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Rate & Guide Subscriber",
          email: val,
          phone: "via footer",
          goal: "Rate Alert & Finance Guide",
          page: location.pathname
        })
      }).then(function (r) {
        if (!r.ok) throw new Error("http");
        if (fInput) fInput.value = "";
        if (fMsg) fMsg.textContent = "Subscribed — Mohit's team will send your RBA & lender updates.";
      }).catch(function () {
        if (fMsg) fMsg.textContent = "Could not send right now. Please email mohit@tayofinancebrokers.com.au or call 0497 777 704.";
      });
    });
  }
})();
