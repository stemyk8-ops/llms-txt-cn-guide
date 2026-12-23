import test from "node:test";
import assert from "node:assert/strict";

import {
  extractTargetUrl,
  validatePublicUrl,
  isPrivateIp,
  hasExistingReply,
  buildReplyMarker,
  formatAuditReply,
  formatRejectedReply,
  calculateScore,
  parseRobotsGroups,
  evaluateCrawlerStatus
} from "../scripts/issue_audit_bot.mjs";

test("extractTargetUrl extracts first valid public http/https URL from mixed Chinese/Markdown comments", () => {
  const res1 = extractTargetUrl("帮忙测一下我的博客 https://seo.xylzy.top/rank/，谢谢！");
  assert.equal(res1.found, true);
  assert.equal(res1.ok, true);
  assert.equal(res1.origin, "https://seo.xylzy.top");

  const res2 = extractTargetUrl("Check [site](https://example.com/docs) and https://second.example.org");
  assert.equal(res2.found, true);
  assert.equal(res2.ok, true);
  assert.equal(res2.origin, "https://example.com");

  const res3 = extractTargetUrl("没有网址的普通讨论评论");
  assert.equal(res3.found, false);
});

test("validatePublicUrl blocks localhost, private IPv4/IPv6, link-local, obfuscated IPs, credentials, and bad ports", () => {
  const blocked = [
    "http://localhost/test",
    "https://sub.localhost/",
    "http://127.0.0.1/",
    "http://127.0.1.1/admin",
    "http://10.0.0.1/",
    "http://192.168.1.1/",
    "http://172.16.0.1/",
    "http://172.31.255.254/",
    "http://169.254.169.254/latest/meta-data/",
    "http://0.0.0.0/",
    "http://[::1]/",
    "http://[fd00::1]/",
    "http://[fe80::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[::ffff:192.168.1.1]/",
    "http://2130706433/",
    "http://0x7f000001/",
    "http://myservice.local/",
    "http://api.internal/",
    "https://user:pass@example.com/",
    "https://example.com:22/",
    "https://example.com:6379/",
    "ftp://example.com/file",
    `https://example.com/${"a".repeat(2100)}`
  ];

  for (const url of blocked) {
    const res = validatePublicUrl(url);
    assert.equal(res.ok, false, `Expected blocked URL: ${url}`);
  }

  assert.equal(isPrivateIp("172.32.0.1"), false);
  assert.equal(validatePublicUrl("https://172.32.0.1/").ok, true);
  assert.equal(validatePublicUrl("https://seo.xylzy.top").ok, true);
});

test("hasExistingReply detects duplicate reply marker for the same comment", () => {
  const comments = [
    { id: 10, body: "https://seo.xylzy.top" },
    { id: 11, body: `${buildReplyMarker(10)}\nReport content` }
  ];
  assert.equal(hasExistingReply(comments, 10), true);
  assert.equal(hasExistingReply(comments, 12), false);
});

test("robots.txt parser and score calculation match MoonLens SEO scoring", () => {
  const groups = parseRobotsGroups("User-agent: *\nAllow: /\nUser-agent: Bytespider\nDisallow: /\n");
  assert.equal(evaluateCrawlerStatus(groups, "GPTBot"), "Allow");
  assert.equal(evaluateCrawlerStatus(groups, "Bytespider"), "Disallow");
  const score = calculateScore({
    robotsReadable: true,
    llmsAvailable: true,
    crawlers: {
      GPTBot: "Allow",
      ClaudeBot: "Allow",
      PerplexityBot: "Allow",
      Bytespider: "Disallow",
      "OAI-SearchBot": "Allow"
    }
  });
  assert.equal(score, 90);
});

test("formatAuditReply and formatRejectedReply produce bilingual markdown with required link and signature", () => {
  const auditReport = formatAuditReply(
    {
      origin: "https://example.com",
      checkedAt: "2026-12-23T12:00:00.000Z",
      robotsStatus: 200,
      robotsReadable: true,
      llmsStatus: "html-fallback",
      llmsAvailable: false,
      llmsBytes: 0,
      llmsLines: 0,
      llmsHasH1: false,
      llmsLinkCount: 0,
      crawlers: {
        GPTBot: "Allow",
        ClaudeBot: "Allow",
        PerplexityBot: "Allow",
        Bytespider: "Disallow",
        "OAI-SearchBot": "Allow"
      },
      hasAiBlock: true,
      blockedBots: ["Bytespider"],
      score: 60
    },
    { commentId: "999", authorLogin: "tester" }
  );

  assert.ok(auditReport.includes("<!-- moonlens-audit-reply:999 -->"));
  assert.ok(auditReport.includes("@tester"));
  assert.ok(auditReport.includes("60 / 100"));
  assert.ok(auditReport.includes("假 200"));
  assert.ok(auditReport.includes("Fake 200"));
  assert.ok(auditReport.includes("https://seo.xylzy.top"));
  assert.ok(auditReport.includes("晏柯 · MoonLens SEO"));
  assert.ok(auditReport.includes("Yan Ke · MoonLens SEO"));
  assert.ok(!auditReport.includes("月光AI工作室"));

  const rejected = formatRejectedReply(validatePublicUrl("http://127.0.0.1"), {
    commentId: "1000",
    authorLogin: "tester"
  });
  assert.ok(rejected.includes("<!-- moonlens-audit-reply:1000 -->"));
  assert.ok(rejected.includes("https://seo.xylzy.top"));
  assert.ok(rejected.includes("晏柯 · MoonLens SEO"));
  assert.ok(!rejected.includes("月光AI工作室"));
});
