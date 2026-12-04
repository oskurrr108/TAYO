#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SITE_CONTENT_PATH = path.join(ROOT, "data", "site-content.json");
const OUTPUT_PATH = path.join(ROOT, "data", "chatbot-kb.json");

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "been", "being", "but", "by",
  "can", "could", "did", "do", "does", "doing", "done", "for", "from", "had",
  "has", "have", "having", "he", "her", "here", "hers", "him", "his", "how",
  "i", "if", "in", "into", "is", "it", "its", "itself", "just", "me", "more",
  "most", "my", "no", "not", "now", "of", "on", "only", "or", "other", "our",
  "ours", "out", "over", "own", "same", "she", "should", "so", "some", "such",
  "than", "that", "the", "their", "theirs", "them", "then", "there", "these",
  "they", "this", "those", "through", "to", "too", "under", "up", "very",
  "was", "we", "were", "what", "when", "where", "which", "while", "who",
  "whom", "why", "will", "with", "would", "you", "your", "yours", "also",
  "about", "across", "may", "might", "much", "many", "often", "still", "even",
  "well", "way", "whether", "make", "made", "take", "get", "help", "find"
]);

function decodeEntities(str) {
  if (!str) return "";
  const named = {
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&apos;": "'",
    "&#x27;": "'",
    "&#39;": "'",
    "&rsquo;": "'",
    "&lsquo;": "'",
    "&ldquo;": '"',
    "&rdquo;": '"',
    "&ndash;": "-",
    "&mdash;": "-",
    "&nbsp;": " ",
    "&middot;": "·",
    "&bull;": "•",
    "&rarr;": "->",
    "&larr;": "<-"
  };
  let out = String(str);
  for (const [k, v] of Object.entries(named)) {
    out = out.split(k).join(v);
  }
  out = out.replace(/&#(\d+);/g, (_, dec) => {
    const code = parseInt(dec, 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : "";
  });
  out = out.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
    const code = parseInt(hex, 16);
    return Number.isFinite(code) ? String.fromCodePoint(code) : "";
  });
  return out;
}

function stripTags(html) {
  return decodeEntities(
    String(html || "")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\u00a0/g, " ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeToken(tok) {
  let t = tok.toLowerCase().replace(/^'+|'+$/g, "");
  if (t.length <= 2) return t;
  if (t.endsWith("ies") && t.length > 4) return t.slice(0, -3) + "y";
  if (t.endsWith("ing") && t.length > 5) return t.slice(0, -3);
  if (t.endsWith("ed") && t.length > 4) return t.slice(0, -2);
  if (t.endsWith("s") && !t.endsWith("ss") && !t.endsWith("us") && t.length > 3) return t.slice(0, -1);
  return t;
}

function tokenize(text) {
  const cleaned = String(text || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[%]/g, " percent ")
    .replace(/[^a-z0-9$]+/g, " ")
    .trim();
  if (!cleaned) return [];
  const raw = cleaned.split(/\s+/);
  const tokens = [];
  for (const w of raw) {
    const cleanW = w.replace(/^\$/, "");
    if (!cleanW || STOPWORDS.has(cleanW)) continue;
    if (cleanW.length === 1 && !/^\d$/.test(cleanW)) continue;
    tokens.push(cleanW);
    const norm = normalizeToken(cleanW);
    if (norm && norm !== cleanW && !STOPWORDS.has(norm)) {
      tokens.push(norm);
    }
  }
  return tokens;
}

function extractBigrams(text) {
  const cleaned = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (!cleaned) return [];
  const words = cleaned.split(/\s+/).filter((w) => w.length > 1 && !STOPWORDS.has(w));
  const out = [];
  for (let i = 0; i < words.length - 1; i++) {
    out.push(words[i] + "_" + words[i + 1]);
  }
  return out;
}

function walkHtmlFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if ([".git", "node_modules", "media", "assets", "data", "scripts"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkHtmlFiles(full));
    } else if (entry.name.endsWith(".html")) {
      results.push(full);
    }
  }
  return results.sort();
}

function urlFromFilePath(filePath) {
  const rel = path.relative(ROOT, filePath).replace(/\\/g, "/");
  if (rel === "index.html") return "/";
  return "/" + rel.replace(/index\.html$/, "");
}

function classifyPage(url) {
  if (url === "/") return "home";
  if (url.startsWith("/blog/") && url !== "/blog/") return "blog";
  if (url === "/blog/") return "blog-index";
  if (["/home-loans/", "/investment-loans/", "/refinancing/", "/car-loans/", "/personal-loans/", "/construction-loans/", "/first-home-buyers/"].includes(url)) {
    return "residential";
  }
  if (["/asset-finance/", "/business-loans/", "/commercial-loans/", "/equipment-finance/"].includes(url)) {
    return "commercial";
  }
  if (url.endsWith("-mortgage-broker/")) return "location";
  if (["/borrowing-capacity/", "/calculators/", "/mortgage-repayment-calculator/", "/loan-health-check/", "/fixed-rate-expiry/", "/free-property-report/", "/refer-a-friend/", "/book-appointment/", "/thank-you/"].includes(url)) {
    return "tool";
  }
  if (["/about-us/", "/mohit-lal-pradhan/"].includes(url)) return "about";
  return "legal";
}

function isBoilerplateParagraph(text) {
  if (!text) return true;
  if (text.length < 18) return true;
  if (/^(A little About Us|How we can help|Our Lending Process|Talk to our team Today|Ready to Take the First Step\??|Terms of Use|Your Voice Matters)$/i.test(text)) {
    return true;
  }
  if (/^(Tracy Kennedy|Isha Karki|Marrisa Phoan)$/i.test(text)) return true;
  if (/We have just re financed our home loan with the home loan Experts|Good work kusum ghale|We found Mohit, Nistha and Trisha through friends/i.test(text)) {
    return true;
  }
  if (/Book a chat with a Finance & Mortgage Broker at TAYO Finance Brokers today/i.test(text)) {
    return true;
  }
  return false;
}

function parseHomepage(html, url) {
  const chunks = [];
  const main = (html.match(/<main[^>]*>([\s\S]*?)<\/main>/i) || ["", html])[1];

  // Why Choose Us intro & pillars
  const whyBody = (main.match(/class="fre-why-body">([\s\S]*?)<\/p>/i) || [])[1];
  if (whyBody) {
    chunks.push({
      kind: "section",
      url,
      pageTitle: "TAYO Finance Brokers",
      category: "home",
      heading: "Why Choose TAYO Finance Brokers",
      text: stripTags(whyBody)
    });
  }

  // Pillars 01, 02, 03
  for (const m of main.matchAll(/<li class="fre-step-item"[^>]*>[\s\S]*?<h3>([\s\S]*?)<\/h3>[\s\S]*?<p>([\s\S]*?)<\/p>/gi)) {
    chunks.push({
      kind: "section",
      url,
      pageTitle: "TAYO Finance Brokers",
      category: "home",
      heading: "Why Choose Us — " + stripTags(m[1]),
      text: stripTags(m[2])
    });
  }

  // About Us paragraphs on homepage
  const aboutBlock = (main.match(/class="fre-about-prose">([\s\S]*?)<\/div>/i) || [])[1];
  if (aboutBlock) {
    const aboutParas = [...aboutBlock.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => stripTags(m[1])).filter(Boolean);
    if (aboutParas.length) {
      chunks.push({
        kind: "section",
        url,
        pageTitle: "TAYO Finance Brokers",
        category: "about",
        heading: "About TAYO Finance Brokers & Founder Mohit Lal Pradhan",
        text: aboutParas.join(" ")
      });
    }
  }

  // Service overview rows & cards
  const servicesText = [];
  for (const m of main.matchAll(/class="fre-service-text">([\s\S]*?)<\/div>[\s\S]*?class="fre-service-word"><span>([\s\S]*?)<\/span>/gi)) {
    servicesText.push(stripTags(m[2]) + ": " + stripTags(m[1]));
  }
  for (const m of main.matchAll(/class="fre-fcard-title">([\s\S]*?)<\/h3>[\s\S]*?class="fre-fcard-text">([\s\S]*?)<\/div>/gi)) {
    servicesText.push(stripTags(m[1]) + ": " + stripTags(m[2]));
  }
  if (servicesText.length) {
    chunks.push({
      kind: "section",
      url,
      pageTitle: "TAYO Finance Brokers Services",
      category: "home",
      heading: "Overview of TAYO Finance Brokers Services",
      text: servicesText.join(" ")
    });
  }

  // Homepage 10 FAQ accordion items
  for (const m of main.matchAll(/<details class="fre-faq-item">\s*<summary>([\s\S]*?)<\/summary>\s*<div class="fre-faq-ans">([\s\S]*?)<\/div>\s*<\/details>/gi)) {
    const q = stripTags(m[1]);
    const a = stripTags(m[2]);
    if (q && a) {
      chunks.push({
        kind: "faq",
        url,
        pageTitle: "Frequently Asked Questions",
        category: "home",
        heading: q,
        question: q,
        text: a
      });
    }
  }

  return chunks;
}

function parseBlogArticle(html, url, pageTitle, description) {
  const chunks = [];
  const start = html.indexOf('<div class="container sub-prose">');
  const end = html.indexOf("<h4>Other Articles from TAYO");
  const prose = start >= 0 ? html.slice(start, end > start ? end : html.indexOf("</main>")) : "";

  const metaLine = (prose.match(/<p>(\d{1,2}(?:st|nd|rd|th)\s+[A-Za-z]+\s+\d{4}\s*\|\s*[^<]+)<\/p>/i) || [])[1] || "";
  const tocHeadings = [...prose.matchAll(/<a class="article-breadcrumb"[^>]*>([\s\S]*?)<\/a>/gi)]
    .map((m) => stripTags(m[1]))
    .filter((h) => !/^Ready to get started\??$/i.test(h) && !/^Frequently Asked Questions$/i.test(h));

  // Extract paragraphs cleanly excluding breadcrumb links and metadata lines
  const ps = [];
  for (const m of prose.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    if (m[0].includes("article-breadcrumb")) continue;
    const txt = stripTags(m[1]);
    if (!txt) continue;
    if (txt === metaLine) continue;
    if (/^(Home Loans|Commercial Loans|First Home Buyers|Investment Loans|Business Loans|Equipment Finance|Car Loans|Construction Loans)$/i.test(txt)) continue;
    if (isBoilerplateParagraph(txt)) continue;
    ps.push(txt);
  }

  // Detect tail FAQs (question <p> ending in ? paired with answer <p>)
  const faqPairs = [];
  let bodyEndIdx = ps.length;
  for (let i = ps.length - 2; i >= 0; i -= 2) {
    const q = ps[i];
    const a = ps[i + 1];
    if (q && a && q.endsWith("?") && q.length < 200 && !a.endsWith("?")) {
      faqPairs.unshift({ q, a });
      bodyEndIdx = i;
    } else {
      break;
    }
  }

  // Body paragraphs (before FAQs)
  const bodyParas = ps.slice(0, bodyEndIdx).filter((p) => !/^Call one of our team or book an appointment/i.test(p));

  // Add article summary + topic map chunk
  const deck = stripTags((prose.match(/<h2>([\s\S]*?)<\/h2>/i) || [])[1] || "");
  chunks.push({
    kind: "article",
    url,
    pageTitle,
    category: "blog",
    heading: pageTitle + " — Overview",
    text: [deck || description, tocHeadings.length ? "Topics covered: " + tocHeadings.join("; ") + "." : "", bodyParas.slice(0, 2).join(" ")].filter(Boolean).join(" ")
  });

  // Group remaining body paragraphs into clean ~750-950 char chunks associated with TOC topics
  let buf = [];
  let bufLen = 0;
  let partIdx = 1;
  for (let i = 0; i < bodyParas.length; i++) {
    const p = bodyParas[i];
    buf.push(p);
    bufLen += p.length;
    if (bufLen >= 720 || i === bodyParas.length - 1) {
      const approxTopic = tocHeadings[Math.min(tocHeadings.length - 1, Math.floor(((i / Math.max(1, bodyParas.length)) * tocHeadings.length)))] || pageTitle;
      chunks.push({
        kind: "article",
        url,
        pageTitle,
        category: "blog",
        heading: approxTopic ? `${pageTitle}: ${approxTopic}` : `${pageTitle} (Part ${partIdx})`,
        text: buf.join(" ")
      });
      buf = [];
      bufLen = 0;
      partIdx++;
    }
  }

  // Add individual FAQ chunks
  for (const pair of faqPairs) {
    chunks.push({
      kind: "faq",
      url,
      pageTitle,
      category: "blog",
      heading: pair.q,
      question: pair.q,
      text: pair.a
    });
  }

  return chunks;
}

function parseStandardPage(html, url, pageTitle, description, category, seenCanonical) {
  const chunks = [];
  const main = (html.match(/<main[^>]*>([\s\S]*?)<\/main>/i) || ["", html])[1];

  // Strip multistep form, calculators widget labels, and repeated footer/testimonials
  let prose = main;
  const subBodyIdx = prose.indexOf('<div class="container sub-prose">');
  if (subBodyIdx >= 0) {
    prose = prose.slice(subBodyIdx);
  }
  const funnelIdx = prose.indexOf('<div class="ms" data-multistep');
  if (funnelIdx >= 0) prose = prose.slice(0, funnelIdx);
  const calcIdx = prose.indexOf('<div class="calc"');
  if (calcIdx >= 0 && url !== "/calculators/" && url !== "/mortgage-repayment-calculator/") {
    // Keep text after the calculator block
    const afterCalc = prose.indexOf("<figure", calcIdx);
    const afterH2 = prose.indexOf("<h2", calcIdx + 500);
    const cutStart = calcIdx;
    const resumeIdx = [afterCalc, afterH2].filter((idx) => idx > cutStart).sort((a, b) => a - b)[0];
    if (resumeIdx) {
      prose = prose.slice(0, cutStart) + prose.slice(resumeIdx);
    }
  }

  // Cut off repeated "A little About Us / <h2>About Us</h2> / Testimonials" block on service/location/tool pages
  // (keep it on /about-us/ and /mohit-lal-pradhan/, and do not cut /privacy-policy/ eyebrow!)
  if (!["/about-us/", "/mohit-lal-pradhan/"].includes(url)) {
    const aboutMatch = prose.match(/<p>A little About Us<\/p>\s*<h2>About Us<\/h2>/i);
    if (aboutMatch && typeof aboutMatch.index === "number") {
      prose = prose.slice(0, aboutMatch.index);
    }
  }

  // Handle "Our Lending Process / How It Works" — index once canonically on /home-loans/
  const stepsMarker = prose.indexOf("<p>Our Lending Process</p>");
  if (stepsMarker >= 0) {
    const beforeSteps = prose.slice(0, stepsMarker);
    const afterStepsSection = prose.slice(stepsMarker);
    if (!seenCanonical.has("lending-process")) {
      seenCanonical.add("lending-process");
      const stepMatches = [...afterStepsSection.matchAll(/<p><strong>(Step \d+:[^<]+)<\/strong><br>\s*([\s\S]*?)<\/p>/gi)];
      if (stepMatches.length) {
        const stepsText = stepMatches.map((m) => `${stripTags(m[1])} — ${stripTags(m[2])}`).join(" ");
        chunks.push({
          kind: "process",
          url: "/home-loans/",
          pageTitle: "TAYO 7-Step Lending Process",
          category: "process",
          heading: "How It Works: TAYO 7-Step Lending Process",
          text: stepsText
        });
      }
    }
    prose = beforeSteps;
  }

  // Tokenize headings (h2, h3, h4, <p><strong>Heading</strong></p>) and paragraphs
  const blocks = [];
  const blockRe = /<(h2|h3|h4|p|li)[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = blockRe.exec(prose)) !== null) {
    const tag = m[1].toLowerCase();
    const rawInner = m[2];
    const clean = stripTags(rawInner);
    if (!clean || isBoilerplateParagraph(clean)) continue;
    if (/^Step \d+:/i.test(clean)) continue;

    // Detect <p><strong>Section Heading</strong></p>
    const isBoldSubhead =
      tag === "p" &&
      /^<strong>[\s\S]+<\/strong>$/i.test(rawInner.trim()) &&
      clean.length < 110 &&
      !clean.endsWith(".");

    if (tag === "h2" || tag === "h3" || tag === "h4" || isBoldSubhead) {
      blocks.push({ type: "heading", text: clean });
    } else {
      blocks.push({ type: "para", text: clean });
    }
  }

  let currentHeading = pageTitle;
  let paraBuf = [];
  let paraLen = 0;

  function flushSection() {
    if (!paraBuf.length) return;
    const text = paraBuf.join(" ").trim();
    if (text.length >= 30) {
      chunks.push({
        kind: category === "legal" ? "legal" : "section",
        url,
        pageTitle,
        category,
        heading: currentHeading,
        text
      });
    }
    paraBuf = [];
    paraLen = 0;
  }

  for (const b of blocks) {
    if (b.type === "heading") {
      if (paraBuf.length) {
        flushSection();
      }
      currentHeading = b.text;
    } else {
      paraBuf.push(b.text);
      paraLen += b.text.length;
      if (paraLen >= 850) {
        flushSection();
      }
    }
  }
  flushSection();

  // Always ensure at least a summary chunk exists for tool/directory pages
  if (!chunks.length && description) {
    chunks.push({
      kind: "section",
      url,
      pageTitle,
      category,
      heading: pageTitle,
      text: description
    });
  }

  return chunks;
}

function buildStructuredFactChunks(siteContent) {
  const chunks = [];
  const c = siteContent.contact || {};
  const b = siteContent.broker || {};
  const comp = siteContent.compliance || {};

  chunks.push({
    kind: "fact",
    url: "/book-appointment/",
    pageTitle: "Contact TAYO Finance Brokers",
    category: "contact",
    heading: "Contact Details, Phone, Email, WhatsApp & Business Hours",
    text: `You can contact TAYO Finance Brokers by phone on ${c.phoneDisplay || "0497 777 704"} (${c.phone || "+61497777704"}), email at ${c.email || "mohit@tayofinancebrokers.com.au"}, or WhatsApp (${c.whatsapp || "https://wa.me/61497777704"}). Business hours are ${c.hours || "Monday to Friday, 8:30 AM - 6:00 PM AEST (after-hours by appointment)"}. Service area: ${c.serviceArea || "Sydney HQ · Central Coast · Hornsby · Australia-wide"}. Book an appointment online at /book-appointment/.`
  });

  chunks.push({
    kind: "fact",
    url: "/mohit-lal-pradhan/",
    pageTitle: "Mohit Lal Pradhan (Mo)",
    category: "about",
    heading: "Mohit Lal Pradhan — Qualifications, Experience, Track Record & Awards",
    text: `${b.name || "Mohit Lal Pradhan"} (often known as Mo) is the Founder and Principal / Senior Mortgage Broker at TAYO Finance Brokers. Track record: 3,000+ applications / nearly 3,000 loan scenarios, around 2,000 personally written applications, $940 million+ in loans settled, 93.33%–93.4% conversion/approval rate, 5.0-star rating from 150 Google Reviews, and 9 industry awards. Qualifications: Master's degree in Marketing & Sales, Bachelor's degree in Economics, Business & Finance, Certificate IV and Diploma in Mortgage Broking, active member of FBAA and MFAA. Awards: MPA Top 100 Mortgage Brokers (2022 and 2026), MPA Young Gun (2019), Australian Mortgage Awards Broker of the Year for Productivity Winner (2023) and Finalist (2026), Specialist Lending Finalist (2024), Young Broker Finalist (2019 & 2020), Better Business Awards Residential Broker Finalist (2021) and Rising Star Finalist (2019–2021), Best Newcomer Finalist. Holds Platinum, Elite, Flame and High Priority status across CBA, ANZ, St.George Bank, and Westpac.`
  });

  if (Array.isArray(siteContent.lenders) && siteContent.lenders.length) {
    chunks.push({
      kind: "fact",
      url: "/about-us/",
      pageTitle: "Our 30+ Panel of Lenders",
      category: "lenders",
      heading: "TAYO Panel of 30+ Banks & Specialist Lenders",
      text: `TAYO Finance Brokers compares loan products across a panel of over 30 banks, non-bank lenders, credit unions, and specialist/private lenders, including: ${siteContent.lenders.join(", ")}. Major banks include Commonwealth Bank (CBA), Westpac, NAB, ANZ, and St.George Bank; digital/retail banks include Macquarie Bank, ING, Suncorp Bank, Bankwest, Bank of Melbourne, ME Bank, Adelaide Bank, AMP Bank, BOQ, Great Southern Bank, Heritage Bank, Bendigo Bank, MyState Bank, and Athena; specialist/non-bank lenders include Pepper Money, Liberty Financial, La Trobe Financial, Resimac, and Firstmac.`
    });
  }

  if (Array.isArray(siteContent.caseStudies) && siteContent.caseStudies.length) {
    for (const cs of siteContent.caseStudies) {
      chunks.push({
        kind: "fact",
        url: "/",
        pageTitle: "Client Case Studies",
        category: "case-study",
        heading: `${cs.tag}: ${cs.title}`,
        text: `Challenge: ${cs.challenge} Solution: ${cs.solution} Outcome: ${cs.outcome}`
      });
    }
  }

  chunks.push({
    kind: "fact",
    url: "/terms-and-conditions/",
    pageTitle: "Licensing, Compliance & Regulatory Details",
    category: "legal",
    heading: "Australian Credit Licence (ACL), ABN, CRN & Regulatory Information",
    text: `${comp.licenseeName || "TAYO Finance Brokers"} (TAYO FINANCE BROKERS PTY LTD), ABN ${comp.abn || "90 703 196 874"}. Credit Representative #${comp.crnNumber || "540505"} is authorised under Australian Credit Licence #${comp.aclNumber || "517192"}. Aggregator: LMG. We act in your best interests under Best Interests Duty. All figures and calculator outputs on the website are for illustrative and discussion purposes only and subject to normal lending criteria and approval.`
  });

  chunks.push({
    kind: "fact",
    url: "/calculators/",
    pageTitle: "TAYO Interactive Finance Calculators",
    category: "tool",
    heading: "Available Online Calculators & Assessment Tools",
    text: `TAYO Finance Brokers offers interactive online tools: Borrowing Capacity Calculator (/borrowing-capacity/, using 2026-27 Australian tax brackets plus a 3.00% APRA serviceability buffer), Mortgage Repayments & Offset/Extra Repayment Amortisation Simulator (/mortgage-repayment-calculator/ and /calculators/), Loan Health Check & Refinance Comparison Engine (/loan-health-check/), Fixed Rate Expiry Review (/fixed-rate-expiry/), and Free Property Report Request (/free-property-report/). You can also ask this assistant directly for an instant borrowing capacity, repayment, or refinance savings estimate.`
  });

  return chunks;
}

function main() {
  const siteContent = fs.existsSync(SITE_CONTENT_PATH)
    ? JSON.parse(fs.readFileSync(SITE_CONTENT_PATH, "utf8"))
    : {};

  const htmlFiles = walkHtmlFiles(ROOT);
  const pages = [];
  const rawChunks = [...buildStructuredFactChunks(siteContent)];
  const seenCanonical = new Set();

  for (const filePath of htmlFiles) {
    const html = fs.readFileSync(filePath, "utf8");
    const url = urlFromFilePath(filePath);
    const category = classifyPage(url);
    const rawTitle = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "";
    const h1 = stripTags((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "");
    const pageTitle = h1 || decodeEntities(rawTitle).split("|")[0].trim() || url;
    const description = decodeEntities((html.match(/<meta name="description" content="([^"]*)"/i) || [])[1] || "");

    pages.push({
      url,
      title: pageTitle,
      category,
      summary: description
    });

    if (url === "/thank-you/") continue;

    if (url === "/") {
      rawChunks.push(...parseHomepage(html, url));
    } else if (category === "blog") {
      rawChunks.push(...parseBlogArticle(html, url, pageTitle, description));
    } else if (url === "/blog/") {
      const titles = [...html.matchAll(/<a class="sub-card" href="([^"]+)">[\s\S]*?<h3>([\s\S]*?)<\/h3>/gi)]
        .map((m) => `${stripTags(m[2])} (${m[1]})`);
      rawChunks.push({
        kind: "section",
        url,
        pageTitle: "Latest Articles",
        category: "blog-index",
        heading: "All 18 Finance & Property Articles on TAYO",
        text: "TAYO Finance Brokers publishes 18 plain-English Australian finance articles covering home loans, income mistakes, deposits, fixed vs offset, redraw facilities, rentvesting, borrowing capacity, knockdown rebuilds, terrace houses, Hornsby apartments vs houses, property portfolios, ute car loans, business loan terms, manufacturing machinery, logistics hubs, and commercial loan compliance: " + titles.join("; ")
      });
    } else {
      rawChunks.push(...parseStandardPage(html, url, pageTitle, description, category, seenCanonical));
    }
  }

  // Deduplicate exact text chunks & build BM25 / TF-IDF statistics
  const deduped = [];
  const seenText = new Set();
  for (let i = 0; i < rawChunks.length; i++) {
    const ch = rawChunks[i];
    const cleanText = String(ch.text || "").replace(/\s+/g, " ").trim();
    if (!cleanText || cleanText.length < 20) continue;
    const sig = (ch.heading + "|" + cleanText).toLowerCase().slice(0, 240);
    if (seenText.has(sig)) continue;
    seenText.add(sig);

    const searchable = [ch.pageTitle, ch.heading, ch.question || "", cleanText].join(" ");
    const tokens = tokenize(searchable);
    const bigrams = extractBigrams([ch.pageTitle, ch.heading, ch.question || ""].join(" "));
    const freq = {};
    for (const t of tokens) freq[t] = (freq[t] || 0) + 1;
    // Boost heading / question tokens
    for (const t of tokenize([ch.pageTitle, ch.heading, ch.question || ""].join(" "))) {
      freq[t] = (freq[t] || 0) + 2;
    }
    for (const bg of bigrams) {
      freq[bg] = (freq[bg] || 0) + 3;
    }

    deduped.push({
      id: `${ch.kind}-${deduped.length + 1}`,
      kind: ch.kind,
      url: ch.url,
      pageTitle: ch.pageTitle,
      category: ch.category,
      heading: ch.heading,
      ...(ch.question ? { question: ch.question } : {}),
      text: cleanText,
      len: tokens.length,
      tf: freq
    });
  }

  const N = deduped.length;
  const df = {};
  let totalLen = 0;
  for (const doc of deduped) {
    totalLen += doc.len;
    for (const term of Object.keys(doc.tf)) {
      df[term] = (df[term] || 0) + 1;
    }
  }
  const avgLen = totalLen / Math.max(1, N);

  const idf = {};
  for (const [term, count] of Object.entries(df)) {
    // BM25 IDF smoothed
    idf[term] = Number(Math.log(1 + (N - count + 0.5) / (count + 0.5)).toFixed(4));
  }

  // Store compact chunks (BM25/TF-IDF index is built cleanly in <10ms on load, keeping KB ~3x lighter)
  const compactChunks = deduped.map(({ tf, len, ...rest }) => rest);

  const kb = {
    meta: {
      generatedAt: new Date().toISOString(),
      brand: "TAYO Finance Brokers",
      pagesIndexed: pages.length,
      chunksCount: compactChunks.length,
      faqsCount: compactChunks.filter((c) => c.kind === "faq").length,
      avgChunkTokens: Number(avgLen.toFixed(2)),
      vocabSize: Object.keys(idf).length
    },
    siteFacts: {
      contact: siteContent.contact || {},
      broker: siteContent.broker || {},
      stats: [
        { value: "3,000+", label: "Applications / Loan Scenarios" },
        { value: "93.33%", label: "Conversion / Approval Rate" },
        { value: "$940M+", label: "Loans Settled in Value" },
        { value: "9", label: "Industry Awards" },
        { value: "5.0 / 5", label: "From 150 Google Reviews" }
      ],
      lenders: siteContent.lenders || [],
      caseStudies: siteContent.caseStudies || [],
      testimonials: siteContent.testimonials || [],
      compliance: siteContent.compliance || {},
      complaints: {
        email: "resolutions@lmg.broker",
        phone: "1800 275 564",
        hours: "Monday to Friday 8am to 7pm (AEST)",
        mail: "Resolutions, Level 28 35 Collins Street Melbourne VIC 3000",
        ackSla: "Within 24 hours (1 business day)",
        resolutionSla: "Within 30 days (21 days for default notices or hardship)",
        afcaUrl: "www.afca.org.au",
        afcaEmail: "info@afca.org.au",
        afcaPhone: "1800 931 678",
        afcaMail: "GPO Box 3, Melbourne Vic 3001"
      },
      referral: {
        reward: "$200 digital gift card",
        minLoanSize: "$500,000",
        settlementWindow: "Within 12 months from referral receipt",
        startDate: "1st August 2026",
        payoutWindow: "Within 3 business days after loan settlement via SMS or email"
      }
    },
    synonyms: {
      "lmi": ["lenders mortgage insurance", "mortgage insurance"],
      "lvr": ["loan to value ratio", "deposit percentage"],
      "fhog": ["first home owner grant", "first home grant", "grant"],
      "fhb": ["first home buyer", "first home buyers"],
      "fhss": ["first home super saver", "super saver"],
      "smsf": ["self managed super fund", "super fund"],
      "refi": ["refinance", "refinancing", "switch loan"],
      "pi": ["principal and interest"],
      "io": ["interest only"],
      "abn": ["self employed", "sole trader", "business", "contractor", "alt doc", "low doc"],
      "bas": ["alt doc", "low doc", "self employed"],
      "mo": ["mohit", "mohit lal pradhan"],
      "mohit": ["mohit lal pradhan", "founder", "principal broker"],
      "ute": ["car loan", "vehicle", "commercial vehicle", "chattel mortgage"],
      "ev": ["electric vehicle", "green car loan"],
      "afca": ["complaints", "dispute", "external dispute resolution", "edr"],
      "acl": ["australian credit licence", "licence", "517192", "540505", "abn"],
      "crn": ["credit representative", "540505"],
      "kdr": ["knockdown rebuild", "construction loan"],
      "fee": ["cost", "charge", "commission", "break cost", "discharge"],
      "fees": ["cost", "costs", "charges", "commission", "break cost", "discharge"],
      "cost": ["fee", "fees", "charge", "commission", "price"],
      "costs": ["fee", "fees", "charges", "commission", "price"],
      "rate": ["interest rate", "variable", "fixed", "split", "comparison rate"],
      "rates": ["interest rate", "variable", "fixed", "split", "comparison rate"],
      "deposit": ["genuine savings", "5%", "20%", "lvr", "gift"],
      "suburb": ["hornsby", "gosford", "erina", "epping", "central coast", "sydney", "newcastle"],
      "nsw": ["new south wales", "sydney", "central coast", "hornsby", "gosford", "erina", "epping"],
      "qld": ["queensland"],
      "vic": ["victoria"],
      "wa": ["western australia"],
      "sa": ["south australia"],
      "nt": ["northern territory"],
      "tas": ["tasmania"],
      "act": ["canberra", "home buyer concession scheme"],
      "visa": ["temporary visa", "482", "417", "expat", "non resident", "foreign income"],
      "refer": ["referral", "refer a friend", "gift card", "$200"],
      "book": ["appointment", "consultation", "callback", "call", "contact"],
      "hours": ["open", "opening hours", "monday", "friday", "aest"]
    },
    pages,
    chunks: compactChunks
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(kb), "utf8");
  const sizeKb = (Buffer.byteLength(JSON.stringify(kb), "utf8") / 1024).toFixed(1);
  console.log(`Built ${OUTPUT_PATH} (${sizeKb} KB):`, kb.meta);
}

main();
