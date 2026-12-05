# 游舱 PlayDock (`playdock.top`) 90 天运营推广、SEO、GEO 与 AdSense 变现总计划

> 适用站点：`https://playdock.top`（主站前台） · `https://sandbox.playdock.top`（跨源独立游戏沙箱） · `/admin`（运营管理台）  
> 目标：完成 **Google Search Console (GSC) 索引闭环 + Google AdSense 过审变现 + SEO 关键词矩阵 + GEO（AI 搜索引擎引用霸屏）+ 多渠道冷启动拉新**。

---

## 一、 平台定位与双轨变现模型（Positioning & Dual Monetization）

### 1.1 核心差异化卖点
* **免下载秒玩 + 硬件掌机美学**：区别于满屏弹窗的传统小游戏站，PlayDock 3.0 采用战术碳黑（Tactical Industrial Deck）设计，无紫渐变、零 CLS 偏移、支持 `⌘K` 全局快搜与「随机开一局（Surprise）」。
* **独立跨源安全沙箱 (`sandbox.playdock.top`)**：PlayDock 原创游戏包（`neon-breaker`、`orbit-defender`、`pulse-2048`、`hyper-snake`、`reflex-grid`、`memory-matrix`）与主站隔离运行，支持自动化健康巡检与一键玩家报错工单。
* **中英双语自动路由**：默认面向全球高 RPM 英文市场（`/`、`/category/{slug}`、`/games/{slug}`），同时原生支持简体中文（`?lang=zh` + 双向 `hreflang`），兼顾欧美高单价广告流与国内/华语摸鱼与轻游戏需求。

### 1.2 双轨变现结构
| 变现通道 | 承载位置 | 适用流量 | 预期 RPM 区间 | 合规协同原则 |
| :--- | :--- | :--- | :--- | :--- |
| **Google AdSense（页面展示 + 自动广告）** | 首页大厅、分类频道页、剧场详情底部及右侧栏 | 美/英/加/澳/德（Tier-1）+ 日韩港台 + 全球长尾 | Tier-1 英文 **$4 – $12**；全球混流 **$1.5 – $4.5** | 全屏模式自动隐藏手写广告位；广告框与游戏 iframe 保持明显间距并标注 `Advertisement`，杜绝误触惩罚 |
| **GameDistribution 官方 SDK 分成** | GD 授权 HTML5/WebGL 游戏内部前贴/中插/激励视频 | 所有进入 GD 游戏的玩家（已自动注入 `gd_sdk_referrer_url`） | 按 GD 官方有效展示分成 | 遵守 GD 要求：页面广告不得遮挡或叠盖游戏主画布，务必在 `/ads.txt` 追加 GD 授权行 |

---

## 二、 Google Search Console & Google AdSense 实操接入 SOP

所有配置能力均已集成到 `https://playdock.top/admin` -> **「SEO · GEO · 变现」** 面板，**保存即时生效，无需重编 Docker 镜像**。

### 2.1 Google Search Console (GSC) 接入步骤（5 分钟完成）
1. 登录 [Google Search Console](https://search.google.com/search-console/)，选择 **「网址前缀」** 添加 `https://playdock.top`（若使用 Cloudflare DNS 托管，也可同时添加 **「网域」** 资源并通过 TXT 记录验证）。
2. 在验证方式中选择 **「HTML 标记（HTML tag）」**，复制整段 `<meta name="google-site-verification" content="..." />`（或纯 token）。
3. 打开 `https://playdock.top/admin` -> 左侧导航 **「SEO · GEO · 变现」** -> 粘贴至 **Google Search Console HTML 标记** 输入框 -> 点击保存。
4. 回到 GSC 点击 **「验证」**（可通过 `curl -fsS https://playdock.top | grep google-site-verification` 确认标签已渲染）。
5. 验证通过后，在 GSC 左侧 **「站点地图 (Sitemaps)」** 提交：
   * `sitemap.xml`（完整地址 `https://playdock.top/sitemap.xml`）
6. 同时在同一后台面板填写 **Bing Webmaster (`msvalidate.01`)**，并点击 **「一键推送全站 URL 到 IndexNow (Bing / ChatGPT)」**，立刻触发 Bing 与 ChatGPT Search 索引管线。

### 2.2 Google AdSense 接入与送审 10 项必过清单（Pre-Approval Checklist）

> **关键原则**：**先补齐游戏规模与自然收录，再点提交审核**，避免触发 "Low Value Content（低价值内容）" 拒审周期（通常每次拒审需冷却 2–4 周）。

送审前请逐项确认以下 **10 项清单**：
1. **丰富度达标（当前 30 款 -> 目标 60–100 款已上架）**：在 `/admin` -> **「GD 正版片源库」** 按分类（Action / Racing / Shooting / Puzzle / Sports）分批同步高评分且支持触屏的精品游戏，保持至少 60 款 `published` 游戏。
2. **每款游戏具备完整图文与操作指南**：系统已内置全套规格表（Developer / Compatibility / Access）、3 步操作指南与 4 条游戏 FAQ；对自研游戏已扩充 200+ 字中英双语简介。
3. **必备信任页面（E-E-A-T）全部上线可访问**：
   * `https://playdock.top/about`（平台架构、沙箱机制与正版来源）
   * `https://playdock.top/privacy`（含 Google AdSense / DoubleClick Cookie 披露及退订链接）
   * `https://playdock.top/terms`（服务条款）
   * `https://playdock.top/contact`（支持邮箱、独立开发者投稿及 DMCA 版权撤下机制）
4. **隐私同意弹窗与非个性化广告支持**：前台已内置 `CookieConsentBanner`（选择「仅必要 Cookie」时自动设置 `requestNonPersonalizedAds = 1`）。
5. **分类独立落地页就绪**：`/category/[slug]` 提供独立 H1、分类导语、统计数据与 FAQ，避免纯 JS 筛选导致的「空壳页」。
6. **GSC 已稳定收录 >= 30 个页面**：提交 `sitemap.xml` 约 7–14 天后，在 GSC「网页索引」确认首页、分类页及核心游戏详情页正常收录、无 404/软 404。
7. **无死链与不可嵌入源**：在 `/admin` 运行一次 **「全量外链巡检」**，将返回 `blocked` 或 `error` 的游戏下架或替换，确保访客点击即玩。
8. **Cloudflare 防护放行爬虫**：在 Cloudflare Dashboard -> Security -> Bots 中确认未开启拦截已知搜索引擎与广告审核爬虫的规则（确保放行 `Googlebot`、`Mediapartners-Google`、`AdsBot-Google`、`OAI-SearchBot`、`PerplexityBot`）。
9. **绑定 AdSense 账号并同步 `ads.txt`**：
   * 在 [Google AdSense](https://adsense.google.com/) 提交网站 `playdock.top`。
   * 复制 `ca-pub-XXXXXXXXXXXXXXXX` 填入 `/admin` -> **「SEO · GEO · 变现」** -> 开启 **「启用 AdSense」** 与 **「自动广告 (Auto Ads)」**，保存。
   * 验证 `https://playdock.top/ads.txt` 返回 `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`。
10. **审核通过后再开启手动广告位（Slot ID）**：审核通过后在 AdSense 后台创建 4 个自适应单元（首页横幅、分类横幅、游戏详情底部、详情页右侧栏 300×250），将数字 Slot ID 填入 `/admin` 对应输入框即可无重启上线。

---

## 三、 SEO 增长矩阵与关键词策略（90-Day SEO Playbook）

### 3.1 四层关键词金字塔
1. **品牌与导航词（Brand）**：`PlayDock`、`游舱 PlayDock`、`playdock.top`
2. **品类聚合词（`/category/[slug]` 承接，商业意图最强）**：
   * `Free HTML5 Arcade Games Online` / `在线动作街机小游戏`
   * `Browser Space Shooter Games No Download` / `免下载太空射击网页游戏`
   * `2048 & Brain Memory Games Online` / `在线脑力记忆与益智小游戏`
   * `Mobile Touch Ready Browser Games` / `手机浏览器直接玩的小游戏`
3. **单品长尾意图词（`/games/[slug]` 承接，转化率最高）**：
   * `Play [Game Title] Online Free` / `[游戏名] 免费在线玩`
   * `[Game Title] Unblocked` / `[Game Title] Browser Game No Download`
   * `[Game Title] Controls & How to Play` / `[游戏名] 怎么玩 操作指南`
4. **场景与跨设备长尾词**：
   * `Games to play on Steam Deck browser / Chromebook / School / Office break`
   * `摸鱼免下载网页小游戏`、`Mac Safari 在线休闲小游戏`

### 3.2 已落地的技术 SEO 基建
* **规范化与双语 `hreflang`**：所有核心公开路由（`/`、`/category/[slug]`、`/games/[slug]`、`/about`、`/privacy`、`/terms`、`/contact`）均输出自洽 `<link rel="canonical">` 与双向 `en` / `zh-CN` / `x-default` 标签，并通过 `middleware.ts` 解析 `?lang=zh|en` 实现精准 SSR HTML `lang` 属性切换。
* **内链权重汇聚**：全局页脚 `<PortalFooter />`、侧边栏 `<CrazySidebar />` 与详情页标签/面包屑全面采用语义化 `<Link href="/category/...">`，彻底消除早期 `<button onClick>` 造成的爬虫断链；旧参数 `/?category=...` 自动将 canonical 指向 `/category/[slug]`。
* **Core Web Vitals 优化**：所有 16:9 封面显式声明宽高比与 `width/height` 属性保障零 CLS；首页焦点首图 `fetchPriority="high"`；字库通过 `next/font/google` 零外链阻塞加载。

---

## 四、 GEO（生成式引擎优化）AI 搜索霸屏策略

随着用户越来越多直接向 **ChatGPT Search、Perplexity、Google AI Overviews、Claude、Gemini、DeepSeek / Kimi** 提问 *"best free browser games with no download"* 或 *"免下载好玩的在线小游戏网站推荐"*，PlayDock 已完成站内 + 站外双轮 GEO 布局：

### 4.1 站内 AI 友好基建（已全部部署）
1. **双层级 AI 说明书 (`/llms.txt` & `/llms-full.txt`)**：
   * `/llms.txt` 提供精简的平台定位、分类导航、25 款代表作及核心卖点摘要。
   * `/llms-full.txt` 由 PostgreSQL 动态实时渲染全站已上架游戏的双语标题、简介、操控方式、移动端支持、评分与规范 URL，方便 LLM RAG 抓取器一次读取全站知识库。
2. **显式放行 AI 爬虫 (`robots.txt`)**：明确 `Allow: /` 放行 `OAI-SearchBot`、`ChatGPT-User`、`GPTBot`、`PerplexityBot`、`ClaudeBot`、`Google-Extended`、`Applebot-Extended`。
3. **高密度 Schema.org + FAQ 语义块**：首页、分类页及每款游戏页都内嵌 `Organization`、`WebSite`、`CollectionPage`、`VideoGame`（含 `isAccessibleForFree: true`、`browserRequirements`、`AggregateRating`）与 `FAQPage` JSON-LD，直接对齐 AI 问答提取格式。
4. **IndexNow 实时喂料通道**：ChatGPT Search 深度依赖 Bing 索引；每次通过 `/admin` 批量上新游戏后，随手点击 **「一键推送全站 URL 到 IndexNow」**，可将新游 URL 几分钟内送达 Bing 与 AI 搜索索引。

### 4.2 站外实体锚点与高权重引用建设（Off-Site GEO Seeding）
仅有站内页面不够，大模型倾向交叉验证多个独立来源的评价。前 60 天务必完成以下 **8 个高权重外链/实体锚点**（每周 2 个，避免机器群发被判垃圾）：
1. **Product Hunt**：以 *"PlayDock — Tactile Steam-Deck-inspired instant HTML5 & WebGL game portal in an isolated sandbox"* 发布首发。
2. **AlternativeTo / SaaSHub / Toolify**：将 PlayDock 提交为 `CrazyGames`、`Poki`、`itch.io` 的无广告弹窗轻量化替代品。
3. **GitHub 开源清单 / README 引用**：发布一个轻量专题仓库或提交 PR 到 `awesome-html5-games` / `awesome-web-games` 列表，附上 `playdock.top` 沙箱技术架构说明。
4. **Reddit 社区软性分享**：在 `r/WebGames`、`r/BrowserGames`、`r/SideProject`、`r/webdev` 发布高水准开发与自研游戏实录（重点展示 **Cross-Origin Sandbox** 与 **60fps Neon Breaker / Orbit Defender** 原创游戏，不硬发广告）。
5. **Hacker News (Show HN)**：标题聚焦技术亮点 —— *"Show HN: PlayDock – An open HTML5 game arcade with cross-origin sandboxing and zero tracking"*。
6. **itch.io 开发者主页**：将 6 款原创微游戏同步发布 Demo 页并回链 `playdock.top` 主舱完整版。
7. **中文社区深度测评（V2EX / 少数派 / 知乎 / 掘金）**：撰写技术+产品长文《我用 Go + Next.js 做了一个 Steam Deck 风格的免下载跨源沙箱游戏站》，天然带出品牌实体词。
8. **AI Prompt 可引用评测榜单**：在站点周边专栏（知乎 / Medium / Dev.to）发布对比文章（如 *"Top 10 Instant-Play Browser Arcade Games That Work Great on Mobile Touchscreens in 2026"*），用清晰的对比表格引用 `https://playdock.top/games/...` 链接。

---

## 五、 90 天冷启动运营与社媒推广执行日历（Day 1 – Day 90）

### 阶段一：基建完善与收录冷启动（Day 1 – Day 30）
* **每周核心目标**：完成 GSC / IndexNow 接入 -> 游戏库扩充至 60+ 款 -> 提交首批外链实体 -> 拿到 GSC 首批自然展示。
* **Week 1（基建与内容扩容）**：
  * 在 `/admin` 绑定 GSC 验证码与 Bing 验证码，提交 `https://playdock.top/sitemap.xml` 并推送首次 IndexNow。
  * 通过 `/admin` -> **「GD 正版片源库」** 精选同步 30–40 款高画质/高评分且支持触屏的 Action、Racing、Puzzle、Sports 游戏；淘汰加载慢或有黑屏报错的作品。
  * 运行全量健康巡检，保证 100% 在架游戏 `healthStatus = ok`。
* **Week 2（首批社区种子用户）**：
  * 在 Product Hunt、AlternativeTo、V2EX、Reddit `r/SideProject` 发布首轮产品介绍。
  * 在顶部「随机开玩」和「Neon Breaker / Pulse 2048」制作 3 条 15–30 秒竖屏演示短视频（展示零等待秒开效果）。
* **Week 3–4（社媒矩阵冷启动 + AdSense 送审准备）**：
  * **海外短视频（TikTok / YouTube Shorts / Instagram Reels）**：每周 3 条，主题聚焦 `"3 addictive browser games you can play with ZERO downloads"`、`"Beat my 2048 / Reflex Grid ms score"`，置顶评论放 `playdock.top`。
  * **国内平台（小红书 / B 站 / 抖音）**：每周 2 篇图文/视频，切入「打工人午休摸鱼神站」、「iPad/手机不用下 App 直接玩的解压小游戏」、「浏览器里的霓虹掌机舱」，评论区引导搜索 `playdock.top`。
  * **AdSense 送审节点（约 Day 25–30）**：确认在架游戏 >= 60 款、GSC 已收录 >= 30 页、`/ads.txt` 与隐私政策生效后，正式在 AdSense 提交 `playdock.top` 审核。

### 阶段二：长尾词放量与 AdSense 变现优化（Day 31 – Day 60）
* **每周核心目标**：冲刺 150+ 收录页 -> AdSense 过审上线 -> 启动 GEO 引用复盘 -> 日活稳步爬坡。
* **游戏上新节奏**：每周精选上架 10–15 款新游（紧跟季节/热点，如赛车、物理拆解、多人 io 类），每次上新后立即在 `/admin` 点击 **IndexNow 推送**。
* **精品自研与榜单运营**：挑选游玩次数最高的 6 款游戏置顶首页 Hero Bento 矩阵（`featured = true`），优化中英双语标题、首句摘要与操作说明。
* **AdSense 过审后调优**：
  * 观察前 7 天 Auto Ads 表现，关闭会遮挡游戏剧场或造成移动端顶部挤压的 Anchor/Vignette 过激格式。
  * 在后台填入 `GTM-XXXXXXX` 并在 Google Tag Manager 容器中绑定 Google Analytics 4（GA4）与转化事件；配置 4 个精准手写广告位（`HomeTop`、`CategoryTop`、`GameBottom`、`GameSidebar`），对比开启广告前后的跳出率与平均停留时长（目标平均停留 >= 4 分钟）。
* **GEO 可见度月度测试**：在 ChatGPT Search、Perplexity、Gemini、DeepSeek 实测 10 个核心行业提问，记录 PlayDock 被引用率，针对未命中品类补强 `/category/[slug]` 文案和外链引用。

### 阶段三：品牌留存、裂变与高单价流量放大（Day 61 – Day 90）
* **每周核心目标**：构建回访留存闭环 -> 重点扩充欧美高 RPM 品类 -> 月 PV 突破 3 万+。
* **PWA / 桌面快捷方式引导**：利用现有「最近玩过 & 我的收藏」本地书架，鼓励玩家将 `playdock.top` 添加至手机主屏幕（iOS/Android）或浏览器书签栏，提升次日/7 日自然回访率（直接访问与品牌词搜索在 AdSense 中往往拥有更高单价）。
* **高 RPM 专题合集运营**：针对 Tier-1 欧美用户偏好，在 `/category/puzzle-strategy`、`/category/racing-driving`、`/category/sports-arena` 持续引入高质量 WebGL 3D 与益智长留存游戏（单局时长越长、重试次数越多，Page RPM 越稳健）。
* **独立开发者生态合作**：在 itch.io 与 IndieDB 主动邀请 5–10 位 HTML5 独立作者入驻 PlayDock 原创沙箱（提供专属作者署名与流量反哺），打造独有独占长尾词流量池。

---

## 六、 90 天里程碑量化 KPI 看板

| 指标维度 | Day 0（当前基线） | Day 30 目标 | Day 60 目标 | Day 90 目标 |
| :--- | :---: | :---: | :---: | :---: |
| **已上架可玩游戏数** | 30 款（6 自研 + 24 GD） | **65+ 款** | **110+ 款** | **160+ 款** |
| **GSC 已收录有效 URL** | 待接入 | **40+ 页** | **120+ 页** | **220+ 页** |
| **月自然搜索 + AI 引流 UV** | 冷启动 | **1,500 – 3,000** | **6,000 – 12,000** | **18,000 – 35,000** |
| **AI 引擎（GEO）可见度/引用** | `/llms.txt` 就绪 | 已被 Bing / ChatGPT 抓取 | 核心品类词进入前 10 引用源 | 稳定带来 10%–18% 推荐流量 |
| **AdSense 状态与月估算收益** | 待送审 | 完成送审 & 过审上线 | **$40 – $120 / 月** | **$150 – $450 / 月**（随 Tier-1 占比提升） |

---

## 七、 Cloudflare 与 AdSense 风控红线避坑指南

1. **严禁自己点击广告或引导他人点击（Invalid Traffic）**：切勿使用任何「点击广告解锁游戏/道具」话术；测试广告是否渲染只查看 DOM 与 AdSense 后台展示次数。
2. **Cloudflare 缓存与爬虫放行规则**：
   * 在 Cloudflare -> Security -> Settings 中，确保 `Bot Fight Mode` 不会误杀 `Googlebot`、`Mediapartners-Google`（AdSense 审核爬虫）或 `OAI-SearchBot`。
   * 确保 `/ads.txt`、`/robots.txt`、`/sitemap.xml`、`/llms.txt`、`/llms-full.txt` 未被错误重定向或缓存过久（当前后端/Next.js 已配置合理 `Cache-Control: public, max-age=300`）。
3. **AdSense 广告间距红线**：千万不要在游戏 `<iframe>` 内部边缘或「全屏 / 重载 / 收藏」按钮紧邻处插广告；本站 `<AdSlot />` 已强制放在 `<article>` 简介下方或右侧边栏底部，并在全屏游玩时自动隐藏。
4. **保持轻量架构与优雅升级**：运营期间新增游戏直接通过 `/admin` 与 PostgreSQL 实时完成；涉及代码更新严格遵守通过 GitHub Actions CI 构建镜像并运行 `./scripts/deploy-yecaoyun.sh` 发布。
