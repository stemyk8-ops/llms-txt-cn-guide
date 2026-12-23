import dns from "node:dns/promises";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const AI_BOTS = ["GPTBot", "ClaudeBot", "PerplexityBot", "Bytespider", "OAI-SearchBot"];
export const TOOL_URL = "https://seo.xylzy.top";
export const AUTHOR_ZH = "晏柯 · MoonLens SEO";
export const AUTHOR_EN = "Yan Ke · MoonLens SEO";

const USER_AGENT = "MoonLensSEO-IssueBot/1.0 (+https://seo.xylzy.top)";
const TIMEOUT_MS = 10000;
const MAX_URL_LENGTH = 2048;
const MAX_COMMENT_LENGTH = 20000;
const MAX_BODY_BYTES = 512 * 1024;
const MAX_REDIRECTS = 5;

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".home.arpa", ".lan", ".localdomain"];

export function buildReplyMarker(commentId) {
  return `<!-- moonlens-audit-reply:${String(commentId)} -->`;
}

export function hasExistingReply(existingComments, commentId) {
  const marker = buildReplyMarker(commentId);
  return Array.isArray(existingComments) && existingComments.some((c) => typeof c?.body === "string" && c.body.includes(marker));
}

export function isPrivateIpv4(ip) {
  const parts = String(ip).split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && parts[2] === 2) return true; // 192.0.2.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a === 198 && b === 51 && parts[2] === 100) return true; // 198.51.100.0/24
  if (a === 203 && b === 0 && parts[2] === 113) return true; // 203.0.113.0/24
  if (a >= 224) return true; // multicast & reserved
  return false;
}

export function isPrivateIpv6(ip) {
  const normalized = String(ip).toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (!normalized) return true;
  if (normalized === "::" || normalized === "::1" || normalized === "0:0:0:0:0:0:0:1" || normalized === "0:0:0:0:0:0:0:0") {
    return true;
  }
  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (normalized.startsWith("::ffff:")) {
    const tail = normalized.slice(7);
    if (net.isIP(tail) === 4) {
      return isPrivateIpv4(tail);
    }
    const hexParts = tail.split(":");
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16);
      const lo = parseInt(hexParts[1], 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
        return isPrivateIpv4(ipv4);
      }
    }
    return true;
  }
  // fc00::/7 (unique local), fe80::/10 (link-local), ff00::/8 (multicast)
  const firstHextet = normalized.split(":")[0];
  if (firstHextet) {
    const val = parseInt(firstHextet, 16);
    if (!Number.isNaN(val)) {
      if ((val & 0xfe00) === 0xfc00) return true; // fc00::/7
      if ((val & 0xffc0) === 0xfe80) return true; // fe80::/10
      if ((val & 0xff00) === 0xff00) return true; // ff00::/8
    }
  }
  return false;
}

export function isPrivateIp(ip) {
  const clean = String(ip || "").replace(/^\[|\]$/g, "");
  const version = net.isIP(clean);
  if (version === 4) return isPrivateIpv4(clean);
  if (version === 6) return isPrivateIpv6(clean);
  return true;
}

function isObfuscatedNumericHost(hostname) {
  if (/^\d+$/.test(hostname)) return true; // decimal integer IP e.g. 2130706433
  if (/^0x[0-9a-f]+$/i.test(hostname)) return true; // hex IP e.g. 0x7f000001
  if (/^0[0-7]+(\.0?[0-7]+)*$/.test(hostname)) return true; // octal IP e.g. 0177.0.0.1
  return false;
}

export function validatePublicUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return { ok: false, reason: "empty", messageZh: "未检测到有效 URL。", messageEn: "No valid URL detected." };
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length > MAX_URL_LENGTH) {
    return {
      ok: false,
      reason: "too_long",
      messageZh: `URL 长度超过限制（最大 ${MAX_URL_LENGTH} 字符）。`,
      messageEn: `URL exceeds maximum allowed length (${MAX_URL_LENGTH} chars).`
    };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      reason: "invalid_url",
      messageZh: "URL 格式不合法，请提供完整的 http:// 或 https:// 地址。",
      messageEn: "Invalid URL format. Please provide a valid http:// or https:// URL."
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      ok: false,
      reason: "invalid_protocol",
      messageZh: "仅支持 http:// 或 https:// 协议。",
      messageEn: "Only http:// and https:// protocols are supported."
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      reason: "credentials_not_allowed",
      messageZh: "出于安全限制，不允许包含用户名或密码的 URL。",
      messageEn: "URLs with embedded credentials are not allowed."
    };
  }

  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    return {
      ok: false,
      reason: "port_not_allowed",
      messageZh: "出于安全限制，仅支持标准 HTTP(80) / HTTPS(443) 端口。",
      messageEn: "Only standard HTTP (80) and HTTPS (443) ports are allowed."
    };
  }

  const rawHost = parsed.hostname.toLowerCase();
  const host = rawHost.replace(/^\[|\]$/g, "");
  if (!host || host.length > 253) {
    return {
      ok: false,
      reason: "invalid_host",
      messageZh: "域名不合法或长度超限。",
      messageEn: "Invalid or overly long hostname."
    };
  }

  if (host === "localhost" || BLOCKED_HOST_SUFFIXES.some((s) => host.endsWith(s))) {
    return {
      ok: false,
      reason: "private_host",
      messageZh: "出于安全策略，拒绝检测本地或内网地址。",
      messageEn: "Local and private network hosts are blocked for security."
    };
  }

  if (isObfuscatedNumericHost(host)) {
    return {
      ok: false,
      reason: "private_host",
      messageZh: "出于安全策略，不支持数字/十六进制/八进制混淆 IP 地址。",
      messageEn: "Obfuscated numeric/hex/octal IP hosts are blocked for security."
    };
  }

  const ipVer = net.isIP(host);
  if (ipVer !== 0) {
    if (isPrivateIp(host)) {
      return {
        ok: false,
        reason: "private_ip",
        messageZh: "出于安全策略，拒绝检测内网或保留 IP 地址。",
        messageEn: "Private, loopback, or reserved IP addresses are blocked for security."
      };
    }
  } else {
    if (!host.includes(".") || !/^[a-z0-9.-]+$/.test(host) || host.startsWith(".") || host.endsWith(".") || host.includes("..")) {
      return {
        ok: false,
        reason: "invalid_host",
        messageZh: "域名格式不合法，请提交公网可访问的完整域名。",
        messageEn: "Invalid domain format. Please submit a publicly reachable domain."
      };
    }
  }

  return {
    ok: true,
    url: parsed.href,
    origin: parsed.origin,
    hostname: host
  };
}

export function extractTargetUrl(commentBody) {
  if (typeof commentBody !== "string" || !commentBody.trim()) {
    return { found: false };
  }
  const text = commentBody.slice(0, MAX_COMMENT_LENGTH);
  const match = text.match(/https?:\/\/[^\s<>()[\]"'`\u3000-\u303F\uFF00-\uFFEF]+/i);
  if (!match) {
    return { found: false };
  }
  const cleaned = match[0].replace(/[.,;:!?)\]}'"`]+$/, "");
  const validation = validatePublicUrl(cleaned);
  return {
    found: true,
    raw: cleaned,
    ...validation
  };
}

export async function assertPublicDns(hostname, lookupFn = dns.lookup) {
  if (net.isIP(hostname) !== 0) {
    if (isPrivateIp(hostname)) {
      throw new Error(`Blocked private IP: ${hostname}`);
    }
    return;
  }
  const records = await lookupFn(hostname, { all: true });
  if (!Array.isArray(records) || records.length === 0) {
    throw new Error(`DNS resolution returned no records for ${hostname}`);
  }
  for (const rec of records) {
    if (isPrivateIp(rec.address)) {
      throw new Error(`Blocked private resolved IP (${rec.address}) for ${hostname}`);
    }
  }
}

export function looksLikeHtml(text, contentType = "") {
  const ct = String(contentType || "").toLowerCase();
  const head = String(text || "").trimStart().slice(0, 256).toLowerCase();
  if (head.startsWith("<!doctype html") || head.startsWith("<html") || head.startsWith("<head") || head.startsWith("<meta")) {
    return true;
  }
  return ct.includes("text/html") && (head.includes("<html") || head.includes("<body") || head.includes("<script"));
}

export function parseRobotsGroups(robotsTxt) {
  const lines = String(robotsTxt || "").split(/\r?\n/);
  const groups = [];
  let currentAgents = [];
  let currentRules = [];
  let sawRule = false;

  const flush = () => {
    if (currentAgents.length) {
      groups.push({ agents: currentAgents, rules: currentRules });
    }
    currentAgents = [];
    currentRules = [];
    sawRule = false;
  };

  for (const originalLine of lines) {
    const line = originalLine.split("#")[0].trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim();

    if (key === "user-agent") {
      if (sawRule) flush();
      if (val) currentAgents.push(val.toLowerCase());
      continue;
    }
    if (key === "allow" || key === "disallow") {
      sawRule = true;
      currentRules.push({ type: key, path: val });
    }
  }
  flush();
  return groups;
}

export function evaluateCrawlerStatus(groups, botName) {
  if (!Array.isArray(groups)) return "Unknown";
  const target = botName.toLowerCase();
  const matchingAgents = groups.flatMap((g) => g.agents.filter((a) => a !== "*" && target.startsWith(a)));
  const longestAgent = Math.max(0, ...matchingAgents.map((a) => a.length));
  const exactGroups = longestAgent > 0
    ? groups.filter((g) => g.agents.some((a) => a !== "*" && a.length === longestAgent && target.startsWith(a)))
    : [];
  const starGroups = groups.filter((g) => g.agents.includes("*"));
  const applicable = exactGroups.length ? exactGroups : starGroups;

  if (!applicable.length) return "Default";
  const rules = applicable.flatMap((g) => g.rules);
  if (!rules.length) return "Default";

  const nonEmptyDisallows = rules.filter((r) => r.type === "disallow" && r.path !== "");
  const nonEmptyAllows = rules.filter((r) => r.type === "allow" && r.path !== "");
  const hasEmptyDisallow = rules.some((r) => r.type === "disallow" && r.path === "");

  const rootDisallowed = nonEmptyDisallows.some((r) => r.path === "/" || r.path === "/*");
  const rootAllowed = nonEmptyAllows.some((r) => r.path === "/" || r.path === "/*" || r.path === "/$");

  if (rootDisallowed && !rootAllowed) {
    const hasSubpathAllow = nonEmptyAllows.some((r) => r.path !== "/" && r.path !== "/*");
    return hasSubpathAllow ? "Partial" : "Disallow";
  }
  if (nonEmptyDisallows.length > 0) return "Partial";
  if (rootAllowed || hasEmptyDisallow || nonEmptyAllows.length > 0) return "Allow";
  return "Default";
}

export function calculateScore({ robotsReadable, llmsAvailable, crawlers }) {
  const robotsScore = robotsReadable ? 20 : 0;
  const llmsScore = llmsAvailable ? 30 : 0;
  const botPoints = { Allow: 10, Default: 8, Partial: 6, Unknown: 0, Disallow: 0 };
  let crawlerScore = 0;
  for (const bot of AI_BOTS) {
    crawlerScore += botPoints[crawlers?.[bot]] ?? 0;
  }
  return robotsScore + llmsScore + crawlerScore;
}

async function readBodyCapped(res, maxBytes = MAX_BODY_BYTES) {
  if (!res.body) return "";
  const chunks = [];
  let total = 0;
  for await (const chunk of res.body) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    if (total + buf.length > maxBytes) {
      chunks.push(buf.subarray(0, maxBytes - total));
      total = maxBytes;
      break;
    }
    chunks.push(buf);
    total += buf.length;
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function safeFetchPublic(targetUrl, { fetchImpl = fetch, lookupFn = dns.lookup } = {}) {
  let currentUrl = targetUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const validated = validatePublicUrl(currentUrl);
    if (!validated.ok) {
      return { ok: false, status: "blocked-redirect", text: "", contentType: "", bytes: 0 };
    }
    try {
      await assertPublicDns(validated.hostname, lookupFn);
    } catch {
      return { ok: false, status: "blocked-dns", text: "", contentType: "", bytes: 0 };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetchImpl(currentUrl, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": USER_AGENT,
          "Accept": "text/plain, text/markdown, */*;q=0.5"
        }
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) {
          return { ok: false, status: res.status, text: "", contentType: "", bytes: 0 };
        }
        currentUrl = new URL(location, currentUrl).href;
        continue;
      }

      const text = await readBodyCapped(res, MAX_BODY_BYTES);
      const contentType = res.headers.get("content-type") || "";
      const bytes = Buffer.byteLength(text, "utf8");
      return { ok: true, status: res.status, text, contentType, bytes, finalUrl: currentUrl };
    } catch (err) {
      const isTimeout =
        err?.name === "AbortError" ||
        err?.name === "TimeoutError" ||
        /timeout|abort/i.test(String(err?.message || ""));
      return { ok: false, status: isTimeout ? "timeout" : "error", text: "", contentType: "", bytes: 0 };
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, status: "too-many-redirects", text: "", contentType: "", bytes: 0 };
}

export async function auditTargetOrigin(origin, deps = {}) {
  const [robotsRes, llmsRes] = await Promise.all([
    safeFetchPublic(`${origin}/robots.txt`, deps),
    safeFetchPublic(`${origin}/llms.txt`, deps)
  ]);

  let robotsStatus = robotsRes.status;
  let robotsReadable = false;
  let groups = null;
  if (robotsRes.ok && robotsRes.status === 200) {
    if (looksLikeHtml(robotsRes.text, robotsRes.contentType) && !/user-agent\s*:/i.test(robotsRes.text)) {
      robotsStatus = "html-fallback";
    } else {
      robotsReadable = true;
      groups = parseRobotsGroups(robotsRes.text);
    }
  }

  let llmsStatus = llmsRes.status;
  let llmsAvailable = false;
  let llmsBytes = 0;
  let llmsLines = 0;
  let llmsHasH1 = false;
  let llmsLinkCount = 0;
  if (llmsRes.ok && llmsRes.status === 200) {
    if (looksLikeHtml(llmsRes.text, llmsRes.contentType) || llmsRes.bytes === 0) {
      llmsStatus = llmsRes.bytes === 0 ? "empty" : "html-fallback";
    } else {
      llmsAvailable = true;
      llmsBytes = llmsRes.bytes;
      const nonEmptyLines = llmsRes.text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      llmsLines = nonEmptyLines.length;
      llmsHasH1 = /^#\s+\S+/m.test(llmsRes.text);
      const mdLinks = llmsRes.text.match(/\[[^\]]+\]\(https?:\/\/[^)]+\)/g) || [];
      const rawLinks = llmsRes.text.match(/https?:\/\/[^\s)]+/g) || [];
      llmsLinkCount = Math.max(mdLinks.length, rawLinks.length);
    }
  }

  const crawlers = {};
  for (const bot of AI_BOTS) {
    crawlers[bot] = robotsReadable ? evaluateCrawlerStatus(groups, bot) : "Unknown";
  }

  const hasAiBlock = AI_BOTS.some((bot) => crawlers[bot] === "Disallow");
  const blockedBots = AI_BOTS.filter((bot) => crawlers[bot] === "Disallow");
  const score = calculateScore({ robotsReadable, llmsAvailable, crawlers });

  return {
    origin,
    checkedAt: new Date().toISOString(),
    robotsStatus,
    robotsReadable,
    llmsStatus,
    llmsAvailable,
    llmsBytes,
    llmsLines,
    llmsHasH1,
    llmsLinkCount,
    crawlers,
    hasAiBlock,
    blockedBots,
    score
  };
}

function buildRecommendations(result) {
  const zh = [];
  const en = [];

  if (!result.robotsReadable) {
    zh.push(`**补齐可读的 \`robots.txt\`**：当前 \`/robots.txt\` 状态为 \`${result.robotsStatus}\`，建议在站点根目录返回 \`200 OK\` 的纯文本 \`robots.txt\`。`);
    en.push(`**Provide a readable \`robots.txt\`**: \`/robots.txt\` returned \`${result.robotsStatus}\`. Serve a valid \`text/plain\` \`/robots.txt\` with HTTP 200.`);
  }

  if (result.hasAiBlock) {
    const bots = result.blockedBots.join(", ");
    zh.push(`**复核 AI 爬虫封禁策略**：当前明确 \`Disallow\` 了 ${bots}；若希望被 AI 搜索引用，可放行检索类爬虫（如 \`OAI-SearchBot\`、\`PerplexityBot\`）。`);
    en.push(`**Review AI crawler blocks**: Currently blocking ${bots}. If you want AI search visibility, consider allowing search/citation bots (\`OAI-SearchBot\`, \`PerplexityBot\`).`);
  }

  if (result.llmsStatus === "html-fallback") {
    zh.push("**修复 `llms.txt` 假 200（HTML 兜底页）**：当前请求 `/llms.txt` 返回了 HTML 页面而非纯文本，请检查 SPA/CDN 路由重写规则并放行静态 `llms.txt`。");
    en.push("**Fix fake-200 HTML fallback on `/llms.txt`**: `/llms.txt` returned an HTML page instead of plain Markdown/text. Bypass SPA/CDN fallback routing for `/llms.txt`.");
  } else if (!result.llmsAvailable) {
    zh.push(`**新增根目录 \`/llms.txt\`**：当前状态为 \`${result.llmsStatus}\`，可直接套用本仓库 \`templates/\` 下的 5 套中文模板快速上线。`);
    en.push(`**Add \`/llms.txt\` at site root**: Current status is \`${result.llmsStatus}\`. You can start from the templates in this repository's \`templates/\` directory.`);
  } else {
    if (!result.llmsHasH1 || result.llmsLinkCount === 0) {
      zh.push("**完善 `llms.txt` 结构可读性**：建议补充 `# 网站名称` 一级标题、一句话简介（`>` 引用块）以及核心文档 Markdown 链接，便于大模型解析。");
      en.push("**Improve `llms.txt` readability**: Include a `# Site Name` H1 heading, a concise blockquote summary, and structured Markdown links to key pages.");
    }
  }

  if (zh.length === 0) {
    zh.push("当前 `robots.txt`、`llms.txt` 与五大 AI 爬虫策略均表现良好，建议定期复测防止改版回退。");
    en.push("`robots.txt`, `llms.txt`, and AI crawler policies look healthy. Re-check periodically after site or CDN updates.");
  }

  return { zh, en };
}

export function formatAuditReply(result, { commentId = "0", authorLogin = "" } = {}) {
  const marker = buildReplyMarker(commentId);
  const mention = authorLogin ? `@${authorLogin} ` : "";
  const recs = buildRecommendations(result);

  const llmsSummaryZh = result.llmsAvailable
    ? `✅ 有效（\`${result.llmsStatus}\`，${result.llmsBytes} bytes，${result.llmsLines} 行，H1：${result.llmsHasH1 ? "有" : "无"}，链接数：${result.llmsLinkCount}）`
    : result.llmsStatus === "html-fallback"
      ? "❌ 假 200（返回 HTML 兜底页）"
      : `❌ 不可用（\`${result.llmsStatus}\`）`;

  const llmsSummaryEn = result.llmsAvailable
    ? `✅ Valid (\`${result.llmsStatus}\`, ${result.llmsBytes} bytes, ${result.llmsLines} lines, H1: ${result.llmsHasH1 ? "Yes" : "No"}, links: ${result.llmsLinkCount})`
    : result.llmsStatus === "html-fallback"
      ? "❌ Fake 200 (HTML fallback)"
      : `❌ Unavailable (\`${result.llmsStatus}\`)`;

  const robotsSummaryZh = result.robotsReadable
    ? `✅ 可读（\`${result.robotsStatus}\`）`
    : `❌ 不可读（\`${result.robotsStatus}\`）`;

  const robotsSummaryEn = result.robotsReadable
    ? `✅ Readable (\`${result.robotsStatus}\`)`
    : `❌ Unreadable (\`${result.robotsStatus}\`)`;

  const crawlerRows = AI_BOTS.map((bot) => `| \`${bot}\` | \`${result.crawlers[bot] || "Unknown"}\` |`).join("\n");

  return `${marker}
${mention}已完成目标站点 **\`${result.origin}\`** 的 AI 爬虫与 \`llms.txt\` 自动体检：

### 📊 体检总览 / Audit Summary

- **检测目标 / Target**：\`${result.origin}\`
- **检测时间 / Checked At**：\`${result.checkedAt}\`
- **AI 就绪得分 / Readiness Score**：**${result.score} / 100**
- **\`robots.txt\`**：${robotsSummaryZh} ｜ ${robotsSummaryEn}
- **\`llms.txt\`**：${llmsSummaryZh} ｜ ${llmsSummaryEn}
- **AI 爬虫封禁 / AI Crawler Block**：${result.hasAiBlock ? `⚠️ 有封禁（${result.blockedBots.join(", ")}）` : "✅ 无封禁 / None"}

### 🤖 五大 AI 爬虫策略 / AI Crawler Policies

| Crawler | Policy |
| --- | --- |
${crawlerRows}

### 💡 改进建议（中文）

${recs.zh.map((line) => `- ${line}`).join("\n")}

### 💡 Recommendations (English)

${recs.en.map((line) => `- ${line}`).join("\n")}

---

- 🌐 **免费在线完整体检（含 JSON-LD / 元数据 / 一键修复代码生成）**：${TOOL_URL}
- ✍️ **署名**：${AUTHOR_ZH} / ${AUTHOR_EN}
`;
}

export function formatRejectedReply(validation, { commentId = "0", authorLogin = "" } = {}) {
  const marker = buildReplyMarker(commentId);
  const mention = authorLogin ? `@${authorLogin} ` : "";
  return `${marker}
${mention}未能执行本次自动体检：

- **原因（中文）**：${validation.messageZh}
- **Reason (English)**: ${validation.messageEn}

请在本 Issue 下贴出一个**公网可访问**的 \`https://\` 网站地址（例如 \`https://example.com\`），机器人会自动为你检测 \`robots.txt\`、五大 AI 爬虫策略与 \`llms.txt\`（含防假 200 校验）。

---

- 🌐 **在线完整体检入口**：${TOOL_URL}
- ✍️ **署名**：${AUTHOR_ZH} / ${AUTHOR_EN}
`;
}

async function githubApi(endpoint, { token, method = "GET", body = null } = {}) {
  const res = await fetch(`https://api.github.com${endpoint}`, {
    method,
    headers: {
      "Authorization": `Bearer ${token}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": USER_AGENT,
      ...(body ? { "Content-Type": "application/json; charset=utf-8" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub API ${method} ${endpoint} failed (HTTP ${res.status}): ${errText.slice(0, 300)}`);
  }
  return res.json();
}

async function listIssueComments({ repo, issueNumber, token }) {
  const all = [];
  for (let page = 1; page <= 5; page++) {
    const batch = await githubApi(`/repos/${repo}/issues/${issueNumber}/comments?per_page=100&page=${page}`, { token });
    if (!Array.isArray(batch) || batch.length === 0) break;
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

async function runFromGitHubEnv() {
  const token = process.env.GITHUB_TOKEN || "";
  const repo = process.env.GITHUB_REPOSITORY || "";
  const targetIssue = String(process.env.AUDIT_ISSUE_NUMBER || "1");
  const issueNumber = String(process.env.ISSUE_NUMBER || "");
  const commentId = String(process.env.COMMENT_ID || "");
  const commentBody = process.env.COMMENT_BODY || "";
  const authorLogin = process.env.COMMENT_AUTHOR || "";
  const authorType = process.env.COMMENT_AUTHOR_TYPE || "";

  if (issueNumber !== targetIssue) {
    console.log(`Skipping: issue #${issueNumber} != target issue #${targetIssue}`);
    return;
  }
  if (authorType === "Bot" || authorLogin.endsWith("[bot]") || commentBody.includes("<!-- moonlens-audit-reply:")) {
    console.log(`Skipping bot or self comment (${authorLogin})`);
    return;
  }

  const extracted = extractTargetUrl(commentBody);
  if (!extracted.found) {
    console.log("No http:// or https:// URL found in comment; skipping.");
    return;
  }

  if (!token || !repo) {
    throw new Error("Missing GITHUB_TOKEN or GITHUB_REPOSITORY environment variables.");
  }

  const existing = await listIssueComments({ repo, issueNumber, token });
  if (hasExistingReply(existing, commentId)) {
    console.log(`Comment ${commentId} already replied; skipping duplicate.`);
    return;
  }

  let replyBody;
  if (!extracted.ok) {
    console.log(`Rejected URL (${extracted.reason}): ${extracted.raw}`);
    replyBody = formatRejectedReply(extracted, { commentId, authorLogin });
  } else {
    console.log(`Auditing ${extracted.origin} for comment ${commentId} by @${authorLogin}...`);
    const result = await auditTargetOrigin(extracted.origin);
    replyBody = formatAuditReply(result, { commentId, authorLogin });
  }

  const posted = await githubApi(`/repos/${repo}/issues/${issueNumber}/comments`, {
    token,
    method: "POST",
    body: { body: replyBody }
  });
  console.log(`Posted audit reply: ${posted.html_url}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runFromGitHubEnv().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
