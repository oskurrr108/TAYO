/* TAYO Finance Brokers - branded floating assistant */
(function () {
  "use strict";

  if (window.__tayoChatLoaded) return;
  window.__tayoChatLoaded = true;

  var STORAGE_KEY = "tayo-chat-history-v1";
  var TEASER_KEY = "tayo-chat-teaser-v1";
  var MAX_STORED = 24;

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

  var config = Object.assign(
    {
      brand: "TAYO Finance Brokers",
      logo: "logo.webp",
      avatar: "media/6ZS06ETTV7ADYMGQ7IY5DXJOS.webp",
      brokerName: "Mohit Lal Pradhan",
      brokerRole: "Principal Broker · 30+ lenders",
      phone: "0497 777 704",
      phoneHref: "+61497777704",
      bookingUrl: "book-appointment/"
    },
    window.TAYO_CHAT_CONFIG || {}
  );

  config.logo = siteUrl(config.logo);
  config.avatar = siteUrl(config.avatar);
  config.bookingUrl = siteUrl(config.bookingUrl);

  var state = {
    open: false,
    busy: false,
    messages: [],
    teaserTimer: null,
    kb: null,
    kbFailed: false
  };

  var els = {};
  var lastFocused = null;

  var DEFAULT_SUGGESTIONS = [
    "How much can I borrow?",
    "First home buyer options",
    "Refinance my loan",
    "What does a broker cost?"
  ];

  var WELCOME = {
    ok: true,
    intent: "welcome",
    title: "",
    reply:
      "Hi! I'm the TAYO Finance Brokers assistant. Ask me anything about home loans, first-home buying, refinancing, business finance, our calculators, or booking time with Mohit.",
    actions: [
      { label: "Book an appointment", href: config.bookingUrl },
      { label: "Call " + config.phone, href: "tel:" + config.phoneHref }
    ],
    suggestions: DEFAULT_SUGGESTIONS.slice(0, 3)
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeHref(url) {
    var href = String(url || "").trim();
    if (!href || /^(javascript:|data:)/i.test(href) || /^\/\//.test(href)) return "#";
    if (href.charAt(0) === "#") return href;
    return siteUrl(href);
  }

  function toSiteUrl(url) {
    return siteUrl(url);
  }

  /*
   * Small curated layer for the questions the site promotes most often.
   * The full BM25 engine runs on the Node server; this keeps the static
   * GitHub Pages build answering the headline questions well too.
   */
  var STATIC_INTENTS = [
    {
      test: /^\s*(?:how much|how many)\b[^?]*\b(?:borrow|afford)\b|\bborrowing (?:capacity|power)\b|\bserviceability\b|^\s*can (?:i|we) borrow\b/i,
      title: "How much can I borrow?",
      reply:
        "How much you can borrow depends on your income, living expenses, existing debts and your deposit or equity. " +
        "Lenders test your income against expenses and the new repayment at a higher assessment rate, so the result is often lower than a simple income multiple suggests. " +
        "A borrowing capacity review gives you a realistic range before you start looking.",
      url: "/borrowing-capacity/",
      label: "Check borrowing capacity"
    },
    {
      test: /\brefinanc(?:e|ing)\b|\brefi\b/i,
      title: "Refinancing your loan",
      reply:
        "Refinancing replaces your current home loan with a new one, either with your existing lender or a different one. " +
        "It can lower your rate, reduce fees, access equity or simplify your loan structure. " +
        "Whether it is worthwhile depends on your current rate, break costs, application fees and how long you plan to keep the loan. " +
        "A loan health check is the quickest way to see if a refinance could save you money.",
      url: "/refinancing/",
      label: "Explore refinancing"
    },
    {
      test: /\blmi\b|lenders mortgage insurance|mortgage insurance/i,
      title: "What is Lenders Mortgage Insurance (LMI)?",
      reply:
        "LMI protects the lender, not you, when a borrower defaults and the loan is above the lender's LVR threshold, commonly above 80%. " +
        "It can be paid upfront or capitalised into the loan, and pricing varies between lenders. " +
        "Some professions and eligible first-home schemes may have LMI waived, so it is worth checking your options.",
      url: "/first-home-buyers/",
      label: "First home buyer guide"
    },
    {
      test: /\b(?:book|booking|appointment|schedule|contact|phone|email|hours|located|location|address)\b/i,
      title: "Book an appointment",
      reply:
        "You can book a complimentary appointment with Mohit online, or call 0497 777 704 during business hours " +
        "(Monday to Friday, 8:30 AM – 6:00 PM AEST). Appointments are available in person, by phone or video, " +
        "and after-hours times can be arranged by request.",
      url: "/book-appointment/",
      label: "Book an appointment"
    },
    {
      test: /\b(?:business|commercial)\b[^?]*\b(?:loan|finance|lending)\b|\b(?:business|commercial) loan\b/i,
      title: "Business and commercial finance",
      reply:
        "Business and commercial lending is assessed differently from home loans: lenders look at cash flow, financial statements, " +
        "ABN and GST history, and the purpose of the funds. Options include secured and unsecured business loans, commercial property loans, " +
        "equipment finance and asset finance. TAYO can match the right lender appetite to your scenario.",
      url: "/business-loans/",
      label: "Business loan options"
    }
  ];

  function staticIntentAnswer(text) {
    var query = String(text || "");
    for (var i = 0; i < STATIC_INTENTS.length; i++) {
      var intent = STATIC_INTENTS[i];
      if (!intent.test.test(query)) continue;
      return {
        ok: true,
        intent: "website",
        title: intent.title,
        reply: intent.reply,
        sources: [{ title: intent.label, url: intent.url }],
        actions: [
          { label: intent.label, href: intent.url },
          { label: "Book an appointment", href: config.bookingUrl },
          { label: "Call " + config.phone, href: "tel:" + config.phoneHref }
        ],
        suggestions: DEFAULT_SUGGESTIONS.slice(0, 3)
      };
    }
    return null;
  }

  var STATIC_STOP = {
    a: 1, an: 1, and: 1, are: 1, as: 1, at: 1, be: 1, by: 1, can: 1, do: 1,
    does: 1, for: 1, from: 1, how: 1, i: 1, in: 1, is: 1, it: 1, me: 1, my: 1,
    of: 1, on: 1, or: 1, our: 1, so: 1, that: 1, the: 1, their: 1, them: 1,
    this: 1, to: 1, was: 1, we: 1, were: 1, what: 1, when: 1, where: 1, which: 1,
    who: 1, why: 1, will: 1, with: 1, would: 1, you: 1, your: 1, about: 1,
    have: 1, has: 1, need: 1, get: 1, much: 1, many: 1
  };

  function staticTokens(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(function (token) { return token.length > 2 && !STATIC_STOP[token]; });
  }

  function trimReply(text, limit) {
    var value = String(text || "").replace(/\s+/g, " ").trim();
    if (value.length <= limit) return value;
    var cut = value.slice(0, limit);
    var end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
    return end > limit * 0.6 ? cut.slice(0, end + 1) : cut.trim() + "…";
  }

  function loadStaticKb() {
    if (state.kb) return Promise.resolve(state.kb);
    if (state.kbFailed) return Promise.reject(new Error("Knowledge base unavailable"));
    return fetch(SITE_ROOT + "data/chatbot-kb.json", { cache: "force-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("Knowledge base unavailable");
        return res.json();
      })
      .then(function (kb) {
        state.kb = kb;
        return kb;
      })
      .catch(function (err) {
        state.kbFailed = true;
        throw err;
      });
  }

  function staticAnswer(text) {
    var normalized = String(text || "").toLowerCase();
    if (/^(hi|hello|hey|hiya|good morning|good afternoon)\b/.test(normalized)) {
      return Promise.resolve({
        ok: true,
        intent: "greeting",
        title: "",
        reply: "Hi! Ask me about TAYO's home loans, first-home buying, refinancing, business finance, calculators or booking time with Mohit.",
        actions: [{ label: "Book an appointment", href: config.bookingUrl }, { label: "Call " + config.phone, href: "tel:" + config.phoneHref }],
        suggestions: DEFAULT_SUGGESTIONS.slice(0, 3)
      });
    }
    if (/^(thanks|thank you|cheers)\b/.test(normalized)) {
      return Promise.resolve({
        ok: true,
        intent: "thanks",
        title: "",
        reply: "You're welcome. Call " + config.phone + " or book a time with Mohit if you'd like to talk through your own situation.",
        actions: [{ label: "Book an appointment", href: config.bookingUrl }],
        suggestions: DEFAULT_SUGGESTIONS.slice(0, 3)
      });
    }

    var curated = staticIntentAnswer(text);
    if (curated) return Promise.resolve(curated);

    return loadStaticKb().then(function (kb) {
      var tokens = staticTokens(text);
      if (!tokens.length) throw new Error("No question");
      var chunks = kb.chunks || [];
      var best = null;
      var bestScore = 0;
      for (var i = 0; i < chunks.length; i++) {
        var chunk = chunks[i];
        var question = String(chunk.question || "").toLowerCase();
        var heading = String(chunk.heading || "").toLowerCase();
        var body = String(chunk.text || "").toLowerCase();
        var score = 0;
        for (var j = 0; j < tokens.length; j++) {
          var token = tokens[j];
          if (question.indexOf(token) !== -1) score += 7;
          if (heading.indexOf(token) !== -1) score += 4;
          if (body.indexOf(token) !== -1) score += 1;
        }
        if (chunk.kind === "faq" && /\b(what|how|can|do|does|should|when|where|why)\b/.test(normalized)) score += 0.5;
        if (score > bestScore) {
          bestScore = score;
          best = chunk;
        }
      }
      if (!best || bestScore < 2) throw new Error("No good answer found");
      var url = toSiteUrl(best.url);
      return {
        ok: true,
        intent: "website",
        title: best.question || best.heading || "From the TAYO website",
        reply: trimReply(best.text, 640),
        sources: [{ title: best.pageTitle || "TAYO Finance Brokers", url: url }],
        actions: [
          { label: "Read more", href: url },
          { label: "Book an appointment", href: config.bookingUrl },
          { label: "Call " + config.phone, href: "tel:" + config.phoneHref }
        ],
        suggestions: DEFAULT_SUGGESTIONS.slice(0, 3)
      };
    });
  }

  function icon(name) {
    if (name === "chat") {
      return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    if (name === "close") {
      return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';
    }
    if (name === "reset") {
      return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    if (name === "expand") {
      return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    if (name === "send") {
      return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    return "";
  }

  function buildWidget() {
    var root = document.createElement("div");
    root.className = "tayo-chat-root";
    root.innerHTML =
      '<div class="tayo-chat-teaser" hidden>' +
      '  <button type="button" class="tayo-chat-teaser-close" aria-label="Dismiss message">&times;</button>' +
      '  <div class="tayo-chat-teaser-kicker">' +
      '    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 6.2L21 10l-6.8 1.8L12 18l-2.2-6.2L3 10l6.8-1.8L12 2z"/></svg>' +
      "    " + escapeHtml(config.brand) +
      "  </div>" +
      '  <p class="tayo-chat-teaser-text">Hi! Ask me about home loans, refinancing, deposits or booking time with Mohit.</p>' +
      "</div>" +
      '<button type="button" class="tayo-chat-launcher" aria-expanded="false" aria-controls="tayo-chat-window" aria-label="Open the TAYO Finance Brokers assistant">' +
      '  <span class="tayo-chat-launcher-mark">' +
      '    <img src="' + escapeHtml(config.logo) + '" alt="" width="26" height="26" loading="lazy">' +
      '    <span class="tayo-chat-status-dot" aria-hidden="true"></span>' +
      "  </span>" +
      '  <span class="tayo-chat-launcher-text">' +
      '    <span class="tayo-chat-launcher-title">Ask TAYO</span>' +
      '    <span class="tayo-chat-launcher-sub">Finance concierge</span>' +
      "  </span>" +
      "</button>" +
      '<section class="tayo-chat-window" id="tayo-chat-window" role="dialog" aria-modal="false" aria-label="TAYO Finance Brokers assistant" hidden>' +
      '  <header class="tayo-chat-header">' +
      '    <div class="tayo-chat-brand">' +
      '      <span class="tayo-chat-logo-wrap"><img src="' + escapeHtml(config.logo) + '" alt="TAYO Finance Brokers"></span>' +
      '      <span class="tayo-chat-brand-meta">' +
      '        <span class="tayo-chat-brand-title">' + escapeHtml(config.brand) + "</span>" +
      '        <span class="tayo-chat-brand-sub"><i aria-hidden="true"></i>Online · Website assistant</span>' +
      "      </span>" +
      "    </div>" +
      '    <div class="tayo-chat-controls">' +
      '      <button type="button" class="tayo-chat-icon-btn" data-chat-reset title="Start a new chat" aria-label="Start a new chat">' + icon("reset") + "</button>" +
      '      <button type="button" class="tayo-chat-icon-btn tayo-chat-expand-btn" data-chat-expand title="Expand chat" aria-label="Expand chat" aria-pressed="false">' + icon("expand") + "</button>" +
      '      <button type="button" class="tayo-chat-icon-btn" data-chat-close title="Close chat" aria-label="Close chat">' + icon("close") + "</button>" +
      "    </div>" +
      "  </header>" +
      '  <div class="tayo-chat-broker-bar">' +
      '    <div class="tayo-chat-broker-info">' +
      '      <img class="tayo-chat-broker-avatar" src="' + escapeHtml(config.avatar) + '" alt="' + escapeHtml(config.brokerName) + '">' +
      "      <div>" +
      '        <div class="tayo-chat-broker-name">' + escapeHtml(config.brokerName) + "</div>" +
      '        <div class="tayo-chat-broker-badge">' + escapeHtml(config.brokerRole) + "</div>" +
      "      </div>" +
      "    </div>" +
      '    <div class="tayo-chat-broker-actions">' +
      '      <a class="tayo-chat-pill-link" href="tel:' + escapeHtml(config.phoneHref) + '">Call</a>' +
      '      <a class="tayo-chat-pill-link is-solid" href="' + escapeHtml(config.bookingUrl) + '">Book</a>' +
      "    </div>" +
      "  </div>" +
      '  <div class="tayo-chat-messages" role="log" aria-live="polite" aria-relevant="additions"></div>' +
      '  <div class="tayo-chat-footer">' +
      '    <form class="tayo-chat-composer" novalidate>' +
      '      <div class="tayo-chat-input-box">' +
      '        <textarea class="tayo-chat-input" rows="1" maxlength="600" placeholder="Ask about loans, rates, deposits…" aria-label="Type your question"></textarea>' +
      '        <button type="submit" class="tayo-chat-send" aria-label="Send question" disabled>' + icon("send") + "</button>" +
      "      </div>" +
      "    </form>" +
      '    <div class="tayo-chat-disclaimer">Answers are based on TAYO website content · Please confirm important details with the team.</div>' +
      "  </div>" +
      "</section>";

    document.body.appendChild(root);

    els.root = root;
    els.teaser = root.querySelector(".tayo-chat-teaser");
    els.teaserClose = root.querySelector(".tayo-chat-teaser-close");
    els.launcher = root.querySelector(".tayo-chat-launcher");
    els.window = root.querySelector(".tayo-chat-window");
    els.messages = root.querySelector(".tayo-chat-messages");
    els.form = root.querySelector(".tayo-chat-composer");
    els.input = root.querySelector(".tayo-chat-input");
    els.send = root.querySelector(".tayo-chat-send");
    els.close = root.querySelector("[data-chat-close]");
    els.reset = root.querySelector("[data-chat-reset]");
    els.expand = root.querySelector("[data-chat-expand]");
  }

  function loadStoredMessages() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(function (item) {
          return item && (item.role === "user" || item.role === "bot");
        })
        .slice(-MAX_STORED);
    } catch (err) {
      return [];
    }
  }

  function persist() {
    try {
      var trimmed = state.messages.slice(-MAX_STORED).map(function (item) {
        if (item.role === "user") return { role: "user", text: item.text };
        return { role: "bot", data: item.data };
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch (err) {
      /* storage may be unavailable */
    }
  }

  function scrollToBottom() {
    if (!els.messages) return;
    els.messages.scrollTop = els.messages.scrollHeight;
  }

  function appendInlineText(target, text) {
    var parts = String(text || "").split(/(\*\*[^*]+\*\*)/g);
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      if (/^\*\*[\s\S]+\*\*$/.test(part)) {
        var strong = document.createElement("strong");
        strong.textContent = part.slice(2, -2);
        target.appendChild(strong);
      } else {
        target.appendChild(document.createTextNode(part));
      }
    }
  }

  function renderRichText(container, text) {
    var lines = String(text || "").split(/\n+/);
    var list = null;
    lines.forEach(function (line) {
      var trimmed = line.trim();
      if (!trimmed) return;
      if (/^[•\-]\s+/.test(trimmed)) {
        if (!list) {
          list = document.createElement("ul");
          container.appendChild(list);
        }
        var li = document.createElement("li");
        appendInlineText(li, trimmed.replace(/^[•\-]\s+/, ""));
        list.appendChild(li);
      } else {
        list = null;
        var p = document.createElement("p");
        appendInlineText(p, trimmed);
        container.appendChild(p);
      }
    });
  }

  function paintMessage(item, animate) {
    var msg = document.createElement("div");
    msg.className = "tayo-chat-msg " + (item.role === "user" ? "is-user" : "is-bot");
    if (animate === false) msg.style.animation = "none";

    if (item.role === "user") {
      var userBubble = document.createElement("div");
      userBubble.className = "tayo-chat-bubble";
      userBubble.textContent = item.text;
      msg.appendChild(userBubble);
      els.messages.appendChild(msg);
      return msg;
    }

    var data = item.data || {};
    var bubble = document.createElement("div");
    bubble.className = "tayo-chat-bubble";

    if (data.title) {
      var heading = document.createElement("h4");
      heading.className = "tayo-chat-answer-title";
      heading.textContent = data.title;
      bubble.appendChild(heading);
    }

    renderRichText(bubble, data.reply || data.error || "");

    if (Array.isArray(data.actions) && data.actions.length) {
      var actions = document.createElement("div");
      actions.className = "tayo-chat-actions";
      data.actions.slice(0, 3).forEach(function (action) {
        if (!action || !action.label) return;
        var link = document.createElement("a");
        link.className = "tayo-chat-action";
        link.href = safeHref(action.href);
        link.textContent = action.label;
        if (/^https?:/i.test(link.href)) {
          link.target = "_blank";
          link.rel = "noopener";
        }
        actions.appendChild(link);
      });
      bubble.appendChild(actions);
    }

    if (Array.isArray(data.sources) && data.sources.length) {
      var sources = document.createElement("div");
      sources.className = "tayo-chat-sources";
      var seen = {};
      data.sources.slice(0, 3).forEach(function (source) {
        if (!source || !source.url || seen[source.url]) return;
        seen[source.url] = true;
        var chip = document.createElement("a");
        chip.className = "tayo-chat-source-chip";
        chip.href = safeHref(source.url);
        chip.textContent = source.title || "Read more";
        chip.title = source.title || "Read more on the TAYO website";
        sources.appendChild(chip);
      });
      if (sources.childNodes.length) bubble.appendChild(sources);
    }

    msg.appendChild(bubble);

    if (Array.isArray(data.suggestions) && data.suggestions.length) {
      var row = document.createElement("div");
      row.className = "tayo-chat-suggestions";
      data.suggestions.slice(0, 3).forEach(function (suggestion) {
        if (!suggestion) return;
        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "tayo-chat-chip";
        chip.setAttribute("data-suggest", suggestion);
        chip.textContent = suggestion;
        row.appendChild(chip);
      });
      if (row.childNodes.length) msg.appendChild(row);
    }

    els.messages.appendChild(msg);
    return msg;
  }

  function showTyping() {
    var typing = document.createElement("div");
    typing.className = "tayo-chat-msg is-bot";
    typing.setAttribute("data-typing", "true");
    typing.innerHTML = '<div class="tayo-chat-typing" aria-label="Assistant is typing"><span></span><span></span><span></span></div>';
    els.messages.appendChild(typing);
    scrollToBottom();
    return typing;
  }

  function addUserMessage(text, persistIt) {
    var item = { role: "user", text: text };
    state.messages.push(item);
    paintMessage(item);
    if (persistIt !== false) persist();
    scrollToBottom();
  }

  function addBotMessage(data, persistIt, animate) {
    var item = { role: "bot", data: data };
    state.messages.push(item);
    paintMessage(item, animate);
    if (persistIt !== false) persist();
    scrollToBottom();
  }

  function setBusy(busy) {
    state.busy = busy;
    if (els.send) els.send.disabled = busy || !els.input.value.trim();
    if (els.input) els.input.setAttribute("aria-busy", busy ? "true" : "false");
  }

  function autoSizeInput() {
    if (!els.input) return;
    els.input.style.height = "auto";
    els.input.style.height = Math.min(els.input.scrollHeight, 92) + "px";
  }

  function requestAnswer(text) {
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 15000) : null;
    return fetch(SITE_ROOT + "tayo-api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, page: window.location.pathname }),
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          return { res: res, data: data };
        });
      })
      .then(function (out) {
        if (timer) clearTimeout(timer);
        if (!out.res.ok || out.data.ok === false) {
          var message = out.data.error || "I couldn't reach the assistant just now.";
          throw new Error(message);
        }
        return out.data;
      })
      .catch(function (err) {
        if (timer) clearTimeout(timer);
        if (err && err.name === "AbortError") {
          throw new Error("That took a little too long. Please try again, or call the team on " + config.phone + ".");
        }
        throw err;
      });
  }

  function sendMessage(rawText) {
    var text = String(rawText || "").trim();
    if (!text || state.busy) return;
    hideTeaser();
    addUserMessage(text);
    els.input.value = "";
    autoSizeInput();
    setBusy(true);
    var typing = showTyping();

    requestAnswer(text)
      .then(function (data) {
        typing.remove();
        addBotMessage(data);
        setBusy(false);
        els.input.focus();
      })
      .catch(function (err) {
        typing.remove();
        return staticAnswer(text).then(function (data) {
          addBotMessage(data);
          setBusy(false);
          els.input.focus();
        }).catch(function () {
          var detail = err && err.message ? err.message : "";
          if (!detail || /failed to fetch|networkerror|load failed|fetch failed/i.test(detail)) {
            detail = "I couldn't reach the assistant just now.";
          }
          addBotMessage({
            ok: true,
            intent: "error",
            title: "",
            reply:
              detail +
              " You can call the TAYO team on " + config.phone + " or book an appointment online.",
            actions: [
              { label: "Book an appointment", href: config.bookingUrl },
              { label: "Call " + config.phone, href: "tel:" + config.phoneHref }
            ],
            suggestions: DEFAULT_SUGGESTIONS.slice(0, 3)
          });
          setBusy(false);
          els.input.focus();
        });
      });
  }

  function buildLeadForm() {
    var wrap = document.createElement("form");
    wrap.className = "tayo-chat-form";
    wrap.setAttribute("novalidate", "");
    wrap.innerHTML =
      '<div class="tayo-chat-form-row">' +
      '  <div><label for="tcLeadName">Name</label><input id="tcLeadName" name="name" type="text" autocomplete="name" maxlength="120" placeholder="Your name"></div>' +
      '  <div><label for="tcLeadPhone">Phone</label><input id="tcLeadPhone" name="phone" type="tel" autocomplete="tel" maxlength="40" placeholder="04xx xxx xxx"></div>' +
      "</div>" +
      '<div><label for="tcLeadEmail">Email</label><input id="tcLeadEmail" name="email" type="email" autocomplete="email" maxlength="160" placeholder="you@example.com"></div>' +
      '<div><label for="tcLeadMessage">What would you like help with?</label><textarea id="tcLeadMessage" name="message" rows="2" maxlength="600" placeholder="Optional — e.g. refinancing an investment loan"></textarea></div>' +
      '<label class="tayo-chat-form-consent"><input type="checkbox" name="consent" required> I agree to be contacted about my enquiry and accept the <a href="' + siteUrl("privacy-policy/") + '" target="_blank" rel="noopener">privacy policy</a>.</label>' +
      '<p class="tayo-chat-form-err" hidden></p>' +
      '<button type="submit" class="tayo-chat-form-submit">Request a callback</button>';

    wrap.addEventListener("submit", function (event) {
      event.preventDefault();
      var name = wrap.querySelector('[name="name"]').value.trim();
      var phone = wrap.querySelector('[name="phone"]').value.trim();
      var email = wrap.querySelector('[name="email"]').value.trim();
      var message = wrap.querySelector('[name="message"]').value.trim();
      var consent = wrap.querySelector('[name="consent"]').checked;
      var errorEl = wrap.querySelector(".tayo-chat-form-err");
      var submit = wrap.querySelector(".tayo-chat-form-submit");

      function fail(text) {
        errorEl.textContent = text;
        errorEl.hidden = false;
      }

      errorEl.hidden = true;
      if (!name) return fail("Please add your name.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Please add a valid email address.");
      if (!consent) return fail("Please tick the consent box so we can contact you.");

      submit.disabled = true;
      submit.textContent = "Sending…";

      fetch(SITE_ROOT + "tayo-api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name,
          email: email,
          phone: phone,
          message: message || "Chatbot callback request",
          service: "Chatbot enquiry",
          source: "chatbot",
          extra: { page: window.location.pathname }
        })
      })
        .then(function (res) { return res.json().catch(function () { return {}; }); })
        .then(function (data) {
          if (!data || data.ok !== true) throw new Error(data && data.error ? data.error : "Could not send your details.");
          var success = document.createElement("div");
          success.className = "tayo-chat-form-success";
          success.textContent = "Thanks, " + name + "! Your details are with the TAYO team — they'll be in touch during business hours.";
          wrap.replaceWith(success);
          scrollToBottom();
        })
        .catch(function (err) {
          submit.disabled = false;
          submit.textContent = "Request a callback";
          fail(err && err.message ? err.message : "Something went wrong. Please call " + config.phone + ".");
        });
    });

    return wrap;
  }

  function openLeadForm() {
    var msg = document.createElement("div");
    msg.className = "tayo-chat-msg is-bot";
    var bubble = document.createElement("div");
    bubble.className = "tayo-chat-bubble";
    var heading = document.createElement("h4");
    heading.className = "tayo-chat-answer-title";
    heading.textContent = "Request a callback";
    bubble.appendChild(heading);
    var p = document.createElement("p");
    p.textContent = "Leave your details and the TAYO team will call you back during business hours. No obligation.";
    bubble.appendChild(p);
    bubble.appendChild(buildLeadForm());
    msg.appendChild(bubble);
    els.messages.appendChild(msg);
    scrollToBottom();
    var firstInput = msg.querySelector("input");
    if (firstInput) firstInput.focus();
  }

  function syncMobileOffset() {
    if (!els.root) return;
    var bar = document.querySelector(".mob-bar");
    if (!bar || !window.matchMedia("(max-width: 767px)").matches) {
      els.root.style.bottom = "";
      return;
    }
    var rect = bar.getBoundingClientRect();
    els.root.style.bottom = rect.height > 0 ? Math.round(rect.height + 16) + "px" : "";
  }

  function showTeaser() {
    if (state.open || !els.teaser) return;
    try {
      if (localStorage.getItem(TEASER_KEY) === "dismissed") return;
    } catch (err) {
      /* ignore */
    }
    els.teaser.hidden = false;
  }

  function hideTeaser(remember) {
    if (!els.teaser) return;
    els.teaser.hidden = true;
    if (remember) {
      try {
        localStorage.setItem(TEASER_KEY, "dismissed");
      } catch (err) {
        /* ignore */
      }
    }
  }

  function openChat() {
    if (state.open) return;
    state.open = true;
    lastFocused = document.activeElement;
    hideTeaser();
    if (state.teaserTimer) clearTimeout(state.teaserTimer);
    els.window.hidden = false;
    els.launcher.classList.add("is-open");
    els.launcher.setAttribute("aria-expanded", "true");
    document.documentElement.classList.add("tayo-chat-open");
    scrollToBottom();
    window.setTimeout(function () { els.input.focus(); }, 80);
  }

  function closeChat() {
    if (!state.open) return;
    state.open = false;
    els.window.hidden = true;
    els.launcher.classList.remove("is-open");
    els.launcher.setAttribute("aria-expanded", "false");
    document.documentElement.classList.remove("tayo-chat-open");
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
    else els.launcher.focus();
  }

  function resetChat() {
    state.messages = [];
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      /* ignore */
    }
    els.messages.innerHTML = "";
    addBotMessage(WELCOME, false);
    els.input.value = "";
    autoSizeInput();
    setBusy(false);
    els.input.focus();
  }

  function bindEvents() {
    els.launcher.addEventListener("click", openChat);
    els.close.addEventListener("click", closeChat);
    els.reset.addEventListener("click", resetChat);
    els.expand.addEventListener("click", function () {
      var expanded = els.window.classList.toggle("is-expanded");
      els.expand.setAttribute("aria-pressed", expanded ? "true" : "false");
      els.expand.title = expanded ? "Restore chat size" : "Expand chat";
      els.expand.setAttribute("aria-label", expanded ? "Restore chat size" : "Expand chat");
    });

    els.teaser.addEventListener("click", function (event) {
      if (event.target.closest(".tayo-chat-teaser-close")) return;
      openChat();
    });
    els.teaserClose.addEventListener("click", function (event) {
      event.stopPropagation();
      hideTeaser(true);
    });

    els.form.addEventListener("submit", function (event) {
      event.preventDefault();
      sendMessage(els.input.value);
    });

    els.input.addEventListener("input", function () {
      autoSizeInput();
      els.send.disabled = state.busy || !els.input.value.trim();
    });

    els.input.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage(els.input.value);
      }
    });

    els.messages.addEventListener("click", function (event) {
      var suggestion = event.target.closest("[data-suggest]");
      if (suggestion) {
        var text = suggestion.getAttribute("data-suggest");
        if (/^request a callback$/i.test(text)) openLeadForm();
        else sendMessage(text);
        return;
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && state.open) closeChat();
    });
  }

  function restoreOrWelcome() {
    var stored = loadStoredMessages();
    if (!stored.length) {
      addBotMessage(WELCOME, false, false);
      return;
    }
    stored.forEach(function (item) {
      state.messages.push(item);
      paintMessage(item, false);
    });
    scrollToBottom();
  }

  function init() {
    buildWidget();
    bindEvents();
    syncMobileOffset();
    window.addEventListener("resize", syncMobileOffset);
    window.addEventListener("orientationchange", syncMobileOffset);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncMobileOffset).catch(function () {});
    }
    restoreOrWelcome();
    state.teaserTimer = window.setTimeout(showTeaser, 5200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.TayoChat = {
    open: openChat,
    close: closeChat,
    reset: resetChat,
    ask: function (question) {
      openChat();
      sendMessage(question);
    }
  };
})();
