# 中文网站 `llms.txt` 标准写法与 AI 爬虫 `robots.txt` 模板指南

> **English Summary**: A practical Chinese guide and 5 ready-to-use `llms.txt` + AI crawler `robots.txt` templates for blogs, SaaS tools, cross-border B2B sites, open-source docs, and content/e-commerce sites — backed by a real offline benchmark of 30 global & Chinese websites (measured `2026-12-21`). Maintained by **Yan Ke (Moonlight AI Studio) / 晏柯（月光AI工作室）** ([About](https://seo.xylzy.top/about/)).

> 🏆 **中文独立站 `llms.txt` 名人堂**：已上线真实 `/llms.txt`？欢迎站长免费提 PR 登记你的网站上墙展示 → **[点击进入 SHOWCASE.md](./SHOWCASE.md)**（登记前推荐先用 [MoonLens SEO](https://seo.xylzy.top/) 一键验真）

---

## 一句话看懂 `llms.txt` 与「假 200（HTML 兜底页）」陷阱

- **`llms.txt` 是什么？** 放在网站根目录（`https://你的域名/llms.txt`）的纯文本 Markdown 索引文件，用「标题 + 一句话定位 + 核心页面链接」帮 ChatGPT、Claude、Perplexity、豆包等大模型更快看懂你的网站并准确引用。（注：它和 `robots.txt`、`sitemap.xml` 互补，并非 Google 收录强制项。）
- **为什么很多大站其实是「假 200」？** 很多单页应用（SPA）或网关会把所有不存在的路径统一重定向/回落到首页 HTML，导致请求 `/llms.txt` 时状态码虽然是 `HTTP 200`，但正文却是 `<!doctype html>...` 网页源码——AI 解析器拿到一堆 HTML 根本没法当 `llms.txt` 读。

---

## 2026-12-21 中英文 30 大热门网站实测精华表

以下数据全部来自 [MoonLens SEO 离线实测数据集](https://seo.xylzy.top/data/rank-data.json)（实测日期：`2026-12-21`，覆盖 15 个国际站 + 15 个中文站，零主观评价、不改动原始结果）：

- **真正上线有效 `llms.txt`**：仅 **9 / 30 家**（国际站 7 家 + 中文站 2 家）
- **中文站真上线代表**：**哔哩哔哩**（`10,994 B` / `10.7 KB`）、**开源中国**（`1,940 B` / `1.9 KB`）
- **中文站「HTML 兜底页（假 200）」实测**：**5 家**（掘金、Kimi、少数派、豆包、知乎）请求 `/llms.txt` 返回 HTTP 200 HTML 源码，判定为 `html-fallback`
- **存在主流 AI 爬虫 `Disallow` 拦截**：**2 / 30 家**（`github.com` 拦截 `Bytespider`；`www.reddit.com` 拦截全部 5 类 AI 爬虫）

| 排名 | 站点 | 分组 | `robots.txt` | `llms.txt` 实测状态 | 综合分 | 说明 |
| --- | --- | --- | --- | --- | --- | --- |
| #1 | Supabase (`supabase.com`) | 国际 | `200` | `200`（`97.0 KB` / `99,342 B`） | **100** | 5 大 AI 爬虫全 `Allow` |
| #2 | Cloudflare (`www.cloudflare.com`) | 国际 | `200` | `200`（`16.8 KB` / `17,173 B`） | **100** | 5 大 AI 爬虫全 `Allow` |
| #3 | Stripe Docs (`docs.stripe.com`) | 国际 | `200` | `200`（`98.7 KB` / `101,053 B`） | **80** | 5 大 AI 爬虫 `Partial` |
| #4 | Substack (`substack.com`) | 国际 | `200` | `200`（`20.8 KB` / `21,281 B`） | **80** | 5 大 AI 爬虫 `Partial` |
| #5 | Vercel (`vercel.com`) | 国际 | `200` | `200`（`15.3 KB` / `15,689 B`） | **80** | 5 大 AI 爬虫 `Partial` |
| #6 | 哔哩哔哩 (`www.bilibili.com`) | 中文 | `200` | `200`（`10.7 KB` / `10,994 B`） | **80** | 中文站真上线代表 |
| #7 | 开源中国 (`www.oschina.net`) | 中文 | `200` | `200`（`1.9 KB` / `1,940 B`） | **80** | 中文站精简模板代表 |
| #8 | Product Hunt (`www.producthunt.com`) | 国际 | `200` | `200`（`8.7 KB` / `8,877 B`） | **80** | 5 大 AI 爬虫 `Partial` |
| #9 | GitHub (`github.com`) | 国际 | `200` | `200`（`28.0 KB` / `28,658 B`） | **74** | `Bytespider: Disallow`，其余 `Partial` |
| #19 | 掘金 (`juejin.cn`) | 中文 | `200` | `html-fallback`（假 200） | **50** | `/llms.txt` 返回 HTML 兜底页 |
| #20 | Kimi (`kimi.moonshot.cn`) | 中文 | `200` | `html-fallback`（假 200） | **50** | `/llms.txt` 返回 HTML 兜底页 |
| #23 | 少数派 (`sspai.com`) | 中文 | `200` | `html-fallback`（假 200） | **50** | `/llms.txt` 返回 HTML 兜底页 |
| #26 | 豆包 (`www.doubao.com`) | 中文 | `200` | `html-fallback`（假 200） | **50** | `/llms.txt` 返回 HTML 兜底页 |
| #28 | 知乎 (`www.zhihu.com`) | 中文 | `200` | `html-fallback`（假 200） | **50** | `/llms.txt` 返回 HTML 兜底页 |
| #29 | Reddit (`www.reddit.com`) | 国际 | `200` | `403` | **20** | 5 大 AI 爬虫全部 `Disallow` |

👉 查看全部 30 站完整筛选榜与计分公式：[https://seo.xylzy.top/rank/](https://seo.xylzy.top/rank/)

---

## 5 套开箱即用的标准模板

按你的网站类型复制对应目录里的 `llms.txt` 与 `robots-ai-snippet.txt`，替换域名与文案即可上线：

| 场景 | 适用站点 | `llms.txt` 模板 | `robots.txt` AI 片段 |
| --- | --- | --- | --- |
| 01 个人博客 | 技术博主、个人专栏、独立写作站 | [templates/01-personal-blog/llms.txt](./templates/01-personal-blog/llms.txt) | [robots-ai-snippet.txt](./templates/01-personal-blog/robots-ai-snippet.txt) |
| 02 工具 / SaaS | 独立开发工具、效率应用、SaaS 官网 | [templates/02-saas-tool/llms.txt](./templates/02-saas-tool/llms.txt) | [robots-ai-snippet.txt](./templates/02-saas-tool/robots-ai-snippet.txt) |
| 03 跨境外贸 | B2B 工厂站、多语言独立站、海外获客站 | [templates/03-crossborder-b2b/llms.txt](./templates/03-crossborder-b2b/llms.txt) | [robots-ai-snippet.txt](./templates/03-crossborder-b2b/robots-ai-snippet.txt) |
| 04 开源 / 文档 | 开源库官网、SDK / API 文档站 | [templates/04-opensource-docs/llms.txt](./templates/04-opensource-docs/llms.txt) | [robots-ai-snippet.txt](./templates/04-opensource-docs/robots-ai-snippet.txt) |
| 05 社区 / 电商 | 内容社区、品牌商城（给摘要 + 控高频抓取） | [templates/05-content-ecommerce/llms.txt](./templates/05-content-ecommerce/llms.txt) | [robots-ai-snippet.txt](./templates/05-content-ecommerce/robots-ai-snippet.txt) |

📋 上线前必看 2 分钟 10 项自查清单：[checklist/AI-READINESS-CHECKLIST.md](./checklist/AI-READINESS-CHECKLIST.md)

---

## 3 步验证你的网站是否配置生效

改完文件上线后，按下面 3 步免费验证（零门槛，覆盖网页、AI 编辑器与 CI 流水线）：

1. **在线一键体检（免安装、3 秒出结果）**：打开 [https://seo.xylzy.top/](https://seo.xylzy.top/)，输入你的网站 URL，直接查看 4 维得分、7 类搜索/AI 爬虫红绿灯、`llms.txt` 是否被识别，还可一键导出 1200×630 体检分数卡。
2. **在 Cursor / Claude Desktop / Windsurf 里直接对话检测**：安装零后端本地 MCP Server [stemyk8-ops/moonlens-seo-mcp](https://github.com/stemyk8-ops/moonlens-seo-mcp)（已上架 Glama），直接让 AI 助手调用 `check_ai_readiness(url)` 与 `check_ai_crawlers(url)`。
3. **在 GitHub CI 里加一道自动门禁（防止发版误删）**：在工作流中引入免费 GitHub Action [MoonLens SEO & AI Crawler Check](https://github.com/marketplace/actions/moonlens-seo-ai-crawler-check)（`uses: stemyk8-ops/moonlens-seo-action@v1`），每次发布或每周定时巡检并输出 Step Summary。

---

## 本地校验本仓库模板

本仓库零第三方依赖（Node.js `>=18`），运行以下命令即可校验所有模板完整、无 HTML 污染及文档链接有效：

```bash
npm test
```

## 作者与许可

- **作者**：晏柯（月光AI工作室） / Yan Ke (Moonlight AI Studio)
- **实名实体主页**：[https://seo.xylzy.top/about/](https://seo.xylzy.top/about/)
- **开源协议**：[MIT](./LICENSE)
