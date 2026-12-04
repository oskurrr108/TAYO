/* TAYO Finance Brokers - Interactive Calculators, 3D Card Tilt, Multi-Step Funnel & CMS Hydration (v3.1) */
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

  function siteUrl(url) {
    var value = String(url || "").trim();
    if (!value) return SITE_ROOT;
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value)) return value;
    return SITE_ROOT + value.replace(/^\.?\//, "");
  }

  var TAYO = {
    phone: "+61497777704",
    phoneDisplay: "0497 777 704",
    whatsapp: "https://wa.me/61497777704",
    email: "mohit@tayofinancebrokers.com.au",
    bookingUrl: SITE_ROOT + "book-appointment/",
    gaId: ""
  };

  window.dataLayer = window.dataLayer || [];
  var gaLoaded = false;

  function loadGA(id) {
    if (!id || gaLoaded) return;
    gaLoaded = true;
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
    document.head.appendChild(s);
    window.gtag("js", new Date());
    window.gtag("config", id, { anonymize_ip: true });
  }

  function tl(name, params) {
    var safe = Object.assign({ page: location.pathname }, params || {});
    window.dataLayer.push(Object.assign({ event: name }, safe));
    if (TAYO.gaId && typeof window.gtag === "function") {
      window.gtag("event", name, safe);
    }
  }

  function captureAttribution() {
    try {
      var existing = JSON.parse(sessionStorage.getItem("tayo_attr") || "null");
      var q = new URLSearchParams(location.search);
      var utm = {};
      ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"].forEach(function (k) {
        if (q.get(k)) utm[k] = q.get(k).slice(0, 120);
      });
      var attr = existing || {
        landing_page: location.pathname,
        referrer: document.referrer ? document.referrer.slice(0, 200) : "direct",
        ts: new Date().toISOString()
      };
      Object.assign(attr, utm);
      sessionStorage.setItem("tayo_attr", JSON.stringify(attr));
      return attr;
    } catch (_) {
      return { landing_page: location.pathname };
    }
  }

  function getAttribution() {
    try { return JSON.parse(sessionStorage.getItem("tayo_attr") || "{}"); }
    catch (_) { return {}; }
  }

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function money(n) {
    return "$" + Math.round(Number.isFinite(n) ? n : 0).toLocaleString("en-AU");
  }

  function pct(n) {
    return (Number.isFinite(n) ? n : 0).toFixed(2) + "%";
  }

  function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(null, args); }, ms);
    };
  }

  /* ---- Top Reading Progress & 3D Interactive Card Perspective Tilt ---- */
  function initVisualPolish() {
    if (!document.getElementById("tayo-scroll-bar")) {
      var bar = document.createElement("div");
      bar.id = "tayo-scroll-bar";
      bar.className = "tayo-top-progress";
      document.body.appendChild(bar);
      window.addEventListener("scroll", function () {
        var doc = document.documentElement;
        var h = doc.scrollHeight - doc.clientHeight;
        bar.style.width = h > 0 ? Math.min(100, (window.scrollY / h) * 100) + "%" : "0%";
      }, { passive: true });
    }

    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

    var tiltSelectors = [
      ".card-standard",
      ".review-outer",
      ".recent-article-outer-card",
      ".tayo-outcome-card",
      ".tayo-step-card",
      ".tayo-pro-card",
      ".tayo-comp-card"
    ].join(",");

    document.querySelectorAll(tiltSelectors).forEach(function (card) {
      card.classList.add("tayo-3d-tilt");
      if (reduced || coarse) return;
      card.addEventListener("mousemove", function (e) {
        var rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var px = (e.clientX - rect.left) / rect.width - 0.5;
        var py = (e.clientY - rect.top) / rect.height - 0.5;
        var rx = (-py * 5.2).toFixed(2);
        var ry = (px * 5.2).toFixed(2);
        card.style.transform = "perspective(1050px) rotateX(" + rx + "deg) rotateY(" + ry + "deg) translateY(-4px)";
      });
      card.addEventListener("mouseleave", function () {
        card.style.transform = "";
      });
    });

    if (!reduced && "IntersectionObserver" in window) {
      var stats = document.querySelectorAll(".statsbar-value");
      if (stats.length) {
        var obs = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting || entry.target.dataset.counted) return;
            entry.target.dataset.counted = "1";
            var el = entry.target;
            var raw = (el.textContent || "").trim();
            var m = raw.match(/^(\$?)([0-9,.]+)(.*)$/);
            if (!m) return;
            var prefix = m[1], target = parseFloat(m[2].replace(/,/g, "")), suffix = m[3];
            var hasDec = m[2].indexOf(".") !== -1;
            var hasComma = m[2].indexOf(",") !== -1;
            if (!Number.isFinite(target) || target <= 0) return;
            var start = performance.now(), dur = 950;
            function step(now) {
              var p = Math.min(1, (now - start) / dur);
              var ease = 1 - Math.pow(1 - p, 3);
              var cur = target * ease;
              var valStr = hasDec ? cur.toFixed(1) : (hasComma ? Math.round(cur).toLocaleString("en-AU") : String(Math.round(cur)));
              el.textContent = prefix + valStr + suffix;
              if (p < 1) requestAnimationFrame(step);
              else el.textContent = raw;
            }
            requestAnimationFrame(step);
          });
        }, { threshold: 0.35 });
        stats.forEach(function (el) { obs.observe(el); });
      }
    }
  }

  /* ---- Calculators (2026-27 AU tax brackets + 3% APRA buffer) ---- */
  function netMonthly(gross) {
    var tax = gross <= 18200 ? 0
      : gross <= 45000 ? (gross - 18200) * 0.16
      : gross <= 135000 ? 4288 + (gross - 45000) * 0.30
      : gross <= 190000 ? 31288 + (gross - 135000) * 0.37
      : 51638 + (gross - 190000) * 0.45;
    return Math.max(0, (gross - tax) * 0.98) / 12;
  }

  function piFactor(rate, years) {
    var r = rate / 100 / 12;
    var n = Math.max(1, years) * 12;
    if (r <= 0) return 1 / n;
    return r / (1 - Math.pow(1 + r, -n));
  }

  function initBorrow(root) {
    var ids = ["bIncome", "bIncome2", "bLiving", "bDebt", "bDep", "bDeposit", "bRate", "bTerm"];
    var el = {};
    ids.forEach(function (id) { el[id] = root.querySelector("#" + id); });
    var out = root.querySelector("#bResult");
    var repayOut = root.querySelector("#bRepay");
    var budgetOut = root.querySelector("#bBudget");
    var sub = root.querySelector("#bSub");
    var started = false;
    var trackDone = debounce(function () { tl("calculator_completed", { tool: "borrowing" }); }, 1200);

    function calc(isUser) {
      if (isUser && !started) { started = true; tl("calculator_started", { tool: "borrowing" }); }
      var gross = (+(el.bIncome && el.bIncome.value) || 0) + (+(el.bIncome2 && el.bIncome2.value) || 0);
      var living = +(el.bLiving && el.bLiving.value) || 0;
      var debt = +(el.bDebt && el.bDebt.value) || 0;
      var dep = +(el.bDep && el.bDep.value) || 0;
      var deposit = +(el.bDeposit && el.bDeposit.value) || 0;
      var rate = Math.max(0.5, +(el.bRate && el.bRate.value) || 6.2);
      var years = Math.min(30, Math.max(5, +(el.bTerm && el.bTerm.value) || 30));

      var net = netMonthly(gross);
      var commit = living + debt + dep * 500;
      var bufferRate = rate + 3;
      var cap = Math.max(0, net - commit);
      var rawLoan = cap / piFactor(bufferRate, years);
      var loan = Math.max(0, Math.round(rawLoan / 5000) * 5000);
      var estMonthly = loan > 0 ? loan * piFactor(rate, years) : 0;
      var budget = loan + deposit;

      if (out) out.textContent = loan > 0 ? money(loan) : "$0";
      if (repayOut) repayOut.textContent = estMonthly > 0 ? money(estMonthly) + "/mo" : "$0";
      if (budgetOut) budgetOut.textContent = budget > 0 ? money(budget) : "$0";
      if (sub) {
        sub.textContent = loan > 0
          ? "Assessed at " + pct(bufferRate) + " (your " + pct(rate) + " rate + 3.00% regulatory buffer) over " + years + " years. Adding your " + money(deposit) + " deposit gives an indicative property budget of " + money(budget) + "."
          : "Adjust income or monthly commitments to see an indicative estimate.";
      }
      if (isUser && loan > 0) trackDone();
    }

    ids.forEach(function (id) {
      if (el[id]) el[id].addEventListener("input", function () { calc(true); });
    });
    calc(false);
  }

  function initRepay(root) {
    var g = function (id) { return root.querySelector("#" + id); };
    var started = false;
    var trackDone = debounce(function () { tl("calculator_completed", { tool: "repayment" }); }, 1200);

    function calc(isUser) {
      if (isUser && !started) { started = true; tl("calculator_started", { tool: "repayment" }); }
      var price = +(g("rPrice") && g("rPrice").value) || 0;
      var dep = +(g("rDeposit") && g("rDeposit").value) || 0;
      var loan = Math.max(0, price - dep);
      var rate = Math.max(0.1, +(g("rRate") && g("rRate").value) || 6.2) / 100;
      var years = Math.min(30, Math.max(1, +(g("rTerm") && g("rTerm").value) || 30));
      var freq = (g("rFreq") && g("rFreq").value) || "monthly";
      var perYear = freq === "weekly" ? 52 : freq === "fortnightly" ? 26 : 12;
      var r = rate / perYear;
      var n = years * perYear;
      var pay = loan > 0 ? (loan * r) / (1 - Math.pow(1 + r, -n)) : 0;
      var total = pay * n;
      var interest = Math.max(0, total - loan);
      var pPct = total > 0 ? (loan / total) * 100 : 100;
      var iPct = total > 0 ? (interest / total) * 100 : 0;

      if (g("rOut")) g("rOut").textContent = pay > 0 ? money(pay) : "$0";
      if (g("rPer")) g("rPer").textContent = "per " + (freq === "monthly" ? "month" : freq === "fortnightly" ? "fortnight" : "week");
      if (g("rLoan")) g("rLoan").textContent = money(loan);
      if (g("rInt")) g("rInt").textContent = money(interest);
      if (g("rTot")) g("rTot").textContent = money(total);
      if (g("rBarP")) g("rBarP").style.width = pPct.toFixed(1) + "%";
      if (g("rBarI")) g("rBarI").style.width = iPct.toFixed(1) + "%";
      if (g("rPctP")) g("rPctP").textContent = Math.round(pPct) + "%";
      if (g("rPctI")) g("rPctI").textContent = Math.round(iPct) + "%";
      if (isUser && pay > 0) trackDone();
    }

    ["rPrice", "rDeposit", "rRate", "rTerm"].forEach(function (id) {
      if (g(id)) g(id).addEventListener("input", function () { calc(true); });
    });
    if (g("rFreq")) g("rFreq").addEventListener("change", function () { calc(true); });
    calc(false);
  }

  function initRefi(root) {
    var g = function (id) { return root.querySelector("#" + id); };
    var started = false;
    var trackDone = debounce(function () { tl("calculator_completed", { tool: "refinance" }); }, 1200);

    function calc(isUser) {
      if (isUser && !started) { started = true; tl("calculator_started", { tool: "refinance" }); }
      var bal = +(g("fBal") && g("fBal").value) || 0;
      var cur = Math.max(0.1, +(g("fCur") && g("fCur").value) || 6.4) / 100;
      var neu = Math.max(0.1, +(g("fNew") && g("fNew").value) || 5.8) / 100;
      var yrs = Math.min(30, Math.max(1, +(g("fTerm") && g("fTerm").value) || 25));
      var fees = +(g("fFees") && g("fFees").value) || 0;
      var r1 = cur / 12;
      var r2 = neu / 12;
      var n = yrs * 12;
      var p1 = bal > 0 ? (bal * r1) / (1 - Math.pow(1 + r1, -n)) : 0;
      var p2 = bal > 0 ? (bal * r2) / (1 - Math.pow(1 + r2, -n)) : 0;
      var save = p1 - p2;
      var intSave = Math.max(0, (p1 - p2) * n - fees);
      var be = save > 0 ? Math.ceil(fees / save) : Infinity;

      if (g("fOut")) g("fOut").textContent = save > 0 ? money(save) : "$0";
      if (g("fOutSub")) g("fOutSub").textContent = save > 0 ? "estimated monthly saving" : "no saving at this rate";
      if (g("fInt")) g("fInt").textContent = money(intSave);
      if (g("fBe")) g("fBe").textContent = be === Infinity ? "n/a" : be === 0 ? "Immediate" : be + (be === 1 ? " month" : " months");
      if (g("fNewPay")) g("fNewPay").textContent = money(p2);
      if (g("fCostsOut")) g("fCostsOut").textContent = money(fees);
      if (isUser && bal > 0) trackDone();
    }

    ["fBal", "fCur", "fNew", "fTerm", "fFees"].forEach(function (id) {
      if (g(id)) g(id).addEventListener("input", function () { calc(true); });
    });
    calc(false);
  }

  function initDeposit(root) {
    var g = function (id) { return root.querySelector("#" + id); };
    var started = false;
    var trackDone = debounce(function () { tl("calculator_completed", { tool: "deposit" }); }, 1200);

    function calc(isUser) {
      if (isUser && !started) { started = true; tl("calculator_started", { tool: "deposit" }); }
      var price = +(g("dPrice") && g("dPrice").value) || 0;
      var saved = +(g("dSaved") && g("dSaved").value) || 0;
      var pctSaved = price > 0 ? Math.min(100, (saved / price) * 100) : 0;
      var loan = Math.max(0, price - saved);
      var lvr = price > 0 ? Math.max(0, (loan / price) * 100) : 0;
      var gap20 = Math.max(0, price * 0.2 - saved);

      if (g("dPct")) g("dPct").textContent = pctSaved.toFixed(1).replace(/\.0$/, "") + "%";
      if (g("dLvr")) g("dLvr").textContent = lvr.toFixed(1).replace(/\.0$/, "") + "%";
      if (g("dLoan")) g("dLoan").textContent = money(loan);
      if (g("dGap")) g("dGap").textContent = money(gap20);
      if (g("dNote")) {
        g("dNote").textContent = lvr > 80
          ? "Above 80% LVR most lenders charge Lenders Mortgage Insurance (unless eligible for a government guarantee or family guarantor). We show exact costs before you commit."
          : "At or below 80% LVR you avoid Lenders Mortgage Insurance with most lenders.";
      }
      if (isUser && price > 0) trackDone();
    }

    ["dPrice", "dSaved"].forEach(function (id) {
      if (g(id)) g(id).addEventListener("input", function () { calc(true); });
    });
    calc(false);
  }

  function initAdvancedRepayment() {
    var host = document.getElementById("calc-adv");
    if (!host) return;
    var $ = function (id) { return document.getElementById(id); };
    var lastSim = null;

    function repay(P, r, n) {
      if (n <= 0) return 0;
      var mr = r / 100 / 12;
      return mr === 0 ? P / n : (P * mr) / (1 - Math.pow(1 + mr, -n));
    }

    function simulate(P, rate, years, ioYears, offset, extraMonthly) {
      var r = rate / 100 / 12;
      var ioM = Math.max(0, Math.min(Math.round(ioYears * 12), Math.round(years * 12)));
      var schedM = Math.round(years * 12);
      var bal = P, totalInt = 0, months = 0, paid = 0;
      var base = repay(P, rate, schedM);
      var postIO = repay(P, rate, Math.max(schedM - ioM, 1)) + Math.max(extraMonthly, 0);
      var rows = [], yInt = 0, yPrin = 0, yPaid = 0, maxM = schedM * 3;
      while (bal > 0.005 && months < maxM) {
        var m = months + 1;
        var eff = Math.max(bal - Math.max(offset, 0), 0);
        var interest = eff * r;
        var pay = m <= ioM ? interest + Math.max(extraMonthly, 0) : postIO;
        var prin = pay - interest;
        if (prin > bal) { pay = interest + bal; prin = bal; }
        if (prin < 0) { prin = 0; pay = interest; }
        bal -= prin;
        totalInt += interest;
        paid += pay;
        months++;
        yInt += interest;
        yPrin += prin;
        yPaid += pay;
        if (m % 12 === 0 || bal <= 0.005 || months >= maxM) {
          rows.push({ y: Math.ceil(m / 12), paid: yPaid, int: yInt, prin: yPrin, bal: Math.max(bal, 0) });
          yInt = 0; yPrin = 0; yPaid = 0;
        }
      }
      return { base: base, totalInt: totalInt, totalPaid: paid, months: months, rows: rows };
    }

    function run() {
      var P = parseFloat($("aLoan").value) || 0;
      var rate = parseFloat($("aRate").value) || 0;
      var years = parseFloat($("aTerm").value) || 30;
      var io = $("aType").value === "io" ? parseFloat($("aIO").value) || 0 : 0;
      var f = $("aFreq").value;
      var offset = Math.min(parseFloat($("aOffset").value) || 0, P);
      var extra = parseFloat($("aExtra").value) || 0;
      var s = simulate(P, rate, years, io, offset, extra);
      lastSim = s;
      var mul = f === "weekly" ? 12 / 52 : f === "fortnightly" ? 12 / 26 : 1;
      $("aOut").textContent = money(s.base * mul + extra * mul);
      $("aPer").textContent = f === "weekly" ? "per week" : f === "fortnightly" ? "per fortnight" : "per month";
      $("aInt").textContent = money(s.totalInt);
      $("aTot").textContent = money(s.totalPaid);
      var pctP = s.totalPaid > 0 ? Math.max(0, Math.min(100, (P / s.totalPaid) * 100)) : 0;
      $("aBarP").style.width = pctP.toFixed(1) + "%";
      $("aBarI").style.width = (100 - pctP).toFixed(1) + "%";
      $("aPctP").textContent = Math.round(pctP) + "%";
      $("aPctI").textContent = Math.round(100 - pctP) + "%";
      var y = Math.floor(s.months / 12), mo = s.months % 12;
      var side = "Loan amount: <strong>" + money(P) + "</strong><br>Payoff time: <strong>" + (y ? y + "yr " : "") + (mo ? mo + "mo" : "") + "</strong>";
      var baseSim = simulate(P, rate, years, io, 0, 0);
      var saved = baseSim.totalInt - s.totalInt;
      var faster = baseSim.months - s.months;
      if (saved > 1) side += "<br>Interest saved by offset &amp; extra repayments: <strong>" + money(saved) + "</strong>";
      if (faster > 0) side += "<br>Loan paid off <strong>" + (Math.round(faster) === 1 ? "1 month" : Math.round(faster) + " months") + "</strong> sooner";
      $("aSide").innerHTML = side;
      var tb = $("aSched").getElementsByTagName("tbody")[0];
      tb.innerHTML = "";
      s.rows.forEach(function (rw) {
        tb.insertAdjacentHTML(
          "beforeend",
          "<tr><td>" + rw.y + '</td><td class="num">' + money(rw.paid) + '</td><td class="num">' + money(rw.int) + '</td><td class="num">' + money(rw.prin) + '</td><td class="num">' + money(rw.bal) + "</td></tr>"
        );
      });
      $("aSchedNote").textContent = s.rows.length + " years modelled. Interest is charged on the loan balance minus your offset balance each month.";
    }

    var csvBtn = $("aDownloadCsv");
    if (csvBtn) {
      csvBtn.addEventListener("click", function () {
        if (!lastSim) return;
        var lines = ["Year,Repayments made,Interest paid,Principal paid,Balance at year end"];
        lastSim.rows.forEach(function (rw) {
          lines.push([rw.y, Math.round(rw.paid), Math.round(rw.int), Math.round(rw.prin), Math.round(rw.bal)].join(","));
        });
        var blob = new Blob([lines.join("\n")], { type: "text/csv" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "tayo-repayment-schedule.csv";
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      });
    }

    ["aLoan", "aRate", "aTerm", "aType", "aIO", "aFreq", "aOffset", "aExtra"].forEach(function (id) {
      var el = $(id);
      if (el) {
        el.addEventListener("input", run);
        el.addEventListener("change", run);
      }
    });
    run();
  }

  function initRefinanceComparison() {
    var host = document.getElementById("calc-refi2");
    if (!host) return;
    var $ = function (id) { return document.getElementById(id); };

    function repay(P, r, n) {
      if (n <= 0) return 0;
      var mr = r / 100 / 12;
      return mr === 0 ? P / n : (P * mr) / (1 - Math.pow(1 + mr, -n));
    }

    function runLoan(P, rate, years, offset) {
      var r = rate / 100 / 12;
      var n = Math.max(Math.round(years * 12), 1);
      var pay = repay(P, rate, n);
      var bal = P, intSum = 0, paid = 0, y1 = 0, m = 1;
      for (; m <= n && bal > 0.005; m++) {
        var interest = Math.max(bal - Math.max(offset, 0), 0) * r;
        var prin = pay - interest;
        if (prin > bal) { pay = interest + bal; prin = bal; }
        if (prin < 0) { prin = 0; pay = interest; }
        bal -= prin;
        intSum += interest;
        paid += pay;
        if (m <= 12) y1 += interest;
      }
      return { pay: pay, totalInt: intSum, totalPaid: paid, y1: y1, months: m - 1 };
    }

    function run() {
      var B = parseFloat($("cBal").value) || 0;
      var cRate = parseFloat($("cRate").value) || 0;
      var nRate = parseFloat($("nRate").value) || 0;
      var cYears = parseFloat($("cTerm").value) || 25;
      var nYears = parseFloat($("nTerm").value) || 25;
      var off = Math.min(parseFloat($("cOffset").value) || 0, B);
      var sw = parseFloat($("cSwitch").value) || 0;
      var dis = parseFloat($("cDischarge").value) || 0;
      var costs = sw + dis;
      var cur = runLoan(B, cRate, cYears, off);
      var nw = runLoan(B, nRate, nYears, off);
      var diff = cur.pay - nw.pay;
      var net = (cur.totalInt - nw.totalInt) - costs;
      var hz = Math.min(cur.months, nw.months);
      var intSavedHz = runLoan(B, cRate, hz / 12, off).totalInt - runLoan(B, nRate, hz / 12, off).totalInt;
      var y1Save = cur.y1 - nw.y1;

      $("kDiff").textContent = diff >= 0 ? money(diff) : "+" + money(-diff);
      $("kDiffLabel").textContent = diff >= 0 ? "monthly repayment difference (lower)" : "monthly repayment INCREASE";
      var beTxt = "n/a";
      if (costs <= 0) beTxt = "Immediate";
      else if (diff > 0) {
        var months = costs / diff;
        beTxt = months < 24 ? Math.ceil(months) + " months" : (months / 12).toFixed(1) + " years";
      } else if (diff < 0) beTxt = "Never";

      $("kBreakeven").textContent = beTxt;
      $("kNet").textContent = net >= 0 ? money(net) : "-" + money(-net);
      $("kNetLabel").textContent = net >= 0 ? "Net interest saved over full new term" : "Net interest COST over full new term";
      $("tCurPay").textContent = money(cur.pay) + "/mo";
      $("tNewPay").textContent = money(nw.pay) + "/mo";
      $("tCurInt").textContent = money(cur.totalInt);
      $("tNewInt").textContent = money(nw.totalInt);
      $("tCurY1").textContent = money(cur.y1);
      $("tNewY1").textContent = money(nw.y1);
      $("tCurTot").textContent = money(cur.totalPaid);
      $("tNewTot").textContent = money(nw.totalPaid);
      $("tCurEnd").textContent = (cur.months / 12).toFixed(1) + " yrs";
      $("tNewEnd").textContent = (nw.months / 12).toFixed(1) + " yrs";
      $("tHorizon").textContent = "Apples-to-apples over shorter remaining term (" + Math.round(hz) + " months): interest saved " + money(intSavedHz) + ". First-year interest saving: " + money(y1Save) + ". Upfront switching costs: " + money(costs) + ".";

      var termExtra = nYears - cYears;
      var v;
      if (net > 0 && diff > 0) {
        v = "Refinancing looks genuinely worthwhile here: after " + money(costs) + " in costs you come out ahead by about " + money(net) + " over the life of the loan" + (termExtra > 0 ? ", while monthly repayments drop " + money(diff) + "/mo." : ".");
      } else if (termExtra > 0 && net < 0) {
        v = "Careful: your repayment drops " + money(diff) + "/month, but most of that comes from stretching the loan " + Math.round(termExtra) + " years longer. Over the full life you pay about " + money(-net) + " MORE in interest after costs. Ask about keeping your remaining term instead.";
      } else if (net < 0) {
        v = "On these numbers refinancing costs more than it saves: about " + money(-net) + " worse off after " + money(costs) + " in switching costs.";
      } else {
        v = "These settings are roughly break-even. Adjust your new rate or term, or speak with Mohit to price real lender fees.";
      }
      $("kVerdict").textContent = v;
      $("kSide").innerHTML = "Current monthly repayment: <strong>" + money(cur.pay) + "</strong><br>Proposed monthly repayment: <strong>" + money(nw.pay) + "</strong><br>First-year interest saving: <strong>" + money(y1Save) + "</strong><br>Upfront switching costs: <strong>" + money(costs) + "</strong>";
    }

    ["cBal", "cRate", "cTerm", "nRate", "nTerm", "cOffset", "cSwitch", "cDischarge"].forEach(function (id) {
      var el = $(id);
      if (el) {
        el.addEventListener("input", run);
        el.addEventListener("change", run);
      }
    });
    run();
  }

  /* ---- Multi-Step Strategy Call Funnel (v3) ---- */
  var CONDITIONAL_FIELDS = {
    "Buying my first home": {
      title: "First home details (optional)",
      html: '<div class="tayo-ms-row">' +
        '<div><label class="f-lbl" for="cfDep">Approximate deposit saved</label><select id="cfDep" data-cf="deposit_band"><option value="">Prefer to discuss on call</option><option value="Under $50k">Under $50,000</option><option value="$50k-$100k">$50,000 - $100,000</option><option value="$100k-$200k">$100,000 - $200,000</option><option value="$200k+">$200,000+</option></select></div>' +
        '<div><label class="f-lbl" for="cfPrice">Target purchase price</label><select id="cfPrice" data-cf="target_price"><option value="">Still working it out</option><option value="Under $650k">Under $650,000</option><option value="$650k-$900k">$650,000 - $900,000</option><option value="$900k-$1.3M">$900,000 - $1.3M</option><option value="$1.3M+">$1.3M+</option></select></div></div>'
    },
    "Buying another home": {
      title: "Next home details (optional)",
      html: '<div class="tayo-ms-row">' +
        '<div><label class="f-lbl" for="cfMove">Selling current home?</label><select id="cfMove" data-cf="move_plan"><option value="">Not sure yet</option><option value="Selling first">Selling before buying</option><option value="Buying first / bridging">Buying first (may need bridging)</option><option value="Keeping as investment">Keeping current home as investment</option></select></div>' +
        '<div><label class="f-lbl" for="cfPrice2">Estimated purchase price</label><select id="cfPrice2" data-cf="target_price"><option value="">Prefer to discuss</option><option value="Under $1M">Under $1M</option><option value="$1M-$1.5M">$1M - $1.5M</option><option value="$1.5M-$2.5M">$1.5M - $2.5M</option><option value="$2.5M+">$2.5M+</option></select></div></div>'
    },
    "Refinancing my loan": {
      title: "Current loan snapshot (optional)",
      html: '<div class="tayo-ms-row">' +
        '<div><label class="f-lbl" for="cfBal">Approximate loan balance</label><select id="cfBal" data-cf="loan_balance"><option value="">Prefer to discuss</option><option value="Under $400k">Under $400,000</option><option value="$400k-$750k">$400,000 - $750,000</option><option value="$750k-$1.2M">$750,000 - $1.2M</option><option value="$1.2M+">$1.2M+</option></select></div>' +
        '<div><label class="f-lbl" for="cfGoal">Main goal</label><select id="cfGoal" data-cf="refi_goal"><option value="Lower rate">Lower interest rate</option><option value="Equity release / renovate">Release equity or renovate</option><option value="Debt consolidation">Consolidate debts</option><option value="Fixed rate ending">Fixed rate expiring soon</option></select></div></div>'
    },
    "Investment property finance": {
      title: "Portfolio snapshot (optional)",
      html: '<div class="tayo-ms-row">' +
        '<div><label class="f-lbl" for="cfPort">Existing properties owned</label><select id="cfPort" data-cf="existing_properties"><option value="0 (first investment)">This is my first investment</option><option value="1-2">1 - 2 properties</option><option value="3-5">3 - 5 properties</option><option value="6+">6+ properties</option></select></div>' +
        '<div><label class="f-lbl" for="cfFund">Deposit source</label><select id="cfFund" data-cf="deposit_source"><option value="Equity release">Using equity in existing property</option><option value="Cash savings">Cash savings</option><option value="Mix of equity and savings">Mix of equity &amp; savings</option><option value="SMSF / Trust">SMSF or trust structure</option></select></div></div>'
    },
    "Business or commercial finance": {
      title: "Business finance details (optional)",
      html: '<div class="tayo-ms-row">' +
        '<div><label class="f-lbl" for="cfBiz">Funding purpose</label><select id="cfBiz" data-cf="commercial_purpose"><option value="Commercial property">Commercial property purchase / refi</option><option value="Working capital">Working capital / cash flow</option><option value="Equipment or vehicles">Equipment or vehicle finance</option><option value="Business acquisition">Business purchase / expansion</option></select></div>' +
        '<div><label class="f-lbl" for="cfAbn">ABN trading history</label><select id="cfAbn" data-cf="abn_age"><option value="Under 1 year">Under 12 months</option><option value="1-2 years">1 - 2 years</option><option value="2+ years">2+ years</option></select></div></div>'
    },
    "Complex lending": {
      title: "Tell us what applies (optional)",
      html: '<div class="tayo-ms-row">' +
        '<div><label class="f-lbl" for="cfCpx">Primary situation</label><select id="cfCpx" data-cf="complex_type"><option value="Self-employed / low-doc">Self-employed / low-doc income</option><option value="Previous bank decline">Previously declined by a lender</option><option value="Credit impairment">Credit history to work around</option><option value="Trust / company structure">Trust, company or multi-entity</option><option value="Other">Other complex scenario</option></select></div>' +
        '<div><label class="f-lbl" for="cfAmt">Estimated loan size</label><select id="cfAmt" data-cf="loan_size"><option value="">Prefer to discuss</option><option value="Under $500k">Under $500,000</option><option value="$500k-$1M">$500,000 - $1M</option><option value="$1M-$2M">$1M - $2M</option><option value="$2M+">$2M+</option></select></div></div>'
    }
  };

  var BK_WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var BK_MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var BK_TIMES = ["9:00 am", "9:30 am", "10:00 am", "10:30 am", "11:00 am", "11:30 am", "12:00 pm", "12:30 pm", "1:00 pm", "1:30 pm", "2:00 pm", "2:30 pm", "3:00 pm", "3:30 pm", "4:00 pm", "4:30 pm", "5:00 pm"];

  function bkNextBusinessDays(count) {
    var today = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    var p = today.split("-").map(Number);
    var t = Date.UTC(p[0], p[1] - 1, p[2]);
    var out = [];
    while (out.length < count) {
      t += 86400000;
      var wd = new Date(t).getUTCDay();
      if (wd !== 0 && wd !== 6) out.push(new Date(t));
    }
    return out;
  }

  function bkUtcRange(dateIso, timeLabel) {
    var m = String(timeLabel || "").match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
    if (!dateIso || !m) return null;
    var hh = parseInt(m[1], 10) % 12;
    if (/pm/i.test(m[3])) hh += 12;
    var mm = parseInt(m[2], 10);
    var p = String(dateIso).split("-").map(Number);
    if (p.length !== 3 || p.some(isNaN)) return null;
    var startUtc = Date.UTC(p[0], p[1] - 1, p[2], hh, mm) - 10 * 3600000;
    var fmt = function (d) { return new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); };
    return { start: fmt(startUtc), end: fmt(startUtc + 20 * 60000) };
  }

  function bkIcs(dateIso, timeLabel) {
    var r = bkUtcRange(dateIso, timeLabel);
    if (!r) return null;
    return [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TAYO Finance Brokers//Strategy Call//EN",
      "BEGIN:VEVENT", "UID:tayo-" + r.start + "@tayofinancebrokers.com.au",
      "DTSTAMP:" + r.start, "DTSTART:" + r.start, "DTEND:" + r.end,
      "SUMMARY:Strategy call - TAYO Finance Brokers (Mohit Lal Pradhan)",
      "DESCRIPTION:Free consultation with TAYO Finance Brokers. Call 0497 777 704 to reschedule.",
      "LOCATION:Phone or Google Meet", "END:VEVENT", "END:VCALENDAR"
    ].join("\r\n") + "\r\n";
  }

  function bkGcalUrl(dateIso, timeLabel) {
    var r = bkUtcRange(dateIso, timeLabel);
    if (!r) return null;
    return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" +
      encodeURIComponent("Strategy call - TAYO Finance Brokers (Mohit)") +
      "&dates=" + r.start + "/" + r.end +
      "&details=" + encodeURIComponent("Your free consultation with TAYO Finance Brokers. To reschedule, call 0497 777 704.") +
      "&location=" + encodeURIComponent("Phone or video call");
  }

  function initMultiStep(root) {
    var steps = Array.from(root.querySelectorAll("[data-step]"));
    if (!steps.length) return;
    var dots = Array.from(root.querySelectorAll(".tayo-dots span, .dots span"));
    var stepCounter = root.querySelector("[data-step-count]");
    var condSlot = root.querySelector("[data-conditional]");
    var summaryEl = root.querySelector("[data-summary]");
    var bkDate = root.querySelector("#bkDate");
    var bkTime = root.querySelector("#bkTime");
    var curIdx = 0, started = false, submitted = false;
    var state = { goal: "", timing: "", contact: "Phone call", booking: { date: "", time: "", dateLabel: "" }, details: {} };

    function renderConditional() {
      if (!condSlot) return;
      var cfg = CONDITIONAL_FIELDS[state.goal];
      if (!cfg) { condSlot.innerHTML = ""; condSlot.hidden = true; return; }
      condSlot.hidden = false;
      condSlot.innerHTML = '<div class="cond-box tayo-cond-box"><div class="cond-title tayo-cond-title">' + escHtml(cfg.title) + "</div>" + cfg.html.replace(/class="tayo-ms-row"/g, 'class="row tayo-ms-row"') + "</div>";
      condSlot.querySelectorAll("[data-cf]").forEach(function (sel) {
        sel.addEventListener("change", function () { state.details[sel.dataset.cf] = sel.value; });
        if (sel.value) state.details[sel.dataset.cf] = sel.value;
      });
    }

    function renderSlots() {
      if (!bkDate || !bkTime || bkDate.options.length > 0) return;
      var days = bkNextBusinessDays(10);
      var opts = ['<option value="">No preference - we\'ll confirm a time by email</option>'];
      days.forEach(function (d) {
        var iso = d.toISOString().slice(0, 10);
        var label = BK_WD[d.getUTCDay()] + ", " + BK_MO[d.getUTCMonth()] + " " + d.getUTCDate();
        opts.push('<option value="' + iso + '">' + label + "</option>");
      });
      bkDate.innerHTML = opts.join("");
      var times = ['<option value="">No preference - we\'ll confirm a time by email</option>'];
      BK_TIMES.forEach(function (t) { times.push('<option value="' + t + '">' + t + " (Sydney)</option>"); });
      bkTime.innerHTML = times.join("");
    }

    function renderSummary() {
      if (!summaryEl) return;
      var parts = [state.goal, state.timing, state.contact].filter(Boolean);
      if (state.booking.date || state.booking.time) {
        parts.push("Call: " + [state.booking.dateLabel || state.booking.date, state.booking.time].filter(Boolean).join(" at "));
      }
      if (parts.length) {
        summaryEl.hidden = false;
        summaryEl.innerHTML = "<strong>Your selection:</strong> " + escHtml(parts.join(" · "));
      } else {
        summaryEl.hidden = true;
      }
    }

    function show(n) {
      curIdx = n;
      steps.forEach(function (s, k) { s.hidden = k !== n; });
      dots.forEach(function (d, k) { d.classList.toggle("on", k <= n); });
      if (stepCounter) stepCounter.textContent = "Step " + (n + 1) + " of " + steps.length;
      if (steps[n] && steps[n].dataset.step === "timing") renderConditional();
      if (steps[n] && steps[n].dataset.step === "booking") renderSlots();
      if (steps[n] && steps[n].dataset.step === "contact") renderSummary();
    }

    function markStarted() {
      if (!started) { started = true; tl("enquiry_started", { step: curIdx + 1 }); }
    }

    steps.forEach(function (s, stepIdx) {
      s.querySelectorAll('.tayo-opt input[type="radio"], .opt input[type="radio"]').forEach(function (inp) {
        function handleSelect() {
          markStarted();
          s.querySelectorAll(".tayo-opt, .opt").forEach(function (o) { o.classList.remove("selected"); });
          var optBox = inp.closest(".tayo-opt, .opt");
          if (optBox) optBox.classList.add("selected");
          state[s.dataset.step] = inp.value;
          if (s.dataset.step === "goal") { state.details = {}; renderConditional(); }
          renderSummary();
          if (stepIdx === 0) show(1);
        }
        inp.addEventListener("change", handleSelect);
        inp.addEventListener("click", function () { if (stepIdx === 0 && inp.checked) show(1); });
      });
    });

    root.querySelectorAll("[data-next]").forEach(function (b) {
      b.addEventListener("click", function () { markStarted(); show(Math.min(curIdx + 1, steps.length - 1)); });
    });
    root.querySelectorAll("[data-back]").forEach(function (b) {
      b.addEventListener("click", function () { show(Math.max(0, curIdx - 1)); });
    });
    if (bkDate) {
      bkDate.addEventListener("change", function () {
        state.booking.date = bkDate.value;
        state.booking.dateLabel = bkDate.value ? bkDate.options[bkDate.selectedIndex].text : "";
        renderSummary();
      });
    }
    if (bkTime) {
      bkTime.addEventListener("change", function () {
        state.booking.time = bkTime.value;
        renderSummary();
      });
    }

    var qGoal = new URLSearchParams(location.search).get("goal");
    if (qGoal) {
      var match = Array.from(root.querySelectorAll('input[name="goal"]')).find(function (el) { return el.value === qGoal; });
      if (match) {
        match.checked = true;
        var mBox = match.closest(".tayo-opt, .opt");
        if (mBox) mBox.classList.add("selected");
        state.goal = match.value;
        show(1);
      }
    }

    window.addEventListener("pagehide", function () {
      if (started && !submitted) {
        tl("enquiry_abandoned", { last_step: curIdx + 1, goal_selected: Boolean(state.goal) });
      }
    });

    var form = root.querySelector("form");
    if (!form) return;
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var errOld = root.querySelector(".tayo-ms-err, .ms-err");
      if (errOld) errOld.remove();

      function showErr(msg) {
        var p = document.createElement("p");
        p.className = "ms-err tayo-ms-err";
        p.setAttribute("role", "alert");
        p.textContent = msg;
        form.appendChild(p);
      }

      var okEl = form.querySelector("#cOk");
      if (okEl && !okEl.checked) {
        showErr("Please tick the enquiry privacy consent box so we can contact you.");
        okEl.focus();
        return;
      }

      var cEmail = form.querySelector("#cEmail").value.trim();
      var cName = form.querySelector("#cName").value.trim();
      if (!cName || !cEmail || cEmail.indexOf("@") < 1) {
        showErr("Please enter your name and a valid email address.");
        return;
      }

      var hp = form.querySelector('input[name="company_url"]');
      var mkt = form.querySelector("#cMkt") ? form.querySelector("#cMkt").checked : false;
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = "Sending...";

      if (condSlot) {
        condSlot.querySelectorAll("[data-cf]").forEach(function (el) {
          if (el.value) state.details[el.dataset.cf] = el.value;
        });
      }

      var detailSummary = Object.entries(state.details).filter(function (pair) { return pair[1]; })
        .map(function (pair) { return pair[0].replace(/_/g, " ") + ": " + pair[1]; }).join(", ");
      var notesVal = (form.querySelector("#cNotes") && form.querySelector("#cNotes").value.trim()) || "";
      var msgParts = [
        "Timing: " + (state.timing || "Not specified"),
        "Contact via: " + (state.contact || "Phone call"),
        detailSummary ? "Details: " + detailSummary : "",
        notesVal ? "Notes: " + notesVal : ""
      ].filter(Boolean);

      var body = {
        name: cName,
        email: cEmail,
        phone: (form.querySelector("#cPhone") && form.querySelector("#cPhone").value.trim()) || "",
        booking_date: state.booking.date || "",
        booking_time: state.booking.time || "",
        service: state.goal || "General Enquiry",
        message: msgParts.join(" | "),
        source: "tayo-v3",
        company_url: hp ? hp.value : "",
        extra: JSON.stringify({
          timing: state.timing || "",
          contact_pref: state.contact || "",
          details: state.details,
          enquiry_consent: true,
          marketing_consent: mkt,
          page: location.pathname,
          attribution: getAttribution()
        })
      };

      try {
        var r = await fetch(SITE_ROOT + "tayo-api/lead", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
        if (!r.ok) throw new Error("HTTP " + r.status);
        submitted = true;
        tl("enquiry_submitted", { goal: state.goal || "general", marketing_opt_in: mkt });
        try {
          sessionStorage.setItem("tayo_last_lead", JSON.stringify({
            firstName: body.name.split(" ")[0] || "",
            service: body.service,
            contactPref: state.contact || "Phone call",
            bookingDate: state.booking.date || "",
            bookingTime: state.booking.time || "",
            bookingDateLabel: state.booking.dateLabel || ""
          }));
        } catch (_) {}
        location.href = SITE_ROOT + "thank-you/?type=enquiry";
      } catch (_) {
        btn.disabled = false;
        btn.textContent = "Send my request";
        showErr("That did not go through. Please call " + TAYO.phoneDisplay + " or email " + TAYO.email + ".");
      }
    });

    if (!qGoal) show(0);
  }

  /* ---- Inline Free Property Report Form ---- */
  function initReport(root) {
    var form = root.querySelector("form");
    if (!form) return;
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var errOld = root.querySelector(".rp-err");
      if (errOld) errOld.remove();

      function showRpErr(msg) {
        var p = document.createElement("p");
        p.className = "rp-err tayo-fine";
        p.style.color = "#8F3D18";
        p.setAttribute("role", "alert");
        p.textContent = msg;
        form.appendChild(p);
      }

      var consentEl = form.querySelector(".rp-ok");
      if (consentEl && !consentEl.checked) {
        showRpErr("Please confirm you agree to receive the property report by email.");
        consentEl.focus();
        return;
      }

      var email = (form.querySelector("#rpEmail") && form.querySelector("#rpEmail").value.trim()) || "";
      var suburb = (form.querySelector("#rpSuburb") && form.querySelector("#rpSuburb").value.trim()) || "";
      if (!suburb || !email || email.indexOf("@") < 1) {
        showRpErr("Please enter a property/suburb and valid email address.");
        return;
      }

      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = "Sending...";
      var hp = form.querySelector('input[name="company_url"]');
      var nameVal = (form.querySelector("#rpName") && form.querySelector("#rpName").value.trim()) || "Property report request";

      var body = {
        name: nameVal,
        email: email,
        phone: (form.querySelector("#rpPhone") && form.querySelector("#rpPhone").value.trim()) || "",
        service: "Free Property Report",
        message: "Suburb / Property: " + suburb,
        source: "tayo-v3",
        company_url: hp ? hp.value : "",
        extra: JSON.stringify({
          kind: "property_report",
          suburb: suburb,
          enquiry_consent: true,
          page: location.pathname,
          attribution: getAttribution()
        })
      };

      try {
        var r = await fetch(SITE_ROOT + "tayo-api/lead", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
        if (!r.ok) throw new Error("HTTP " + r.status);
        tl("property_report_requested");
        try {
          sessionStorage.setItem("tayo_last_lead", JSON.stringify({
            firstName: nameVal === "Property report request" ? "" : nameVal.split(" ")[0],
            suburb: suburb
          }));
        } catch (_) {}
        location.href = SITE_ROOT + "thank-you/?type=report";
      } catch (_) {
        btn.disabled = false;
        btn.textContent = "Send me the report";
        showRpErr("Something went wrong. Please call " + TAYO.phoneDisplay + " or email " + TAYO.email + ".");
      }
    });
  }

  /* ---- Thank-You Page Personalisation & Calendar (.ics / Google Calendar) ---- */
  function initThankYou() {
    var host = document.querySelector("[data-thankyou]");
    if (!host) return;
    var q = new URLSearchParams(location.search);
    var kind = q.get("type") || "enquiry";
    var info = {};
    try { info = JSON.parse(sessionStorage.getItem("tayo_last_lead") || "{}"); } catch (_) {}
    var h1 = host.querySelector("#tyHeading");
    var lead = host.querySelector("#tyLead");
    var namePart = info.firstName ? ", " + info.firstName : "";

    if (kind === "report") {
      if (h1) h1.textContent = "Your property report request is in" + namePart + ".";
      if (lead) {
        lead.textContent = info.suburb
          ? "We are preparing your suburb report for " + info.suburb + " and will send it to your inbox within one business day."
          : "We are preparing your property report and will send it to your inbox within one business day.";
      }
    } else {
      if (h1) h1.textContent = "Thank you" + namePart + ". Your strategy call request is in.";
      var slotCard = host.querySelector("#tySlotCard");
      if (slotCard && info.bookingDate) {
        var p = slotCard.querySelector("#tySlotTime");
        if (p) p.textContent = (info.bookingDateLabel || info.bookingDate) + " at " + (info.bookingTime || "a time to confirm") + (info.bookingTime ? " (Sydney time)" : "");
        slotCard.hidden = false;
        var aIcs = slotCard.querySelector("#tyIcs");
        var aG = slotCard.querySelector("#tyGcal");
        var ics = info.bookingTime ? bkIcs(info.bookingDate, info.bookingTime) : null;
        if (aIcs) {
          if (ics) {
            aIcs.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
            aIcs.download = "tayo-strategy-call.ics";
          } else {
            aIcs.style.display = "none";
          }
        }
        if (aG) {
          var gUrl = info.bookingTime ? bkGcalUrl(info.bookingDate, info.bookingTime) : null;
          if (gUrl) aG.href = gUrl; else aG.style.display = "none";
        }
      }
      if (lead) {
        lead.textContent = "Mohit reviews every enquiry personally and will follow up" +
          (info.contactPref ? " via " + info.contactPref.toLowerCase() : "") +
          " within one business day.";
      }
    }
  }

  /* ---- Progressive CMS Hydration ---- */
  async function hydrateCMS() {
    var data = null;
    for (var i = 0; i < 2; i++) {
      var url = SITE_ROOT + (i === 0 ? "tayo-api/content" : "data/site-content.json");
      try {
        var r = await fetch(url, { cache: "no-cache" });
        if (r.ok) { data = await r.json(); break; }
      } catch (_) {}
    }
    if (!data) return;

    if (data.contact) {
      if (data.contact.phone) TAYO.phone = data.contact.phone;
      if (data.contact.phoneDisplay) TAYO.phoneDisplay = data.contact.phoneDisplay;
      if (data.contact.email) TAYO.email = data.contact.email;
      if (data.contact.bookingUrl) TAYO.bookingUrl = siteUrl(data.contact.bookingUrl);
      if (data.contact.gaId) TAYO.gaId = data.contact.gaId;
      document.querySelectorAll('[data-cms="hours"]').forEach(function (el) {
        if (data.contact.hours) el.textContent = data.contact.hours;
      });
      document.querySelectorAll('[data-cms="serviceArea"]').forEach(function (el) {
        if (data.contact.serviceArea) el.textContent = data.contact.serviceArea;
      });
    }

    if (data.hero) {
      ["kicker", "headline", "lead"].forEach(function (k) {
        if (!data.hero[k]) return;
        document.querySelectorAll('[data-cms="hero.' + k + '"]').forEach(function (el) {
          var nextVal = String(data.hero[k]).trim();
          var curVal = (el.getAttribute("aria-label") || el.textContent || "").trim();
          if (curVal !== nextVal) {
            el.textContent = data.hero[k];
          }
        });
      });
    }

    if (data.compliance) {
      var c = data.compliance;
      if (c.aclNumber || c.licenseeName) {
        document.querySelectorAll('[data-cms="compliance.licence"]').forEach(function (el) {
          var parts = [];
          if (c.licenseeName) parts.push(c.licenseeName);
          if (c.abn) parts.push("ABN " + c.abn);
          if (c.aclNumber) parts.push("Australian Credit Licence #" + c.aclNumber);
          if (c.crnNumber) parts.push("Credit Representative #" + c.crnNumber);
          el.textContent = parts.join(" · ");
        });
      }
      if (c.afcaMemberNumber) {
        document.querySelectorAll('[data-cms="compliance.afca"]').forEach(function (el) {
          el.textContent = "AFCA Member #" + c.afcaMemberNumber + " · afca.org.au · 1800 931 678";
        });
      }
    }

    if (data.lenders && Array.isArray(data.lenders) && data.lenders.length) {
      var tierOf = function (name) {
        if (/CBA|Westpac|NAB|ANZ/i.test(name)) return "Major Bank";
        if (/Macquarie|ING|Suncorp|Bankwest|St\.George|Bank of Melbourne|ME Bank|Adelaide|AMP|BOQ|Bendigo|Great Southern|Heritage|MyState/i.test(name)) return "Retail Bank";
        if (/Panel/i.test(name)) return "Full Access";
        return "Specialist";
      };
      document.querySelectorAll("[data-lender-track]").forEach(function (track) {
        var chipHtml = function (name, dup) {
          return '<div class="tayo-lender-chip"' + (dup ? ' data-marquee-dup="1" aria-hidden="true"' : "") + '>' +
            '<span class="tayo-lender-name">' + escHtml(name) + '</span>' +
            '<span class="tayo-lender-tier">' + escHtml(tierOf(name)) + '</span></div>';
        };
        var items = data.lenders.filter(Boolean);
        track.innerHTML = items.map(function (n) { return chipHtml(n, false); }).join("") +
                          items.map(function (n) { return chipHtml(n, true); }).join("");
      });
    }

    if (TAYO.gaId) loadGA(TAYO.gaId);
  }

  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-track]");
    if (!el) return;
    tl(el.dataset.track, { label: (el.textContent || "").trim().slice(0, 40) });
  });

  window.addEventListener("message", function (e) {
    if (e.data && e.data.event === "calendly.event_scheduled") {
      tl("booking_completed", { provider: "calendly" });
    }
  });

  document.addEventListener("DOMContentLoaded", function () {
    captureAttribution();
    initVisualPolish();
    document.querySelectorAll('[data-calc="borrow"]').forEach(initBorrow);
    document.querySelectorAll('[data-calc="repay"]').forEach(initRepay);
    document.querySelectorAll('[data-calc="refi"]').forEach(initRefi);
    document.querySelectorAll('[data-calc="deposit"]').forEach(initDeposit);
    initAdvancedRepayment();
    initRefinanceComparison();
    document.querySelectorAll("[data-multistep]").forEach(initMultiStep);
    document.querySelectorAll("[data-report]").forEach(initReport);
    initThankYou();
    document.querySelectorAll('a[href^="tel:"]').forEach(function (a) { a.setAttribute("data-track", "phone_click"); });
    document.querySelectorAll('a[href*="wa.me"]').forEach(function (a) { a.setAttribute("data-track", "whatsapp_click"); });
    document.querySelectorAll('a[href^="mailto:"]').forEach(function (a) { a.setAttribute("data-track", "email_click"); });
    hydrateCMS();
  });
})();
