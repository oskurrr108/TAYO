/* FIND Real Estate Interactive Motion, Scroll Parallax, Dropdowns & Testimonials Engine */
(function () {
  "use strict";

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

  /* 2. Hero Layered Parallax (House Rise + Cloud Separation) */
  var houseEl = document.querySelector("[data-hero-house]");
  var cloudL = document.querySelector("[data-hero-cloud-l]");
  var cloudR = document.querySelector("[data-hero-cloud-r]");
  var outroBg = document.querySelector("[data-outro-parallax]");

  function updateParallax() {
    var y = window.scrollY || 0;
    var vh = Math.max(window.innerHeight || 900, 500);
    var p = Math.min(1.4, y / vh);

    if (houseEl) {
      var ty = -Math.min(36, p * 26);
      var sc = 1 + Math.min(0.14, p * 0.08);
      houseEl.style.transform = "translate3d(0," + ty.toFixed(2) + "vh,0) scale(" + sc.toFixed(4) + ")";
    }
    if (cloudL) {
      cloudL.style.transform = "translate3d(" + (-p * 95).toFixed(1) + "px," + (-p * 24).toFixed(1) + "px,0)";
    }
    if (cloudR) {
      cloudR.style.transform = "translate3d(" + (p * 95).toFixed(1) + "px," + (-p * 18).toFixed(1) + "px,0)";
    }
    if (outroBg) {
      var rect = outroBg.getBoundingClientRect();
      var shift = (rect.top / vh) * -28;
      outroBg.style.transform = "translate3d(0," + shift.toFixed(1) + "px,0) scale(1.06)";
    }
  }

  window.addEventListener("scroll", function () {
    updateHeader();
    updateParallax();
  }, { passive: true });
  updateHeader();
  updateParallax();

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
      fetch("/tayo-api/lead", {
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
