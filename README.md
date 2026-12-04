# 游舱 PlayDock 2.1 — CrazyGames 风格游戏聚合站 & GameDistribution 直连平台

基于 **Golang 1.26 + Next.js 15 (App Router) + Spectrum UI + PostgreSQL 16 + Docker Compose** 构建的全栈网页游戏聚合平台与运营上架控制台。视觉升级为 **CrazyGames 沉浸式暗夜电光紫（Obsidian Neon Arcade）** 风格（使用 Nano Banana 生成概念视觉与高清游戏主视觉，详见 [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)），并原生直连 **GameDistribution (`catalog.api.gamedistribution.com`)** 官方正版 HTML5 / WebGL 游戏目录。

## 已落地的核心功能

### 1. CrazyGames 风格玩家前台 (`/`, `/games/[slug]`)
- **沉浸式暗夜电光紫布局**：常驻可折叠左侧分类导航栏（`CrazySidebar`）、居中胶囊搜索栏（`⌘K` 快捷搜索）、首屏左大右四 `16:9` 焦点矩阵（Hero Bento Grid）、横向排行泳道（Trending / GameDistribution 正版热游 / PlayDock 原创自研）与 6 列高密度纯封面画廊墙。
- **GameDistribution 播放器无缝适配**：游玩剧场页自动为 `html5.gamedistribution.com` 游戏注入 `?gd_sdk_referrer_url=` 官方 SDK 校验参数，支持全屏、重载、剧场专注栏与右侧双列推荐流。
- **中英双语自适应 & 全站前台 SEO**：根据操作系统/浏览器语言（`Accept-Language` / `navigator.languages`）自动匹配默认语言并支持一键切换；全站公开页配备动态 `Metadata`、`WebSite`/`ItemList`/`VideoGame`/`BreadcrumbList` JSON-LD、`sitemap.xml`、`robots.txt` 与动态 OpenGraph 图，同时后台 `/admin` 严格返回 `X-Robots-Tag: noindex, nofollow`。
- **完整 P0 体验**：最近玩过与红心收藏夹、完整分页、手机触屏适配筛选、独立跨源安全沙箱以及玩家一键异常反馈。

### 2. 上架管理后台 (`/admin`)
- **GameDistribution 正版片源直连采集台**：按品类（Action / Racing / Puzzle / Shooting / Sports / Casual 等）、引擎（WebGL / JavaScript / Construct 3 / Unity）与触屏适配实时浏览 GameDistribution 官方游戏库，自动选取 `1280x720` 高清封面、自动映射双语分类，并支持勾选或整页一键幂等去重入库。
- **游戏托管上传 & 外部嵌入**：支持上传 `.zip` / `.html` 托管包或外链嵌入、Nano Banana 高清封面与矢量封面生成。
- **P0 运营工具链**：批量上下架/改分类/删除、JSON 批量导入、外链 HTTP & `X-Frame-Options` / CSP 嵌入健康巡检、玩家报错工单队列与审计日志。

## Docker 一键部署（推荐）

默认端口已自动避开常用 `3000 / 8080 / 8090 / 5432`：
- 玩家前台：`http://localhost:3100`
- 管理后台：`http://localhost:3100/admin`（默认账号：`admin` / `admin123`）
- 独立游戏沙箱源：`http://localhost:8096`
- Go API 服务：`http://localhost:8095`
- PostgreSQL 16：`127.0.0.1:5433`

```bash
cd /home/popmusicbbq/projects/game-hub
docker compose up -d --build
```

查看运行状态与日志：
```bash
docker compose ps
docker compose logs -f backend frontend
```

停止服务：
```bash
docker compose down
```

## CI/CD 与 Yecaoyun 生产更新流程

仓库已接入 GitHub Actions CI（[ci.yml](.github/workflows/ci.yml)），在推送到 `main` 分支后会自动完成：
1. **Backend (Go 1.26 + PostgreSQL 16)**：`gofmt`、`go mod tidy`、`go vet`、`go test -race` 与实时数据库/沙箱冒烟测试；
2. **Frontend (Next.js 15 + TypeScript)**：`npm ci`、`npm run typecheck`、`npm run build` 与站点图标校验；
3. **Docker Images (GHCR)**：构建并推送多架构镜像 `ghcr.io/ledboot/playdock-backend:latest` 与 `ghcr.io/ledboot/playdock-frontend:latest`。

更新 `yecaoyun` 线上服务时，先将改动提交并推送到远程 `main` 分支，再执行部署脚本等待 CI 构建成功后拉取 GHCR 镜像更新容器：

```bash
git push origin main
./scripts/deploy-yecaoyun.sh
```

## 目录结构

```text
game-hub/
├── DESIGN_SYSTEM.md            # 方案 A 主题视觉与色板规范
├── docker-compose.yml          # PostgreSQL 16 + Go API/Sandbox + Next.js
├── assets/                     # 预置 6 款 HTML5 游戏与定制 SVG 封面
├── backend/                    # Golang 1.26 服务（API :8090 + 独立沙箱 :8091）
│   ├── cmd/server/main.go
│   └── internal/
│       ├── auth/               # bcrypt + HMAC HttpOnly 会话 Cookie
│       ├── db/                 # pgx/v5 连接池、自动迁移与种子数据
│       ├── healthcheck/        # 外链与 iframe 嵌入限制巡检器
│       ├── server/             # REST API 与跨源安全沙箱服务
│       └── uploads/            # ZIP 安全解压、封面上传与 SVG 生成
└── frontend/                   # Next.js 15 App Router + Spectrum UI
    ├── components.json         # @spectrumui 注册表配置
    └── src/
        ├── app/                # 首页、游戏剧场页、管理后台页
        ├── components/         # spectrumui、ui、portal、admin 模块
        └── lib/                # API 客户端、本地最近游玩/收藏存储
```
