const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { URL, URLSearchParams } = require("url");
const { createChatbot } = require("./lib/chatbot-engine");

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const LEADS_FILE = path.join(DATA_DIR, "leads.json");
const CONTENT_FILE = path.join(DATA_DIR, "site-content.json");
const CHATBOT_KB_FILE = path.join(DATA_DIR, "chatbot-kb.json");
const CHATBOT_BUILDER = path.join(ROOT, "scripts", "build-chatbot-kb.js");
const HOST = process.env.HOST || "127.0.0.1";
const PORT = parseInt(process.env.PORT || "4173", 10);
const ADMIN_PASSWORD = process.env.TAYO_ADMIN_PASSWORD || "tayo-demo-admin-2026";
const VIEW_TOKEN = process.env.TAYO_VIEW_TOKEN || "x7f2k9qm4";
const SESSION_SECRET = crypto.createHash("sha256").update(ADMIN_PASSWORD).digest("hex");
const RATE_WINDOW_MS = 600 * 1000;
const RATE_MAX = 15;
const rateBuckets = new Map();
const CHAT_RATE_WINDOW_MS = 60 * 1000;
const CHAT_RATE_MAX = 60;
const chatRateBuckets = new Map();

function ensureChatbotKnowledgeBase() {
  try {
    const contentMtime = fs.existsSync(CONTENT_FILE) ? fs.statSync(CONTENT_FILE).mtimeMs : 0;
    const kbMtime = fs.existsSync(CHATBOT_KB_FILE) ? fs.statSync(CHATBOT_KB_FILE).mtimeMs : 0;
    if ((!kbMtime || kbMtime < contentMtime) && fs.existsSync(CHATBOT_BUILDER)) {
      console.log("[chatbot] Refreshing knowledge base from site content...");
      execFileSync(process.execPath, [CHATBOT_BUILDER], { cwd: ROOT, stdio: "inherit" });
    }
  } catch (err) {
    console.warn("[chatbot] Knowledge base refresh skipped:", err.message);
  }
}

let tayoChatbot = null;
try {
  ensureChatbotKnowledgeBase();
  tayoChatbot = createChatbot(CHATBOT_KB_FILE);
  console.log(`[chatbot] Ready: ${tayoChatbot.chunkCount} knowledge chunks across ${tayoChatbot.pageCount} pages.`);
} catch (err) {
  console.warn("[chatbot] Assistant unavailable:", err.message);
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".mp4": "video/mp4"
};

const submissions = [];

function escHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtMoney(n, decimals = 0) {
  const num = Number.isFinite(n) ? n : 0;
  return "$" + num.toLocaleString("en-AU", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

function parseNumber(val, fallback = 0) {
  if (val === undefined || val === null) return fallback;
  const cleaned = String(val).replace(/[^0-9.-]/g, "");
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : fallback;
}

function pmt(principal, annualRatePct, periodsPerYear, totalYears, residual = 0) {
  if (principal <= 0 || totalYears <= 0) return 0;
  const r = (annualRatePct / 100) / periodsPerYear;
  const n = Math.max(1, Math.round(totalYears * periodsPerYear));
  if (r <= 0) return (principal - residual) / n;
  const pow = Math.pow(1 + r, n);
  const pvAdj = principal - residual / pow;
  return (pvAdj * r) / (1 - Math.pow(1 + r, -n));
}

function pvFromPayment(monthlyPmt, annualRatePct, years) {
  if (monthlyPmt <= 0 || years <= 0) return 0;
  const r = (annualRatePct / 100) / 12;
  const n = Math.round(years * 12);
  if (r <= 0) return monthlyPmt * n;
  return monthlyPmt * ((1 - Math.pow(1 + r, -n)) / r);
}

function parseBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size < 2 * 1024 * 1024) chunks.push(chunk);
    });
    req.on("end", () => {
      resolve(Buffer.concat(chunks).toString("utf8"));
    });
  });
}

function parseIrisFormPayload(raw) {
  const params = new URLSearchParams(raw);
  const formId = params.get("Form_ID") || "";
  const byId = {};
  for (const [key, val] of params.entries()) {
    if (key === "Responses" || key.startsWith("Responses[")) {
      try {
        const parsed = JSON.parse(val);
        if (parsed && parsed.id) {
          byId[parsed.id] = parsed.response;
        }
      } catch (_) {}
    }
  }
  return { formId, byId, params };
}

function resultCardHtml({ eyebrow, headlineValue, headlineLabel, summaryRows, note }) {
  const rowsHtml = summaryRows
    .map(
      ([label, val]) =>
        `<div class="d-flex justify-content-between py-2" style="border-top:1px solid rgba(0,0,0,0.12);">` +
        `<span style="opacity:0.8;">${escHtml(label)}</span>` +
        `<strong>${escHtml(val)}</strong></div>`
    )
    .join("");

  return (
    `<div class="ir-result-card py-2">` +
    `<p class="mb-1" style="font-size:0.875rem;opacity:0.75;">${escHtml(eyebrow)}</p>` +
    `<h3 class="mb-1" style="font-size:2.25rem;font-weight:600;color:inherit;">${escHtml(headlineValue)}</h3>` +
    `<p class="mb-3" style="font-size:0.95rem;opacity:0.8;">${escHtml(headlineLabel)}</p>` +
    `<div class="mb-3">${rowsHtml}</div>` +
    (note ? `<p class="mb-3" style="font-size:0.85rem;opacity:0.75;">${escHtml(note)}</p>` : "") +
    `<a href="/book-appointment/" class="button" style="color:inherit;">Book a Consultation</a>` +
    `</div>`
  );
}

function computeIrisResponse(formId, byId) {
  switch (formId) {
    // 1. Borrowing Capacity Calculator
    case "ZRVDW20IPNYYIXP77NWY1UZ00": {
      const annualIncome = Math.max(0, parseNumber(byId["ZMJ4OQV871C3JTN8GHATP0INO"], 100000));
      const expStr = String(byId["JYJ0480BS25ME8D7QBE9M8CQW"] || "$2,500 - $4,000");
      const hhStr = String(byId["4Y1XEH9VSHL0WD2YC3YPG11WC"] || "2");

      let estTaxRate = 0.24;
      if (annualIncome <= 45000) estTaxRate = 0.14;
      else if (annualIncome <= 90000) estTaxRate = 0.21;
      else if (annualIncome <= 135000) estTaxRate = 0.25;
      else estTaxRate = 0.31;

      const netMonthly = (annualIncome * (1 - estTaxRate)) / 12;

      let monthlyLiving = 3100;
      if (expStr.includes("< $2,500")) monthlyLiving = 2250;
      else if (expStr.includes("$2,500")) monthlyLiving = 3200;
      else if (expStr.includes("$4,001")) monthlyLiving = 4900;
      else if (expStr.includes("$6,001")) monthlyLiving = 6600;

      const hhExtra = hhStr.startsWith("4") ? 900 : Math.max(0, (parseInt(hhStr, 10) || 1) - 1) * 350;
      const surplus = Math.max(0, netMonthly - monthlyLiving - hhExtra);
      const assessmentRate = 8.95; // APRA 3% buffer over ~5.95% product rate
      const maxBorrowing = Math.max(0, Math.round(pvFromPayment(surplus, assessmentRate, 30) / 1000) * 1000);
      const estProductRate = 5.99;
      const estMonthlyRepayment = pmt(maxBorrowing, estProductRate, 12, 30);

      return {
        Results: true,
        SMS_Check: 1,
        Result_Page: resultCardHtml({
          eyebrow: "Estimated Borrowing Capacity",
          headlineValue: fmtMoney(maxBorrowing),
          headlineLabel: "Estimated maximum loan amount over a 30-year term",
          summaryRows: [
            ["Gross Annual Income", fmtMoney(annualIncome)],
            ["Household Dependents / Size", hhStr],
            ["Indicative Monthly Repayment (@ 5.99% p.a.)", fmtMoney(estMonthlyRepayment) + " / mo"],
            ["Serviceability Buffer Applied", "8.95% p.a. stress test"]
          ],
          note: "Estimate only. Lender policies and actual living expense assessments vary."
        })
      };
    }

    // 2. Mortgage Repayment Calculator
    case "KIAO87BOLBF6E4LOMLF04VU9Y": {
      const propType = String(byId["W00J0A9BZ658PVUKE29CMM517"] || "Owner Occupied");
      const repType = String(byId["EHM6UL1ZQ78SEKH55ZVC3AGAJ"] || "Principal and Interest");
      const loanAmt = Math.max(0, parseNumber(byId["RIHFQIJ9YX0O9VWVZO8IM709F"], 600000));
      const rate = propType.toLowerCase().includes("invest") ? 6.29 : 5.99;
      const isIO = repType.toLowerCase().includes("interest only");
      const monthly = isIO ? (loanAmt * (rate / 100)) / 12 : pmt(loanAmt, rate, 12, 30);
      const fortnightly = isIO ? (loanAmt * (rate / 100)) / 26 : pmt(loanAmt, rate, 26, 30);
      const weekly = isIO ? (loanAmt * (rate / 100)) / 52 : pmt(loanAmt, rate, 52, 30);
      const totalInterest = isIO ? monthly * 12 * 5 : Math.max(0, monthly * 360 - loanAmt);

      return {
        Results: true,
        SMS_Check: 1,
        Result_Page: resultCardHtml({
          eyebrow: `${propType} - ${repType}`,
          headlineValue: fmtMoney(monthly) + " / mo",
          headlineLabel: `Based on ${fmtMoney(loanAmt)} at ${rate.toFixed(2)}% p.a. (30 years)`,
          summaryRows: [
            ["Weekly Repayment", fmtMoney(weekly) + " / wk"],
            ["Fortnightly Repayment", fmtMoney(fortnightly) + " / fn"],
            ["Monthly Repayment", fmtMoney(monthly) + " / mo"],
            [isIO ? "5-Year Interest Only Total" : "Estimated 30-Year Total Interest", fmtMoney(totalInterest)]
          ],
          note: "Illustrative guide only. Actual lender rates and fees depend on LVR and product selection."
        })
      };
    }

    // 3. Personal Loan Repayment Calculator
    case "CDBUTQ4UIOLOOTFYEG5UW1JPR": {
      const purpose = String(byId["JKBZTBXYBDGDQ9ET4N4OACIGN"] || "Personal Loan");
      const amount = Math.max(0, parseNumber(byId["GVLFGVO05HR25LAHLMZEHPEXA"], 25000));
      const years = parseInt(String(byId["XV4ADBETNT1M0E026OLWHLMQF"] || "5"), 10) || 5;
      const freq = String(byId["J625AOVBBCI2Y7NYXAUKZXV0A"] || "Monthly");
      const periods = freq.toLowerCase().includes("week") ? 52 : freq.toLowerCase().includes("fortnight") ? 26 : 12;
      const rate = 8.99;
      const payment = pmt(amount, rate, periods, years);
      const totalInterest = Math.max(0, payment * periods * years - amount);

      return {
        Results: true,
        SMS_Check: 1,
        Result_Page: resultCardHtml({
          eyebrow: `${purpose} Estimate`,
          headlineValue: `${fmtMoney(payment, 2)} / ${freq.toLowerCase()}`,
          headlineLabel: `Loan amount ${fmtMoney(amount)} over ${years} year${years > 1 ? "s" : ""} at ${rate}% p.a.`,
          summaryRows: [
            ["Repayment Frequency", freq],
            ["Loan Term", `${years} Year${years > 1 ? "s" : ""}`],
            ["Total Estimated Interest", fmtMoney(totalInterest)],
            ["Total Repayments", fmtMoney(amount + totalInterest)]
          ],
          note: "Indicative personal loan comparison estimate; subject to lender credit criteria."
        })
      };
    }

    // 4. Asset & Equipment Finance Calculator
    case "DB5P0SCYWG8YI8CSYDJ3V0NLK": {
      const assetType = String(byId["QJWYWWTREAU921IRHGIS8LC5N"] || "Equipment / Vehicle");
      const price = Math.max(0, parseNumber(byId["P2T51CGQEXK2P8YR16S0LMUX0"], 75000));
      const hasGst = String(byId["O1MP92ASALNIWKUV5800USOY8"] || "Yes");
      const deposit = Math.max(0, parseNumber(byId["LZB5SR15JRC0JKGAS60HLOWV4"], 0));
      const years = parseInt(String(byId["2GZHFRDGX6IU2O4MVXL1J6PGC"] || "5"), 10) || 5;
      const freq = String(byId["RKERNFSZPUC9A2EL2EDM0VXJW"] || "Monthly");
      const balloonPct = Math.min(50, Math.max(0, parseNumber(byId["EK1EOBHRRU3CLYPKN7XZ2CC02"], 0)));

      const netPrincipal = Math.max(0, price - deposit);
      const balloonAmt = netPrincipal * (balloonPct / 100);
      const periods = freq.toLowerCase().includes("week") ? 52 : freq.toLowerCase().includes("fortnight") ? 26 : 12;
      const rate = 7.49;
      const payment = pmt(netPrincipal, rate, periods, years, balloonAmt);

      return {
        Results: true,
        SMS_Check: 1,
        Result_Page: resultCardHtml({
          eyebrow: `${assetType} Finance Estimate`,
          headlineValue: `${fmtMoney(payment, 2)} / ${freq.toLowerCase()}`,
          headlineLabel: `Financed ${fmtMoney(netPrincipal)} over ${years} years @ ${rate}% p.a.`,
          summaryRows: [
            ["Asset Price (GST: " + hasGst + ")", fmtMoney(price)],
            ["Deposit Applied", fmtMoney(deposit)],
            [`Balloon Residual (${balloonPct}%)`, fmtMoney(balloonAmt)],
            ["Repayment Frequency", freq]
          ],
          note: "Commercial asset finance rates depend on ABN age, backing, and asset class."
        })
      };
    }

    // 5. Car Loan Repayment Calculator
    case "IL5DYFK8JR762EMKEMYK94TMI": {
      const cond = String(byId["532V74QNDOJ8QRSBVVVZ32HRL"] || "New");
      const price = Math.max(0, parseNumber(byId["J1JGHI6YJVV24Z9EU5URZP3BE"], 45000));
      const deposit = Math.max(0, parseNumber(byId["2FXIY73CU321DOCNUKK78L79G"], 5000));
      const years = parseInt(String(byId["8PVUA19N20N0NDF41CF7YURDH"] || "5"), 10) || 5;
      const freq = String(byId["XXHM4XP6LT6MJX4I7O7W9J2JQ"] || "Monthly");
      const financed = Math.max(0, price - deposit);
      const periods = freq.toLowerCase().includes("week") ? 52 : freq.toLowerCase().includes("fortnight") ? 26 : 12;
      const rate = cond.toLowerCase().includes("used") ? 8.29 : 7.29;
      const payment = pmt(financed, rate, periods, years);
      const totalInt = Math.max(0, payment * periods * years - financed);

      return {
        Results: true,
        SMS_Check: 1,
        Result_Page: resultCardHtml({
          eyebrow: `${cond} Vehicle Loan Estimate`,
          headlineValue: `${fmtMoney(payment, 2)} / ${freq.toLowerCase()}`,
          headlineLabel: `Financing ${fmtMoney(financed)} over ${years} years @ ${rate}% p.a.`,
          summaryRows: [
            ["Vehicle Price", fmtMoney(price)],
            ["Deposit", fmtMoney(deposit)],
            ["Total Estimated Interest", fmtMoney(totalInt)],
            ["Repayment Frequency", freq]
          ],
          note: "Illustrative vehicle finance quote across our lender panel."
        })
      };
    }

    // 6. Fixed Rate Expiry Review
    case "GMDA7HPY5MFFYKQXOW1UK2R5U": {
      const balance = Math.max(0, parseNumber(byId["XF5LEQKSJ9BJCOXLSZYBE9UDV"], 500000));
      const curRate = Math.max(0.5, parseNumber(byId["6I1W1H72RXGPXJBB67ZNHL04L"], 2.19));
      const lender = String(byId["WLKC60HGBM8XY9ZU64HM22L5W"] || "Current Lender");
      const yearsRem = parseInt(String(byId["BCXWAOSZFBMBL72SNWO6VK1Y9"] || "25"), 10) || 25;
      const rollRate = Math.max(curRate, parseNumber(byId["6GWSIC5K6IWBIEDKJNA1DR47H"], 6.69));
      const refiRate = 5.89;

      const curPmt = pmt(balance, curRate, 12, yearsRem);
      const rollPmt = pmt(balance, rollRate, 12, yearsRem);
      const refiPmt = pmt(balance, refiRate, 12, yearsRem);
      const monthlySavings = Math.max(0, rollPmt - refiPmt);

      return {
        Results: true,
        SMS_Check: 1,
        Result_Page: resultCardHtml({
          eyebrow: `Fixed Rate Expiry Projection (${lender})`,
          headlineValue: fmtMoney(monthlySavings * 12) + " / yr",
          headlineLabel: `Potential annual saving vs ${rollRate.toFixed(2)}% p.a. revert rate`,
          summaryRows: [
            [`Current Fixed Repayment (${curRate.toFixed(2)}%)`, fmtMoney(curPmt) + " / mo"],
            [`Estimated Revert Repayment (${rollRate.toFixed(2)}%)`, fmtMoney(rollPmt) + " / mo"],
            [`Competitive Market Option (${refiRate.toFixed(2)}%)`, fmtMoney(refiPmt) + " / mo"],
            ["Estimated Monthly Saving", fmtMoney(monthlySavings) + " / mo"]
          ],
          note: "Mohit Lal Pradhan can negotiate with your current lender or compare 30+ lenders before rollover."
        })
      };
    }

    // 7. Loan Health Check
    case "P1H6XFWYS2BFAZJ6486C2DX9I": {
      const lender = String(byId["8O39M3S363PEX4B3DHN8TO893"] || "Your Lender");
      const balance = Math.max(0, parseNumber(byId["BDYAB9BFWXYVWYXWCA55DHQ8H"], 550000));
      const curRate = Math.max(1.0, parseNumber(byId["EZ50GNGOE8F8D15B0TZJVECRT"], 6.45));
      const benchmarkRate = Math.min(curRate, 5.89);

      const curPmt = pmt(balance, curRate, 12, 25);
      const benchPmt = pmt(balance, benchmarkRate, 12, 25);
      const monthlyDiff = Math.max(0, curPmt - benchPmt);

      return {
        Results: true,
        SMS_Check: 1,
        Result_Page: resultCardHtml({
          eyebrow: `Loan Health Check Summary (${lender})`,
          headlineValue: fmtMoney(monthlyDiff * 12) + " / yr",
          headlineLabel: `Potential annual interest & repayment reduction at ${benchmarkRate.toFixed(2)}% p.a.`,
          summaryRows: [
            ["Current Loan Balance", fmtMoney(balance)],
            [`Current Rate (${curRate.toFixed(2)}% p.a.)`, fmtMoney(curPmt) + " / mo"],
            [`Benchmark Rate (${benchmarkRate.toFixed(2)}% p.a.)`, fmtMoney(benchPmt) + " / mo"],
            ["Projected 5-Year Saving", fmtMoney(monthlyDiff * 60)]
          ],
          note: "Book a complimentary Loan Health Check to verify your rate against our lender panel."
        })
      };
    }

    // Lead-only forms (Request a Callback, Contact Us, Free Property Report, Refer a Friend)
    default:
      return {
        Results: false,
        SMS_Check: 1
      };
  }
}

function sendFileWithRange(req, res, filePath) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    // Handle HTTP Range requests (used by HTML5 <video>)
    const range = req.headers.range;
    if (range && stat.size > 0) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m) {
        let start = m[1] ? parseInt(m[1], 10) : 0;
        let end = m[2] ? parseInt(m[2], 10) : stat.size - 1;
        if (start >= stat.size || end >= stat.size || start > end) {
          res.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
          res.end();
          return;
        }
        res.writeHead(206, {
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": end - start + 1,
          "Content-Type": contentType
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }

    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": stat.size,
      "Accept-Ranges": "bytes"
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

function atomicWriteJson(filePath, obj) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = filePath + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), "utf8");
  fs.renameSync(tmp, filePath);
}

function readLeads() {
  try {
    if (!fs.existsSync(LEADS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(LEADS_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function appendLead(entry) {
  const leads = readLeads();
  leads.push(entry);
  atomicWriteJson(LEADS_FILE, leads);
}

function readContent() {
  try {
    if (!fs.existsSync(CONTENT_FILE)) return {};
    return JSON.parse(fs.readFileSync(CONTENT_FILE, "utf8"));
  } catch (_) {
    return {};
  }
}

function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) return fwd.split(",")[0].trim();
  return (req.socket && req.socket.remoteAddress) || "unknown";
}

function isRateLimited(ip) {
  const now = Date.now();
  const prev = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX) {
    rateBuckets.set(ip, prev);
    return true;
  }
  prev.push(now);
  rateBuckets.set(ip, prev);
  return false;
}

function isChatRateLimited(ip) {
  const now = Date.now();
  const prev = (chatRateBuckets.get(ip) || []).filter((t) => now - t < CHAT_RATE_WINDOW_MS);
  if (prev.length >= CHAT_RATE_MAX) {
    chatRateBuckets.set(ip, prev);
    return true;
  }
  prev.push(now);
  chatRateBuckets.set(ip, prev);
  return false;
}

function signSession(ts) {
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(String(ts)).digest("hex");
  return `${ts}.${sig}`;
}

function verifyAdminCookie(req) {
  const rawCookie = req.headers.cookie || "";
  const match = rawCookie.split(";").map((s) => s.trim()).find((s) => s.startsWith("tayo_admin="));
  if (!match) return false;
  const val = decodeURIComponent(match.slice("tayo_admin=".length));
  const dot = val.indexOf(".");
  if (dot < 1) return false;
  const ts = val.slice(0, dot);
  const sig = val.slice(dot + 1);
  if (!/^\d+$/.test(ts)) return false;
  const ageSec = Math.floor(Date.now() / 1000) - parseInt(ts, 10);
  if (ageSec < 0 || ageSec > 43200) return false;
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(ts).digest("hex");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
  });
  res.end(JSON.stringify(payload));
}

function sendHtml(res, status, html, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
  });
  res.end(html);
}

function parseFormOrJson(raw, contentType = "") {
  const trimmed = (raw || "").trim();
  if (contentType.includes("application/json") || trimmed.startsWith("{")) {
    try {
      const obj = JSON.parse(trimmed);
      return obj && typeof obj === "object" ? obj : {};
    } catch (_) {
      return {};
    }
  }
  return Object.fromEntries(new URLSearchParams(raw).entries());
}

function csvCell(val) {
  const str = typeof val === "string" ? val : JSON.stringify(val || "");
  return '"' + str.replace(/"/g, '""') + '"';
}

function renderAdminLoginHtml(hasError) {
  return `<!DOCTYPE html><html lang="en-AU"><head><meta charset="utf-8"><title>TAYO CMS Admin Login</title>
<style>body{font-family:system-ui,sans-serif;background:#151E3A;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0}
.box{background:#fff;color:#111827;padding:2rem;max-width:400px;width:92%;border-top:4px solid #D8C08A;box-shadow:0 20px 50px rgba(0,0,0,.35)}
h1{font-size:1.35rem;margin:0 0 .5rem}label{display:block;font-size:.82rem;font-weight:700;text-transform:uppercase;color:#475569;margin:.75rem 0 .25rem}
input{width:100%;box-sizing:border-box;padding:.65rem;border:1px solid #cbd5e1;font-size:1rem}
button{margin-top:1rem;width:100%;padding:.75rem;background:#151E3A;color:#fff;border:none;font-weight:700;cursor:pointer}
.err{color:#B14E22;font-size:.9rem;margin-top:.5rem}</style></head>
<body><div class="box"><h1>TAYO Finance Brokers CMS</h1><p style="font-size:.9rem;color:#475569;margin-top:0">Sign in to manage site settings, lender list &amp; leads.</p>
<form method="post" action="/tayo-api/admin-login"><label for="pw">Admin Password</label><input id="pw" name="password" type="password" required autofocus>
${hasError ? '<p class="err">Invalid password.</p>' : ""}
<button type="submit">Sign In</button></form>
<p style="font-size:.82rem;margin:1rem 0 0"><a href="/">Back to site</a></p></div></body></html>`;
}

function renderAdminDashboardHtml(contentObj) {
  const jsonText = JSON.stringify(contentObj, null, 2).replace(/</g, "\\u003c");
  return `<!DOCTYPE html><html lang="en-AU"><head><meta charset="utf-8"><title>TAYO CMS Dashboard</title>
<style>body{font-family:system-ui,sans-serif;background:#EDF3F2;color:#111827;margin:0;padding:1.5rem}
.wrap{max-width:980px;margin:0 auto}.bar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;background:#151E3A;color:#fff;padding:1rem 1.5rem}
.bar a{color:#D8C08A;text-decoration:none;font-weight:600;margin-left:14px}
.card{background:#fff;padding:1.5rem;margin-top:1.25rem;border-top:3px solid #151E3A}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
label{display:block;font-size:.76rem;font-weight:700;text-transform:uppercase;color:#475569;margin-bottom:4px}
input,textarea{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #cbd5e1;font-family:inherit;font-size:.92rem}
textarea{font-family:ui-monospace,monospace;min-height:360px}
.btn{background:#B14E22;color:#fff;border:none;padding:10px 20px;font-weight:700;cursor:pointer}
.btn:hover{background:#8F3D18}#status{margin-left:12px;font-weight:600}</style></head>
<body><div class="wrap"><div class="bar"><strong>TAYO Site Content CMS</strong><div>
<a href="/">View Site</a><a href="/tayo-api/leads-view-${VIEW_TOKEN}">View Leads</a><a href="/tayo-api/admin-logout">Log Out</a></div></div>
<div class="card"><h2 style="margin-top:0">Quick Settings</h2>
<div class="grid">
<div><label>Phone Display</label><input id="qPhone" value="${escHtml(contentObj.contact && contentObj.contact.phoneDisplay)}"></div>
<div><label>Contact Email</label><input id="qEmail" value="${escHtml(contentObj.contact && contentObj.contact.email)}"></div>
<div><label>Hero Kicker</label><input id="qKicker" value="${escHtml(contentObj.hero && contentObj.hero.kicker)}"></div>
<div><label>Hero Headline</label><input id="qHeadline" value="${escHtml(contentObj.hero && contentObj.hero.headline)}"></div>
<div><label>Hero Lead</label><input id="qLead" value="${escHtml(contentObj.hero && contentObj.hero.lead)}"></div>
<div><label>ACL Number</label><input id="qAcl" value="${escHtml(contentObj.compliance && contentObj.compliance.aclNumber)}"></div>
</div></div>
<div class="card"><h2 style="margin-top:0">Full Site Content JSON (<code>data/site-content.json</code>)</h2>
<textarea id="rawJson">${jsonText}</textarea>
<div style="margin-top:12px"><button class="btn" id="saveBtn" type="button">Save Changes</button><span id="status"></span></div>
</div></div>
<script>
const rawEl = document.getElementById("rawJson"), stEl = document.getElementById("status");
function syncFromInputs(){
  try {
    const obj = JSON.parse(rawEl.value);
    obj.contact = obj.contact || {}; obj.hero = obj.hero || {}; obj.compliance = obj.compliance || {};
    obj.contact.phoneDisplay = document.getElementById("qPhone").value;
    obj.contact.email = document.getElementById("qEmail").value;
    obj.hero.kicker = document.getElementById("qKicker").value;
    obj.hero.headline = document.getElementById("qHeadline").value;
    obj.hero.lead = document.getElementById("qLead").value;
    obj.compliance.aclNumber = document.getElementById("qAcl").value;
    rawEl.value = JSON.stringify(obj, null, 2);
  } catch(_) {}
}
["qPhone","qEmail","qKicker","qHeadline","qLead","qAcl"].forEach(id => {
  document.getElementById(id).addEventListener("input", syncFromInputs);
});
document.getElementById("saveBtn").addEventListener("click", async () => {
  stEl.textContent = "Saving...";
  try {
    const body = JSON.parse(rawEl.value);
    const r = await fetch("/tayo-api/content", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error("HTTP " + r.status);
    stEl.textContent = "Saved!";
    stEl.style.color = "#15803d";
  } catch(e) {
    stEl.textContent = "Error: " + e.message;
    stEl.style.color = "#B14E22";
  }
});
</script></body></html>`;
}

async function handleTayoApi(req, res, pathname, reqUrl) {
  if (req.method === "POST" && pathname === "/tayo-api/chat") {
    const ip = clientIp(req);
    if (isChatRateLimited(ip)) {
      sendJson(res, 429, {
        ok: false,
        error: "You've sent quite a few questions. Please wait a moment, or call the team on 0497 777 704."
      });
      return true;
    }

    const raw = await parseBody(req);
    if (Buffer.byteLength(raw, "utf8") > 16000) {
      sendJson(res, 413, { ok: false, error: "Message too large." });
      return true;
    }

    const body = parseFormOrJson(raw, req.headers["content-type"] || "");
    const message = String(body.message || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim();
    if (!message) {
      sendJson(res, 400, { ok: false, error: "Please type a question." });
      return true;
    }
    if (message.length > 600) {
      sendJson(res, 400, { ok: false, error: "Please keep your question under 600 characters." });
      return true;
    }
    if (!tayoChatbot) {
      sendJson(res, 503, {
        ok: false,
        error: "The assistant is temporarily unavailable. Please call TAYO on 0497 777 704 or book an appointment online."
      });
      return true;
    }

    const page = typeof body.page === "string" && body.page.startsWith("/") ? body.page.slice(0, 160) : "";
    const result = tayoChatbot.answer(message, { page });
    result.page = page;
    sendJson(res, 200, result);
    return true;
  }

  if (req.method === "GET" && pathname === "/tayo-api/chat-status") {
    sendJson(res, 200, {
      ok: !!tayoChatbot,
      ...(tayoChatbot ? tayoChatbot.meta : {})
    });
    return true;
  }

  if (req.method === "POST" && pathname === "/tayo-api/lead") {
    const ip = clientIp(req);
    if (isRateLimited(ip)) {
      sendJson(res, 429, { error: "Too many submissions, please wait a few minutes." });
      return true;
    }
    const raw = await parseBody(req);
    const body = parseFormOrJson(raw, req.headers["content-type"] || "");
    if (String(body.company_url || "").trim()) {
      sendJson(res, 200, { ok: true });
      return true;
    }
    const email = String(body.email || "").trim();
    const name = String(body.name || "").trim();
    if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      sendJson(res, 400, { error: "Please provide your name and a valid email address." });
      return true;
    }
    const bookingDate = String(body.booking_date || "").trim();
    const bookingTime = String(body.booking_time || "").trim();
    const extraVal = typeof body.extra === "string" ? body.extra : JSON.stringify(body.extra || {});
    appendLead({
      received: new Date().toISOString(),
      name: name.slice(0, 120),
      email: email.slice(0, 160),
      phone: String(body.phone || "").trim().slice(0, 40),
      service: String(body.service || "General Enquiry").trim().slice(0, 120),
      message: String(body.message || "").trim().slice(0, 1500),
      source: String(body.source || "tayo-v3").trim().slice(0, 40),
      booking_date: bookingDate,
      booking_time: bookingTime,
      extra: extraVal.slice(0, 2500)
    });
    const out = { ok: true };
    if (bookingDate || bookingTime) out.booking = { date: bookingDate, time: bookingTime };
    sendJson(res, 200, out);
    return true;
  }

  if (req.method === "GET" && pathname === `/tayo-api/leads-view-${VIEW_TOKEN}`) {
    const leads = readLeads().slice().reverse();
    const rows = leads.map((l) =>
      `<tr><td>${escHtml(l.received)}</td><td>${escHtml(l.name)}</td><td>${escHtml(l.email)}</td>` +
      `<td>${escHtml(l.phone)}</td><td>${escHtml(l.service)}</td><td>${escHtml(l.message)}</td><td><code>${escHtml(l.extra)}</code></td></tr>`
    ).join("");
    const html = `<!DOCTYPE html><html lang="en-AU"><head><meta charset="utf-8"><title>TAYO Leads (${leads.length})</title>
<style>body{font-family:system-ui,sans-serif;margin:0;padding:1.5rem;background:#EDF3F2;color:#111827}
.top{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;background:#151E3A;color:#fff;padding:1rem 1.5rem;margin-bottom:1.25rem}
.top a{color:#D8C08A;text-decoration:none;font-weight:600;margin-left:14px}
table{width:100%;border-collapse:collapse;background:#fff;font-size:.86rem}th,td{padding:10px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top}
th{background:#f8fafc;text-transform:uppercase;font-size:.74rem;letter-spacing:.04em}code{font-size:.78rem;word-break:break-all}</style></head>
<body><div class="top"><strong>TAYO Recorded Leads (${leads.length})</strong><div>
<a href="/tayo-api/leads-export-${VIEW_TOKEN}">Export CSV</a><a href="/tayo-api/admin">CMS Admin</a><a href="/">Home</a></div></div>
<div style="overflow-x:auto"><table><thead><tr><th>Received</th><th>Name</th><th>Email</th><th>Phone</th><th>Service</th><th>Message</th><th>Extra</th></tr></thead>
<tbody>${rows || '<tr><td colspan="7">No leads recorded yet.</td></tr>'}</tbody></table></div></body></html>`;
    sendHtml(res, 200, html);
    return true;
  }

  if (req.method === "GET" && pathname === `/tayo-api/leads-export-${VIEW_TOKEN}`) {
    const leads = readLeads();
    const cols = ["received", "name", "email", "phone", "service", "message", "booking_date", "booking_time", "source", "extra"];
    const lines = [cols.join(",")];
    for (const l of leads) lines.push(cols.map((c) => csvCell(l[c])).join(","));
    res.writeHead(200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="tayo-leads.csv"',
      "Cache-Control": "no-store"
    });
    res.end(lines.join("\n"));
    return true;
  }

  if (req.method === "GET" && pathname === "/tayo-api/content") {
    sendJson(res, 200, readContent());
    return true;
  }

  if (req.method === "POST" && pathname === "/tayo-api/content") {
    if (!verifyAdminCookie(req)) {
      sendJson(res, 401, { error: "Admin authentication required" });
      return true;
    }
    const raw = await parseBody(req);
    if (Buffer.byteLength(raw, "utf8") > 256000) {
      sendJson(res, 400, { error: "Payload exceeds 250KB limit" });
      return true;
    }
    let obj;
    try { obj = JSON.parse(raw); } catch (_) { obj = null; }
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      sendJson(res, 400, { error: "Invalid JSON object" });
      return true;
    }
    obj.meta = obj.meta || {};
    obj.meta.updatedAt = new Date().toISOString().slice(0, 10);
    atomicWriteJson(CONTENT_FILE, obj);
    try {
      ensureChatbotKnowledgeBase();
      tayoChatbot = createChatbot(CHATBOT_KB_FILE);
      console.log("[chatbot] Knowledge base retrained after content update.");
    } catch (err) {
      console.warn("[chatbot] Retrain failed, keeping previous knowledge base:", err.message);
    }
    sendJson(res, 200, { ok: true, updatedAt: obj.meta.updatedAt });
    return true;
  }

  if (req.method === "GET" && pathname === "/tayo-api/admin") {
    if (!verifyAdminCookie(req)) {
      sendHtml(res, 200, renderAdminLoginHtml(reqUrl.searchParams.get("err") === "1"));
      return true;
    }
    sendHtml(res, 200, renderAdminDashboardHtml(readContent()));
    return true;
  }

  if (req.method === "POST" && pathname === "/tayo-api/admin-login") {
    const raw = await parseBody(req);
    const body = parseFormOrJson(raw, req.headers["content-type"] || "");
    const pw = String(body.password || "");
    const hA = crypto.createHash("sha256").update(pw).digest();
    const hB = crypto.createHash("sha256").update(ADMIN_PASSWORD).digest();
    if (crypto.timingSafeEqual(hA, hB)) {
      const token = signSession(Math.floor(Date.now() / 1000));
      res.writeHead(302, {
        Location: "/tayo-api/admin",
        "Set-Cookie": `tayo_admin=${encodeURIComponent(token)}; Path=/tayo-api; HttpOnly; SameSite=Lax; Max-Age=43200`,
        "Cache-Control": "no-store"
      });
      res.end();
    } else {
      res.writeHead(302, { Location: "/tayo-api/admin?err=1", "Cache-Control": "no-store" });
      res.end();
    }
    return true;
  }

  if (req.method === "GET" && pathname === "/tayo-api/admin-logout") {
    res.writeHead(302, {
      Location: "/tayo-api/admin",
      "Set-Cookie": "tayo_admin=; Path=/tayo-api; HttpOnly; SameSite=Lax; Max-Age=0",
      "Cache-Control": "no-store"
    });
    res.end();
    return true;
  }

  return false;
}

const server = http.createServer(async (req, res) => {
  const hostHeader = req.headers.host || `${HOST}:${PORT}`;
  const reqUrl = new URL(req.url, `http://${hostHeader}`);
  const pathname = decodeURIComponent(reqUrl.pathname);

  if (pathname.startsWith("/tayo-api/") && await handleTayoApi(req, res, pathname, reqUrl)) {
    return;
  }

  // API endpoints
  if (req.method === "POST" && pathname === "/assets/php/request_call.php") {
    const raw = await parseBody(req);
    const params = new URLSearchParams(raw);
    const entry = Object.fromEntries(params.entries());
    submissions.push({ endpoint: pathname, at: new Date().toISOString(), payload: entry });
    if (entry.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(entry.email)) {
      appendLead({
        received: new Date().toISOString(),
        name: entry.name || "Callback Request",
        email: entry.email,
        phone: entry.phone || "",
        service: entry.service || "Request a Callback",
        message: entry.message || "",
        source: "callback-widget",
        booking_date: "",
        booking_time: "",
        extra: JSON.stringify(entry)
      });
    }
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ status: "ok", message: "Call requested", data: entry }));
    return;
  }

  if (req.method === "POST" && pathname === "/assets/php/visit.php") {
    await parseBody(req);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end("");
    return;
  }

  if (req.method === "POST" && (pathname === "/itm/" || pathname === "/itm")) {
    await parseBody(req);
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ Visitor_ID: "local-visitor-tayo-001" }));
    return;
  }

  if (req.method === "POST" && pathname === "/embed/embed.php") {
    await parseBody(req);
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({}));
    return;
  }

  if (req.method === "POST" && pathname === "/embed/request_verification.php") {
    await parseBody(req);
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ SMS_ID: "local-sms-001", Status: "sent" }));
    return;
  }

  if (req.method === "POST" && pathname === "/embed/track_start.php") {
    await parseBody(req);
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ status: "ok" }));
    return;
  }

  if (req.method === "POST" && pathname === "/embed/complete.php") {
    const raw = await parseBody(req);
    const { formId, byId } = parseIrisFormPayload(raw);
    const result = computeIrisResponse(formId, byId);
    submissions.push({ endpoint: pathname, formId, at: new Date().toISOString(), byId });
    const vals = Object.values(byId).map((v) => String(v || "").trim());
    const emailFound = vals.find((v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v));
    if (emailFound) {
      appendLead({
        received: new Date().toISOString(),
        name: vals.find((v) => v && v !== emailFound && !/^\+?\d[\d\s()-]{6,}$/.test(v) && !/^\$?\d/.test(v)) || "Iris Calculator User",
        email: emailFound,
        phone: vals.find((v) => /^\+?\d[\d\s()-]{6,}$/.test(v)) || "",
        service: `Iris Form ${formId}`,
        message: "Submitted via local Iris calculator/form",
        source: "iris-embed",
        booking_date: "",
        booking_time: "",
        extra: JSON.stringify(byId)
      });
    }
    // Note: embed-scripts.min.js calls JSON.parse(e) on the AJAX response text,
    // so we return text/html containing JSON string (avoiding jQuery auto-parsing).
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(JSON.stringify(result));
    return;
  }

  if (req.method === "GET" && pathname === "/sitemap.xml") {
    const smPath = path.join(ROOT, "sitemap.xml");
    if (fs.existsSync(smPath)) {
      let xml = fs.readFileSync(smPath, "utf8");
      xml = xml.replace(/https:\/\/tayofinancebrokers\.com\.au/g, `http://${hostHeader}`);
      res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8" });
      res.end(xml);
      return;
    }
  }

  if (req.method === "GET" && pathname === "/robots.txt") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(`User-agent: *\nAllow: /\nSitemap: http://${hostHeader}/sitemap.xml\n`);
    return;
  }

  // Clean route aliases (handles directory pages + short aliases)
  const ROUTE_ALIASES = {
    "about": "about-us/index.html",
    "about.html": "about-us/index.html",
    "contact": "book-appointment/index.html",
    "contact.html": "book-appointment/index.html",
    "commercial": "commercial-loans/index.html",
    "commercial.html": "commercial-loans/index.html",
    "investment": "investment-loans/index.html",
    "investment.html": "investment-loans/index.html",
    "complaints": "feedback-and-complaints/index.html",
    "complaints.html": "feedback-and-complaints/index.html",
    "privacy": "privacy-policy/index.html",
    "privacy.html": "privacy-policy/index.html",
    "terms": "terms-and-conditions/index.html",
    "terms.html": "terms-and-conditions/index.html",
    "disclosures": "feedback-and-complaints/index.html",
    "disclosures.html": "feedback-and-complaints/index.html",
    "home-loans.html": "home-loans/index.html",
    "refinancing.html": "refinancing/index.html",
    "calculators.html": "calculators/index.html",
    "advanced-repayment": "mortgage-repayment-calculator/index.html",
    "advanced-repayment.html": "mortgage-repayment-calculator/index.html",
    "refinance-comparison": "loan-health-check/index.html",
    "refinance-comparison.html": "loan-health-check/index.html",
    "thank-you.html": "thank-you/index.html",
    "disclaimer": "terms-and-conditions/index.html",
    "disclaimer.html": "terms-and-conditions/index.html",
    "favicon.ico": "logo.webp"
  };

  // Prevent path traversal
  const relPath = pathname.replace(/^\/+/, "");
  const cleanRel = relPath.replace(/\/+$/, "");
  const safePath = path.normalize(path.join(ROOT, relPath));
  if (!safePath.startsWith(ROOT)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  if (fs.existsSync(safePath)) {
    const st = fs.statSync(safePath);
    if (st.isDirectory()) {
      const idx = path.join(safePath, "index.html");
      if (fs.existsSync(idx)) {
        sendFileWithRange(req, res, idx);
        return;
      }
    } else if (st.isFile()) {
      sendFileWithRange(req, res, safePath);
      return;
    }
  }

  // Check clean .html resolution (handles both /calculators and /calculators/)
  if (cleanRel) {
    const htmlCandidate = path.normalize(path.join(ROOT, cleanRel + ".html"));
    if (htmlCandidate.startsWith(ROOT) && fs.existsSync(htmlCandidate)) {
      sendFileWithRange(req, res, htmlCandidate);
      return;
    }
    const aliasTarget = ROUTE_ALIASES[cleanRel];
    if (aliasTarget) {
      const aliasPath = path.join(ROOT, aliasTarget);
      if (fs.existsSync(aliasPath)) {
        sendFileWithRange(req, res, aliasPath);
        return;
      }
    }
  }

  res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
  res.end("<!DOCTYPE html><html><body><h1>404 - Page Not Found</h1><p><a href='/'>Return Home</a></p></body></html>");
});

server.listen(PORT, HOST, () => {
  console.log(`TAYO Finance Brokers local replica listening at http://${HOST}:${PORT}/`);
});
