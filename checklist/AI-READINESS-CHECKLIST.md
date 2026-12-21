# 中文网站 AI 可见性（llms.txt + robots.txt）上线前 2 分钟自查清单

> 整理：晏柯（月光AI工作室） · [实名主页](https://seo.xylzy.top/about/) · 在线免费体检：[MoonLens SEO](https://seo.xylzy.top/)

上线前按以下 10 项逐一勾选，2 分钟即可避开 90% 的「以为配好了其实没生效」坑：

1. **路径必须放在域名根目录**：确认可通过 `https://你的域名/llms.txt` 与 `https://你的域名/robots.txt` 直接访问（子目录路径通常不会被自动发现）。
2. **杜绝 SPA / Nginx 兜底页返回「假 200」**：用 `curl -i https://你的域名/llms.txt` 查看返回体开头，确认是 `# 标题` 纯文本，而**不是** `<!doctype html>` 或站点首页 HTML（2026-12-21 实测中有 5 家知名中文站踩了这个坑）。
3. **返回正确的 `Content-Type` 与 UTF-8 编码**：建议响应头为 `Content-Type: text/plain; charset=utf-8`（或 `text/markdown; charset=utf-8`），避免中文在浏览器或解析器中乱码。
4. **控制 `llms.txt` 体积，保持高信噪比**：首页摘要型 `llms.txt` 建议控制在 2 KB–30 KB 以内，用 `# 标题` + `> 一句话定位` + `## 分组` + `- [标题](URL): 一句话说明` 的简洁 Markdown 结构；若文档极长可另建 `/llms-full.txt`。
5. **所有链接必须是可公开访问的绝对 HTTPS URL**：不要放需要登录才能看的后台链接、localhost 链接或 404 死链。
6. **检查 `robots.txt` 是否被全局 `Disallow: /` 误拦**：核对 `User-agent: *` 下有没有不小心写死 `Disallow: /`，导致所有搜索与 AI 爬虫全军覆没。
7. **区分「AI 训练爬虫」与「AI 搜索引用爬虫」**：例如 OpenAI 区分 `GPTBot`（训练）与 `OAI-SearchBot`（搜索引用）；如果只想控训练但想被 AI 搜索引用，不要一刀切全拦。
8. **在 `robots.txt` 末尾声明 `Sitemap:`**：填写完整绝对地址（如 `Sitemap: https://你的域名/sitemap.xml`），且确保 `sitemap.xml` 本身返回 HTTP 200。
9. **核对 CDN / WAF / 防火墙没有拦截合法爬虫**：很多站点 `robots.txt` 写了 `Allow: /`，但 WAF 直接返回 HTTP 403；务必用外部工具实测 HTTP 状态码。
10. **上线后跑一次端到端自动化复测**：用 [MoonLens SEO](https://seo.xylzy.top/) 跑一次免费体检，或在 CI 中挂上 [MoonLens SEO GitHub Action](https://github.com/marketplace/actions/moonlens-seo-ai-crawler-check) 防止后续发版误删文件。
