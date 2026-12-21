import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const TEMPLATE_DIRS = [
  "templates/01-personal-blog",
  "templates/02-saas-tool",
  "templates/03-crossborder-b2b",
  "templates/04-opensource-docs",
  "templates/05-content-ecommerce"
];

const HTML_POLLUTION_RE = /<!doctype\s+html|<html\b|<head\b|<body\b|<script\b/i;

let checks = 0;

function check(label, fn) {
  fn();
  checks += 1;
  console.log(`PASS  ${label}`);
}

check("package.json has zero runtime dependencies", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.equal(pkg.dependencies, undefined);
});

for (const dir of TEMPLATE_DIRS) {
  check(`${dir}/llms.txt exists, non-empty, Markdown heading, no HTML pollution`, () => {
    const p = path.join(root, dir, "llms.txt");
    const content = fs.readFileSync(p, "utf8").trim();
    assert.ok(content.length > 100, `${dir}/llms.txt is too short`);
    assert.ok(content.startsWith("# "), `${dir}/llms.txt must start with H1 (# )`);
    assert.doesNotMatch(content, HTML_POLLUTION_RE, `${dir}/llms.txt contains HTML tags`);
  });

  check(`${dir}/robots-ai-snippet.txt exists, non-empty, valid directives, no HTML pollution`, () => {
    const p = path.join(root, dir, "robots-ai-snippet.txt");
    const content = fs.readFileSync(p, "utf8").trim();
    assert.ok(content.length > 80, `${dir}/robots-ai-snippet.txt is too short`);
    assert.match(content, /User-agent:/i);
    assert.match(content, /OAI-SearchBot/);
    assert.match(content, /GPTBot/);
    assert.match(content, /ClaudeBot/);
    assert.match(content, /PerplexityBot/);
    assert.match(content, /Bytespider/);
    assert.doesNotMatch(content, HTML_POLLUTION_RE, `${dir}/robots-ai-snippet.txt contains HTML tags`);
  });
}

check("checklist/AI-READINESS-CHECKLIST.md exists with 10 numbered items and attribution", () => {
  const content = fs.readFileSync(path.join(root, "checklist/AI-READINESS-CHECKLIST.md"), "utf8");
  for (let i = 1; i <= 10; i++) {
    assert.match(content, new RegExp(`^${i}\\.\\s`, "m"), `Missing checklist item #${i}`);
  }
  assert.ok(content.includes("晏柯（月光AI工作室）"));
  assert.ok(content.includes("https://seo.xylzy.top/about/"));
});

check("README.md contains verified benchmark stats, all 5 template links, 3 ecosystem links, and author attribution", () => {
  const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
  assert.ok(readme.includes("2026-12-21"));
  assert.ok(readme.includes("9 / 30"));
  assert.ok(readme.includes("10,994 B"));
  assert.ok(readme.includes("1,940 B"));
  assert.ok(readme.includes("html-fallback"));
  assert.ok(readme.includes("晏柯（月光AI工作室）"));
  assert.ok(readme.includes("Yan Ke (Moonlight AI Studio)"));

  const requiredLinks = [
    "https://seo.xylzy.top/about/",
    "https://seo.xylzy.top/rank/",
    "https://seo.xylzy.top/",
    "https://github.com/stemyk8-ops/moonlens-seo-mcp",
    "https://github.com/marketplace/actions/moonlens-seo-ai-crawler-check",
    "./checklist/AI-READINESS-CHECKLIST.md",
    "./SHOWCASE.md"
  ];
  for (const link of requiredLinks) {
    assert.ok(readme.includes(link), `README.md missing required link: ${link}`);
  }
  for (const dir of TEMPLATE_DIRS) {
    assert.ok(readme.includes(`./${dir}/llms.txt`), `README.md missing link to ${dir}/llms.txt`);
    assert.ok(readme.includes(`./${dir}/robots-ai-snippet.txt`), `README.md missing link to ${dir}/robots-ai-snippet.txt`);
  }
});

check("SHOWCASE.md exists with verified initial sites, MoonLens link, and author attribution", () => {
  const showcase = fs.readFileSync(path.join(root, "SHOWCASE.md"), "utf8");
  assert.ok(showcase.includes("https://seo.xylzy.top/"));
  assert.ok(showcase.includes("https://seo.xylzy.top/llms.txt"));
  assert.ok(showcase.includes("https://www.bilibili.com/llms.txt"));
  assert.ok(showcase.includes("https://www.oschina.net/llms.txt"));
  assert.ok(showcase.includes("官方实测样本"));
  assert.ok(showcase.includes("晏柯（月光AI工作室）"));
  assert.ok(showcase.includes("https://seo.xylzy.top/about/"));
});

check(".github/PULL_REQUEST_TEMPLATE.md exists with PR checklist and MoonLens verification link", () => {
  const prTpl = fs.readFileSync(path.join(root, ".github/PULL_REQUEST_TEMPLATE.md"), "utf8");
  assert.ok(prTpl.includes("SHOWCASE.md"));
  assert.ok(prTpl.includes("https://seo.xylzy.top/"));
  assert.match(prTpl, /- \[ \]/);
});

console.log(`\nAll ${checks} checks passed.`);
