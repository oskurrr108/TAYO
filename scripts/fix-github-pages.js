#!/usr/bin/env node
"use strict";

/*
 * Makes the static site work both from a domain root (local server / custom
 * domain) and from a GitHub Pages project path such as /TAYO/.
 *
 * HTML gets page-relative URLs, so the same files work at any mount path and
 * in-page "#anchor" links keep working. Stylesheet url()s are made relative to
 * the CSS file itself.
 *
 * Safe to run repeatedly.
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const BASE_ID = "tayo-base";

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if ([".git", "node_modules"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

function depthPrefix(file) {
  const rel = path.relative(ROOT, file);
  const depth = rel.split(path.sep).length - 1;
  return depth === 0 ? "./" : "../".repeat(depth);
}

function fixHtml(file, counter) {
  const before = fs.readFileSync(file, "utf8");
  let html = before;

  // Remove the retired runtime <base> injection if it is still present.
  html = html.replace(new RegExp('<base id="' + BASE_ID + '"[^>]*>\\s*', "i"), "");
  html = html.replace(/<script>[^<]*tayo-base[^<]*<\/script>\s*/i, "");

  const prefix = depthPrefix(file);
  html = html.replace(
    /\b(src|href|action|poster|data-[a-z0-9-]+)=("|')\/(?!\/)/gi,
    (match, attr, quote) => attr + "=" + quote + prefix
  );

  if (html !== before) {
    fs.writeFileSync(file, html);
    counter.html = (counter.html || 0) + 1;
  }
}

function fixCss(file, counter) {
  const before = fs.readFileSync(file, "utf8");
  const after = before
    .replace(/(url\(\s*['"]?)\/assets\//gi, "$1../")
    .replace(/(url\(\s*['"]?)\/(media|img|fonts|webfonts)\//gi, "$1../../$2/");
  if (after !== before) {
    fs.writeFileSync(file, after);
    counter.css = (counter.css || 0) + 1;
  }
}

function main() {
  const counter = {};
  const files = walk(ROOT);

  for (const file of files) {
    if (file.endsWith(".html")) fixHtml(file, counter);
    else if (file.endsWith(".css") && file.startsWith(path.join(ROOT, "assets", "css"))) {
      fixCss(file, counter);
    }
  }

  const noJekyll = path.join(ROOT, ".nojekyll");
  if (!fs.existsSync(noJekyll)) {
    fs.writeFileSync(noJekyll, "");
    counter.nojekyll = 1;
  }

  console.log("Static hosting URL fixes applied:", counter);
}

main();
