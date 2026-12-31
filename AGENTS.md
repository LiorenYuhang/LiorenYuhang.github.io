# AGENTS.md — 个人技术网站项目工程规范

> 本文件是整个项目的总工程规范，适用于所有开发任务（网站、博客、AI 助手、部署）。
> 最后更新于 2026-12-29

---

## 1. 项目定位

### 1.1 项目概述

**个人技术网站**，包含博客文章 + 站内 AI 导览助手。

- **线上入口**：`https://lyhhub.pages.dev`（Cloudflare Pages，主站）
- **备用入口**：`https://liorenyuhang.github.io`（GitHub Pages，镜像）
- **代码仓库**：`E:\CODE\Website\web`
- **工程文档**：`E:\CODE\Website\docs`（独立于代码仓库）

### 1.2 项目发展历史

| 阶段 | 内容 |
|------|------|
| **最初** | GitHub Pages 个人博客，Hexo + NexT 主题 |
| **后续** | 网站 UI 持续优化、博客体系建设、Cloudflare 迁移部署 |
| **当前** | 静态网站 + AI Agent + RAG 知识库 + DeepSeek v4 |

### 1.3 整体架构

```
source/                           Cloudflare Pages
  ├── _posts/ （博客文章）             ├── public/ （Hexo 生成的静态站）
  ├── _drafts/ （草稿）               ├── functions/ （Pages Functions 后端）
  ├── _data/ （自定义 CSS/JS/模板）     │     ├── api/assistant.js （AI API 入口）
  ├── js/ （前端 JS）                  │     └── lib/ （核心模块）
  └── images/ （图片资源）             └── D1 数据库（AI 调用预算）
        │
        ▼
  Hexo 构建 ──→ public/ ──→ Cloudflare Pages 部署
        │
        ▼
  build-knowledge-base.js ──→ knowledge-base.json ──→ AI RAG 检索
```

---

## 2. 技术栈

### 2.1 网站

| 技术 | 版本/说明 |
|------|-----------|
| Hexo | 8.1.2，静态网站生成器 |
| NexT 主题 | 8.27.0，Gemini 方案（卡片式双栏） |
| Node.js | 20（构建环境） |
| Markdown 渲染 | hexo-renderer-marked 7.x |
| CSS 预处理 | hexo-renderer-stylus 3.x |
| 数学公式 | hexo-filter-mathjax 0.11.x |

### 2.2 部署

| 技术 | 用途 |
|------|------|
| Cloudflare Pages | 主站托管 + Functions 运行时 |
| Cloudflare D1 | AI 调用预算数据库（SQLite） |
| Cloudflare Cache API | AI 回答缓存 |
| GitHub Pages | 备用镜像（gh-pages 分支） |
| Wrangler CLI | Cloudflare 本地开发与部署 |

### 2.3 AI 助手

| 技术 | 用途 |
|------|------|
| DeepSeek v4 | LLM Provider（flash + thinking 模式） |
| BM25 + Bigram 分词 | 站内中文检索（零外部依赖） |
| knowledge-base.json | 本地知识库（semantic chunking） |

---

## 3. 目录结构

```
E:\CODE\Website\web/
├── _config.yml                 # Hexo 主配置
├── _config.next.yml            # NexT 主题配置
├── package.json                # 依赖与 npm scripts
├── wrangler.jsonc              # Cloudflare Pages 配置
├── .dev.vars.example           # 本地环境变量模板
├── .dev.vars                   # 本地环境变量（不提交）
├── .gitignore
│
├── layouts/                    # 自定义布局覆盖
│   ├── home.njk                # 首页星空、专题入口与最新文章
│   ├── articles.njk            # 文章归档与分类
│   └── footer.njk              # 公共页脚
│
├── source/                     # Hexo 源文件目录
│   ├── _posts/                 # 已发布博客文章
│   ├── _drafts/                # 博客草稿
│   ├── _data/                  # 自定义数据与注入文件
│   │   ├── head.njk            # <head> 注入
│   │   ├── body-end.njk        # </body> 前注入
│   │   ├── home.yml            # 首页原画与望星人文案
│   │   ├── topics.yml          # 专题顺序、导读与演示素材
│   │   └── styles.styl         # NexT 覆盖样式与 AI 助手面板
│   ├── css/                    # 全站布局、导航和各页样式
│   ├── js/
│   │   ├── ai-assistant.js     # AI 助手前端面板
│   │   ├── ai-markdown.js      # 前端安全 Markdown 渲染器
│   │   ├── home-drawings.js    # 首页三张专题线稿的运动与复位
│   │   ├── site-search.js      # 公开文章的正文检索与章节直达
│   │   └── topic.js            # 案例切换、分享链接与媒体控制
│   ├── images/                 # 文章图片资源
│   ├── about/index.md          # 关于页面
│   ├── categories/index.md     # 分类页面
│   ├── tags/index.md           # 标签页面
│   └── _routes.json            # Cloudflare Pages 路由配置
│
├── functions/                  # Cloudflare Pages Functions
│   ├── api/
│   │   ├── assistant.js        # AI API 入口（POST /api/assistant）
│   │   └── debug/env.js        # 调试端点（仅开发/Preview）
│   └── lib/
│       ├── assistant-core.js   # 核心编排
│       ├── assistant-diagnostics.js # 运行时健康诊断与自检
│       ├── request-validation.js # 请求校验 + URL 规范化
│       ├── site-router.js      # 站内页面与专栏路由直达
│       ├── contact-router.js   # 站长联系与社交通道路由直达
│       ├── prompt-builder.js   # System/User Prompt 构建
│       ├── source-builder.js   # 来源回查与验证
│       ├── security.js         # Prompt 注入防护
│       ├── deepseek-provider.js # DeepSeek API Provider
│       ├── mock-provider.js    # 开发用 Mock Provider
│       ├── model-provider.js   # Provider 配置提取
│       ├── cache.js            # 内存缓存（开发）
│       ├── cloudflare-cache.js # Cloudflare Cache API（生产）
│       ├── budget-store.js     # 内存预算（开发）
│       └── d1-budget-store.js  # D1 预算（生产）
│
├── scripts/                    # 构建与检索脚本
│   ├── build-knowledge-base.js # Markdown → JSON 知识库构建
│   ├── search.js               # BM25 站内检索核心
│   ├── home.js                 # 注册首页模板
│   ├── site-shell.js           # 生成时组装导航、阅读目录和标题
│   ├── tagcloud-order.js       # 标签星图与索引
│   └── copy-routes.js          # 路由配置复制到 public/
│
├── tests/                      # 测试文件
│   ├── search.test.js          # BM25 检索与双评分基准测试（59 tests）
│   ├── search-regression.test.js # 检索边界与 Badcase 回归测试（5 tests）
│   ├── assistant-api.test.js   # API 入口与 Core 组合测试
│   ├── assistant-diagnostics.test.js # 运行时自检测试
│   ├── assistant-4b-integration.test.js  # Core 生命周期集成测试
│   ├── assistant-worker-integration.test.js # Worker onRequest 集成测试
│   ├── deepseek-provider.test.js   # Provider 接口测试
│   ├── d1-budget.test.js       # D1 状态机单元测试
│   ├── d1-local.integration.test.js  # 本地 D1 集成测试
│   ├── cloudflare-cache.test.js     # Cache 测试
│   ├── prompt-injection.test.js     # 注入防护测试
│   ├── ai-assistant-frontend.test.js # 前端组件测试
│   └── ai-markdown.test.js     # 前端 Markdown 渲染与 XSS 测试
│
├── migrations/                 # D1 数据库迁移
│   ├── 0001_create_ai_budget.sql
│   └── 0002_budget_atomic_triggers.sql
│
├── tools/                      # 工具脚本
│   └── run-local-d1-migrations.js
│
├── public/                     # 构建输出（不提交）
└── knowledge-base.json         # 生成的知识库（构建产物）
```

---

## 4. 网站开发规范

### 4.1 Hexo 使用规则

**构建命令**：
```bash
npm run build     # 知识库构建 + Hexo 生成 + 路由复制
npx hexo server   # 本地开发服务器
npx hexo clean    # 清理 public/
```

**配置文件**：
- `_config.yml` — Hexo 核心配置（网站信息、URL、部署等）
- `_config.next.yml` — NexT 主题配置（外观、菜单、侧边栏等）

**修改配置时**：
- 两个配置文件职责分明，不要混淆
- `_config.yml` 中的 `deploy` 配置指向旧 GitHub Pages，Cloudflare 部署不依赖它
- 修改 `theme:` 字段会影响整个站点外观

### 4.2 NexT 主题修改规则

**主题安装方式**：通过 npm（`hexo-theme-next`），不是直接 clone 到 `themes/`。

**规则**：
- **不要直接修改 `node_modules/hexo-theme-next/` 中的文件** — npm install 会覆盖
- `_config.next.yml` 的 `custom_file_path` 指定主题注入位置。`source/_data/head.njk` 在首屏绘制前设置深浅色并加载公共样式，`body-end.njk` 提供移动导航、文章目录和返回链接。
- 页面模板在 `layouts/`，由 `scripts/` 中对应的脚本注册。`scripts/site-shell.js` 在构建时把导航放入侧栏，并将页面样式提前放进 `<head>`。
- NexT 主题升级前先在本地验证兼容性
- 不要随意更换主题方案（当前 Gemini），除非有明确需求

### 4.3 CSS/JS 修改规则

| 要调整的内容 | 维护位置 |
|---|---|
| 全站用色、字号、间距、阅读宽度、页脚 | `source/css/site-shell.css`。浅色定义在 `:root`，深色覆盖在 `:root[data-theme="dark"]`。首页、归档、搜索和技术年轮共用 `--research`、`--engineering`、`--dev`、`--ai` 四种分类颜色。 |
| 桌面侧栏、手机底栏和日月切换 | 菜单顺序在 `_config.next.yml`。导航样式和交互分别在 `source/css/navigation.css`、`source/js/navigation.js`，站内切页由 `source/js/sections.js` 处理。 |
| 首页与专题、文章列表、标签、双语履历 | `source/css/` 下的 `home.css`、`topic.css`、`articles.css`、`tags.css`、`profile.css` |
| 搜索、留言与评论、回顾、技术年轮 | `source/css/` 下的 `site-search.css`、`discussion.css`、`year.css`、`timeline.css` |
| AI 助手面板 | `source/_data/styles.styl` 统一两种主题的输入、焦点和气泡样式。`source/js/ai-assistant.js` 负责面板结构和对话。右上角的星光对话图标由 `scripts/site-shell.js` 生成，大小与配色见 `source/css/site-shell.css` 的 `button.book-mark-link`。保留 NexT 的自动书签配置，用于恢复阅读位置。 |

**自定义 JS**：
- `source/js/click-effect.js` 保留旧源码，全站已停用空白点击波纹。
- `source/js/ai-assistant.js` — AI 助手前端面板，核心功能
- `source/js/site-shell.js` — 文章目录、返回来源和搜索快捷键

**规则**：
- AI 助手 JS 的视觉样式已稳定，不要随意修改
- 修改公共样式后，在桌面和手机宽度下分别查看深浅色。检查直接打开页面和通过导航切入的效果，注意长标题、目录按钮与底栏是否遮挡正文。
- 新增 JS 文件应考虑放在 `source/js/` 并在 `body-end.njk` 中引用

#### V13 动效维护

- 首页与专题沿用同一份 [线稿](source/images/home/linework.svg)。[构建脚本](scripts/home.js) 在首页内联专题图形，专题和个人档案继续引用静态图。`topics.yml` 的 `id`、SVG 的 `symbol` 和 [动效脚本](source/js/home-drawings.js) 的映射需对应。新增专题时可先使用静态图，保留整卡链接。
- 6-PUS 是姿态补偿示意。按首篇机构建模文章的参数配对 `data-drive` 与 `data-chain`，保持 U 到 S 的三维杆长为 84 mm。改图时同时核对支链分组、投影与滑块行程。不要依赖 SVG 绘制顺序推断支链编号。
- 选中背景由 `navigation.js` 读取当前菜单或分段控件的选中属性。菜单内切页用 `sections.js` 的 `section:activate`，首页与专题的跨文档转场由 `site-shell.js` 处理。保留原生链接、历史记录和减少动态效果时的静态状态。
- 复制反馈和可反向折叠集中在 `site-shell.js`。改动后检查连续点击、拒绝剪贴板权限和直接访问折叠区锚点。切换专题媒体时检查旧图保留至新图就绪、视频暂停后放大再返回及键盘回焦。
- 两站发布后检查首页三个 `.home-figure`、`/js/home-drawings.js` 的加载及 `/images/home/linework.svg` 的分组。桌面用悬停和 Tab 检查中途返回，手机单击应直接进入专题。

### 4.4 页面修改注意事项

- **关于页** (`/about/`、`/about/en/`) — 正式履历、BibTeX、知识库和四份本地简历共用 `profile/public.yml`。网页贡献说明、论文顺序和英文短释在 `profile/web.yml` 维护。桌面“关于”旁和手机页眉的 EN 链接直达英文档案。操作见 [维护说明](profile/README.md)。私人补充存于仓库外的 `~/.website-profile/private.yml`，不得放入站点或 Git。
- **论文引用** — 两种语言均默认 IEEE，支持切换 GB/T 7714、APA 和 BibTeX。更新论文时保持 `key` 稳定，核对当前格式的复制内容，以及单篇 `/about/publications/<key>.bib` 与整库 `/about/publications.bib` 的一致性。引用格式与[字段说明](profile/README.md#引用与导出)同步维护。
- **归档与分类**由 `scripts/articles.js` 和 `layouts/articles.njk` 生成。文章页标题在全角冒号后可分行，排版由 `scripts/site-shell.js` 和 `.title-clause` 处理，文章原始标题保持纯文本。
- **标签星图与索引**共用 `layouts/tag-atlas.njk` 和 `source/_data/tag-topics.json`。只有公开文章集合完全相同的重复大节点会弱化，标签、索引和原有地址全部保留。调整分组前先读博客写作规范。
- **首页**的封面与望星人引文在 `source/_data/home.yml`。`layouts/home.njk` 按 `source/_data/topics.yml` 的顺序给专题编号，保留名称、编号、线稿和整卡链接。首页不写具体案例问题或文章数，最新文章按发表时间列出五篇。专题 `id` 对应 `source/images/home/linework.svg` 中的同名图形。调整专题顺序时同步检查 `home.css` 中的配色和深色线稿。
- **专题与系列**在 [topics.yml](source/_data/topics.yml) 的 `posts` 中维护阅读顺序。`series: Stewart` 对应文章标题上方的系列导航。`anchor` 可选，填写已生成的正文标题 ID，省略 `#`。找不到时构建会告警，链接回到篇首。`code` 对应 `repositories[].id`，未锁定实验版本的仓库标为“当前实现”。
- **案例分享**使用 `?case=` 加 `feature.key`，例如 `/start-here/active-stabilization/?case=force#guide-show`。首个案例为默认项，调序时保留原有键名。GIF 可配 `preview` 视频以支持暂停，原始素材链接保留。发布后检查直接打开、切换、刷新和返回。
- **正文搜索**由 `_config.yml` 的 `search` 生成 `search.xml`，须包含文章正文和标题 ID。`source/js/site-search.js` 在首次输入时加载索引，显示安全的高亮片段。用 `/search/?q=P99` 核对章节落点，无可靠锚点时打开篇首。AI 助手的 BM25 检索独立维护。
- **页面标题与分享**由 `scripts/site-shell.js` 统一处理。普通站内链接留在当前域名，文章“本文链接”和公开分享地址指向主站。专题的案例参数和文章章节可随分享保留。

---

### 4.5 年度回顾、技术年轮与跨设备协作

- 公共页脚由 `_config.next.yml` 注入 `layouts/footer.njk`。年份、文章索引和模板分别见 `years/`、`tools/public-posts.js`、`layouts/year*.njk`。生成入口是 `scripts/year.js`，不手工拼文章地址。
- 维护前读 [年度回顾与技术年轮说明](years/README.md)。年度回顾、年终博客、年度视频分别控制公开时间。只引用已经公开的文章和素材。
- `/timeline/` 复用同一份公开文章索引，只收录手动选定的文章，按发表日排列。短标题、说明、关联文章、阅读路径、精选和隐藏在 `source/_data/timeline.yml` 维护。无原文的里程碑只收录作者选定的公开提交，单独填写提交日。生成逻辑见 `scripts/timeline.js` 和 `tools/timeline.js`，模板见 `layouts/timeline.njk`。
- Windows 与 macOS 都从 Git 根目录运行命令。换机后先检查分支、本地改动和远端差异，保留各自未提交内容。不要同步 `node_modules`、`db.json`、`public/`、密钥或本地工具配置。
- Website Studio 是独立本地工具。管理界面、恢复副本、暂存素材、私人草稿和导出物均不进公开 Git。站点配置和已获准发布的源文件才随网站仓库同步。

## 5. 博客管理规范

撰写、修改、审稿或发布博客时，先读 [博客写作规范](BLOG_WRITING_GUIDE.md)。按第 10 节主动检查本次稿件的标签，只向作者集中询问需要确认的新增项。

### 5.1 文章目录

| 目录 | 用途 |
|------|------|
| `source/_posts/` | 已发布文章 |
| `source/_drafts/` | 草稿（未发布） |

### 5.2 Markdown 规范

**Front-matter 格式**：
```yaml
---
title: 文章标题
date: YYYY-MM-DD HH:mm:ss
tags: [标签1, 标签2]
categories: [分类]
---
```

**规则**：
- 标题使用中文，文件名可包含中文
- 使用 `<!-- more -->` 控制首页摘要截断
- 数学公式使用 `$...$`（行内）和 `$$...$$`（块级），由 MathJax 渲染
- 代码块使用三个反引号 + 语言标识

### 5.3 图片管理

- 图片放在 `source/images/` 下，按文章/主题分目录
- 文章内使用相对路径引用：`![](/images/目录/文件名.png)`
- 图片文件名可包含中文
- 建议压缩大图（>1MB）后再放入

### 5.4 发布流程

```
1. 在 source/_drafts/ 中写草稿
2. npx hexo server 本地预览
3. 确认无误后移动到 source/_posts/
4. npm run build 验证构建
5. 获得发布授权后提交并推送到 main
6. 分别核对 Cloudflare 主站和 GitHub Pages 镜像
```

**规则**：
- 不要直接将草稿推送到生产环境
- 未经用户明确要求，不要自动将 draft 移入 _posts
- 不要自动发布文章

---

## 6. 部署流程

### 6.1 部署架构

```
本地修改 → npm run build → 测试 → Git 提交 → git push
                                                    ↓
                                              GitHub（源码）
                                                    ↓
                                          ├── Cloudflare Pages（静态站点与 Functions）
                                          └── GitHub Actions → gh-pages → GitHub Pages（静态镜像）
```

### 6.2 部署方式

| 方式 | 说明 | 状态 |
|------|------|------|
| Cloudflare Pages | 主站，自动从 main 分支部署 | **当前使用** |
| GitHub Pages | [deploy.yml](.github/workflows/deploy.yml) 在 `main` 更新后自动构建并将 `public/` 发布到 `gh-pages` 分支 | **当前镜像** |

一次推送到 `main` 会触发两条独立的发布流程。无需手动执行 `hexo deploy`。镜像工作流先更新 `gh-pages`，GitHub Pages 随后发布。两站都上线后，按第 6.6 节关闭自测统计，再核对正式域名的页面和静态资源。留言与 AI 问答的服务端功能在主站验证。

### 6.3 Cloudflare Pages 配置

- **项目名**：`lyhhub`
- 在 Cloudflare Pages 的[分支构建设置](https://developers.cloudflare.com/pages/configuration/branch-build-controls/)中，保持生产分支 `main` 自动部署。预览分支选 `Custom branches`，包含 `*`，仅排除 `gh-pages`，保留其他开发分支的预览。
- `gh-pages` 只存放 GitHub Actions 发布的 `public/` 静态文件，供 GitHub Pages 镜像使用。该分支没有 `package.json`，Cloudflare 在此执行 `npm run build` 会报 `ENOENT`。
- **构建输出目录**：`public`
- **构建命令**：`npm run build`
- **Functions 目录**：`functions/`
- **D1 数据库**：`ai-budget-staging`（binding: `AI_BUDGET_DB`）
- **路由**：`/api/*` 由 Functions 处理（`source/_routes.json` → `public/_routes.json`）

### 6.4 部署规则

- main 是 Production 基线，不要直接在 main 上随意修改
- 重要功能开发使用 feature/preview 分支
- Preview 环境验证通过后再合并到 main
- 不要混淆 Preview URL 和 Production URL
- 推送前必须：`git status` → `git diff` → `git diff --cached --check`
- 推送后，按 `main` 的提交核对 Cloudflare 生产部署和 `Deploy Hexo to GitHub Pages` 工作流。若 `gh-pages` 产生新提交，再用该提交核对 `pages build and deployment` 是否成功，确认 Cloudflare 没有为它启动预览构建。标记为跳过属于正常结果。

### 6.5 环境变量

环境变量由 Cloudflare Pages Dashboard 和 `.dev.vars`（本地）管理，详见 `.dev.vars.example`。

**绝对禁止**：
- 将 `.dev.vars` 提交到 Git
- 将真实 secret 写入代码
- 在日志或响应中打印 secret

---

### 6.6 访问分析

- 主站与 GitHub 镜像使用 `source/js/traffic.js`，仅主站 `functions/api/traffic.js` 接收计数。`TRAFFIC_DB` 对应独立的 `lyhhub-traffic`，只使用 `traffic-migrations/`。不要对 AI 数据库运行统计迁移。
- `npm run build` 同步生成公开内容白名单 `traffic-ids.json`。增删文章、专题或年度回顾时，检查并一并提交白名单变化。用 `node --test tests/traffic.test.js` 验证本地采集与清理。
- 站主查看、导出与保留期设置在独立的私有统计后台。新增页面标识时同步后台 `analytics/report.js` 中的显示名称。公开仓库和构建产物不放后台、读接口、凭据或访问数据。统计口径变化时同步 `source/privacy/index.md`。在线自测先在两个域名分别打开 `/privacy/#analytics-off`。

## 7. AI 助手系统规范

### 7.1 版本基线

- **v1.0 标签**：`v1.0-ai-assistant`
- **Baseline commit**：`aa49b52`
- **Production 分支**：`main`
- **测试基线**：212/212 PASS（v1.0 发布时）

### 7.2 系统架构

```
浏览器 AI 面板（source/js/ai-assistant.js）
        │
        ▼ POST /api/assistant
Cloudflare Pages Function（functions/api/assistant.js）
        │
        ├── validateRequest()             请求校验 + URL 规范化
        ├── security.js                   注入检测
        ├── cache / cloudflare-cache      缓存检查
        ├── search.js                     BM25 站内检索
        ├── prompt-builder.js             Prompt 构建
        ├── d1-budget-store.js            D1 预算预留
        ├── deepseek-provider.js          DeepSeek API 调用
        ├── d1-budget-store.js            D1 结算
        ├── source-builder.js             来源回查
        ├── cache / cloudflare-cache      缓存写入
        └── security.js                   响应过滤
```

### 7.3 核心模块

| 模块 | 文件 | 职责 |
|------|------|------|
| Worker 入口 | `functions/api/assistant.js` | Runtime 单例、请求分发 |
| 核心编排 | `functions/lib/assistant-core.js` | 检索→Prompt→预算→Provider→来源→缓存 |
| 请求校验 | `functions/lib/request-validation.js` | JSON 解析、字段校验、URL 规范化 |
| Prompt 构建 | `functions/lib/prompt-builder.js` | 系统/用户 Prompt、当前页面信息注入 |
| 来源回查 | `functions/lib/source-builder.js` | ID→知识库→去重→URL 安全校验 |
| 安全 | `functions/lib/security.js` | 注入检测、分隔符转义、响应过滤 |
| DeepSeek | `functions/lib/deepseek-provider.js` | API 调用、错误分类、超时控制 |
| Mock | `functions/lib/mock-provider.js` | 开发用，7 种行为模式 |
| D1 预算 | `functions/lib/d1-budget-store.js` | 原子状态机 |
| 内存预算 | `functions/lib/budget-store.js` | 开发 Mock |
| Cloudflare 缓存 | `functions/lib/cloudflare-cache.js` | SHA-256 键 + waitUntil |
| 内存缓存 | `functions/lib/cache.js` | 开发 Mock，TTL + 版本键 |

### 7.4 RAG 检索

- **知识库构建**：`scripts/build-knowledge-base.js` — Markdown → semantic chunking → `knowledge-base.json`
- **检索**：`scripts/search.js` — 中文 bigram 分词 + BM25 + 双评分体系
- **评分体系**：Document Metadata Scoring + Chunk Relevance Scoring + Tiered Page Context Boost

**核心维护与排障规则（强制）**：
1. **严禁手工修改构建产物**：严禁直接编辑 `knowledge-base.json` 或 `public/` 试图“修 RAG”或修复线上表现。所有知识库数据必须由 `source/_posts/` 文章源文件经 `npm run build` 自动生成。若知识库内容有误，必须定位源文章或 `scripts/build-knowledge-base.js` 并重新构建。
2. **端到端链路诊断优先，严禁盲调权重**：当回答不符合预期时，禁止直接盲目调节 BM25 权重或 Boost 常量。必须按标准链路自检定位问题所在层级：
   - Step 1: Query Intent（是否为 direct routing、列表查询还是普通问答）
   - Step 2: Page Context（`page_context.url` 规范化是否正确，是否触发 Tiered Boost 抑制）
   - Step 3: Chunk Recall（实际召回了哪些 chunk，分词与 score 是否合理）
   - Step 4: Reranking & Budget（排序截断与 token 预算是否丢弃了关键信息）
   - Step 5: Prompt Assembly（System/User Prompt 中 reference 组装是否完整准确）
   - Step 6: Model Generation（是否属于模型理解偏差而非检索失败）

### 7.5 关键架构决策

以下机制均来自实际调试中发现的真实问题，**不要轻易删除或绕过**：

1. **Metadata Direct Routing** — 确定性查询直接代码返回，不经过 LLM
2. **Current Page Context** — 前端传递 `page_context.url`，服务端解析当前页面信息注入 Prompt
3. **List Intent Boost Suppression** — 列表查询抑制 current-page boost
4. **Source Document Deduplication** — LLM 保留多 chunk，前端 Sources 按 document 去重
5. **Budget Lifecycle** — D1 原子状态机，不得破坏
6. **Cache Versioning** — 多维度 cache key，版本变更时 bump `AI_CACHE_VERSION`
7. **Prompt Injection Protection** — 输入转义 + 来源可信回查 + 响应内部字段过滤
8. **URL Validation** — Unicode/编码/协议防护，中文 URL 全路径匹配

### 7.6 Provider 规则

- DeepSeek API key 仅存在服务端环境变量（Secrets），前端绝对无法获取，严禁通过任何接口下发
- model 由环境变量控制，不要在代码中硬编码模型 allowlist
- 不要静默自动升级模型
- timeout 必须受控，AbortSignal 应正常工作

### 7.7 预算与缓存

- **预算状态机**：`reserved → dispatched → settled/rejected/unknown/cancelled`
- **缓存键维度**：question + currentUrl + knowledgeVersion + promptVersion + provider + model + thinkingEnabled + reasoningEffort + maxOutputTokens + providerConfigVersion + cacheVersion
- 修改回答行为/Prompt 语义时 bump `AI_CACHE_VERSION`
- 不要因单次测试异常就清空所有缓存

### 7.8 安全规则

- 禁止把用户完整请求内容写入生产日志
- 日志优先结构化：request_id、status、scope、elapsed_ms、cache_hit 等
- API Key 等敏感凭据绝对不进入生产日志或错误响应
- Debug endpoint `/api/debug/env` 仅开发/Preview，Production 应返回 404

### 7.9 测试规则

- **测试体系构成**：
  1. **Functions 后端全量测试**（`npm run test:4b`）：
     - 运行 11 个核心测试套件（当前 71 个测试用例，覆盖 API 入口、Core 编排、Provider、Diagnostics、D1 状态机与触发器、Cache API、Prompt 注入防护、前端组件与 Markdown 渲染）。
     - 本地运行依赖 Miniflare 虚拟环境和本地 SQLite D1 迁移。
  2. **BM25 站内检索与回归测试**（需独立运行）：
     - `node tests/search.test.js`：59 个检索基准与双评分机制测试。
     - `node tests/search-regression.test.js`：5 个检索边界与历史 Badcase 回归测试。
  3. **静态站点构建与路由校验**（`npm run build`）：
     - 必须依次完成 `build-knowledge-base.js`、`hexo generate`、`copy-routes.js`。
- **发布与修改要求**：
  - 任何改动后，先运行改动模块对应的针对性单测。
  - 准备提交前，必须确保 `npm run test:4b` 全绿、检索测试（59+5）全绿、`npm run build` 成功且 `git diff --check` 无空白异常。

### 7.10 前端规则

- 主站由读者提交问题后调用 `POST /api/assistant`。GitHub 镜像只显示前往主站的链接，保留路径、选项与锚点，禁止向镜像提交问答。
- 文章专属提问只在文章页出现。入口支持 Enter 和空格，Esc 关闭后焦点返回按钮。
- Demo/mock 模式必须显式开启
- 不要随意修改已稳定的 AI 助手 UI（面板、气泡、来源卡片、输入框）
- 后端修改不应顺带改前端，反之亦然

---

## 8. 文档管理规范

### 8.1 代码与本机文档

Windows 上的 `E:\CODE\Website` 是工作目录。网站仓库位于 `E:\CODE\Website\web`，在这里运行网站的 Git、Hexo 和维护命令。macOS 新安装示例使用 `~/Code/Website/web`，已有克隆以 `git rev-parse --show-toplevel` 的结果为准。

- 网站维护先读 `AGENTS.md`，常用命令见 `CLAUDE.md`，写作规范见 `BLOG_WRITING_GUIDE.md`。
- 同级的 `..\docs` 存放版本任务书和体验评审，独立于网站 Git。按本次任务选读相应文件。历史排障、运维和反馈文档如有本地副本，可作为补充参考。
- 同级的 `..\studio` 和 `..\analytics` 是各自独立的私有仓库。分别按所在目录的 `AGENTS.md` 和 `README.md` 操作，不要把工具、草稿、私有数据或整个上级目录提交给网站仓库。

### 8.2 历史文档归档状态

- 原网站仓库 `web/docs/` 下的 20 份早期文档为阶段性开发草案与初版方案，已自然过时。其关键架构事实已完整沉淀至 `AGENTS.md` 与 `AI助手维护与排障.md`。
- 外部工程文档目录中原有的 8 份过程文档（包括《项目总览》、《架构设计》、《开发日志》、《测试记录》、《项目待办》、《交接单》、《项目规范》、《Codex踩坑记录》等）的技术要点已全部抽取合并至 `AI助手维护与排障.md`、`Cloudflare运维与安全.md` 及 `AGENTS.md`。
- 历史开发过程与草稿不再维护，禁止再依赖已废弃的旧文档做决策。

---

## 9. Git 规范

### 9.1 提交规范

**禁止默认使用 `git add .`**。

原因：本地曾存在或可能存在不应提交的文件（`.dev.vars`、`.wrangler/`、临时调试脚本、本地测试凭据等）。

提交时必须精确指定文件：
```bash
git add <file1> <file2> ...
```

执行 commit 前必须：
```bash
git status
git diff
git diff --cached --check
```

确认：
- 没有 secret
- 没有临时文件
- 没有与本任务无关的修改
- 没有误提交本地工具

**禁止行为**（除非用户明确要求）：
- `git reset --hard`
- `git clean -fd`
- force push
- 删除分支
- 重写历史
- 修改 main 历史

### 9.2 分支策略

```
main（Production 基线）
  └── feature/preview 分支 → 本地测试 → Preview 验证 → merge main
```

- 不要在 main 上直接开发
- 历史 Preview 分支 `codex/ai-assistant-preview` 已合并，不要默认复用
- 新阶段开发前根据用户要求决定：新建分支、新建 preview 分支、或复用已有分支

### 9.3 提交消息格式

```
<type>: <description>
```

Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `ci`

---

## 10. 修改代码时的行为要求

### 10.1 核心原则

1. **修改前先理解架构** — 阅读相关代码和文档，不要根据旧报告猜测当前实现
2. **先定位问题再修复** — 复现 → 收集事实 → 缩小范围 → 分析根因 → 最小方案 → 修改 → 测试
3. **不盲目修改** — 代码事实优先于历史文档；如果文档和代码冲突，指出冲突，不得静默猜测
4. **不随意重构** — 不要为了"顺便优化"而重构无关代码
5. **保留测试** — 修改后运行测试，确保已有功能不被破坏
6. **不删除历史功能** — 现有机制来自真实问题的调试，不要轻易删除

### 10.2 修改范围

- 只修改与任务直接相关的文件
- 不"顺便"改样式、重构、清理代码
- 如果任务只涉及后端 RAG，不应顺便改 UI
- 如果用户要求"只分析"，则不得修改任何代码

### 10.3 验证要求

**代码任务完成标准**：
- 根因明确
- 修改范围最小
- 无无关改动
- 相关测试通过
- 全量测试按需要通过
- `npm run build` 成功
- `git diff --check` 成功
- 未泄露 secret
- Preview 按需要验证
- 文档按需要同步

**文档任务完成标准**：
- 基于真实代码和真实历史
- 不编造
- 不删除重要历史
- 标记当前版本状态

### 10.4 任务完成后报告

必须报告：
- 修改的文件及原因
- 测试命令和结果
- Git 状态
- 剩余风险

不得把"应该通过"写成"已经通过"。

### 10.5 禁止行为

- 不默默扩大任务范围
- 不擅自 git commit / push / merge（需用户明确允许）
- 不在没有验证根因的情况下连续修改多个模块
- 不声称测试通过除非实际运行过
- 不声称 Cloudflare/DeepSeek/D1 线上行为正确除非有真实验证

---

## 11. 关键约束总结

1. **不要破坏 v1.0 基线**
2. **优先使用代码解决确定性任务，需要 NL 理解和内容综合时才用 RAG + LLM**
3. **小型个人网站不要过度设计**（不需要 1000+ 文档优化、多租户、多 Agent、复杂向量数据库）
4. **简单 > 可验证 > 可回退 > 可维护**
5. **安全第一** — API key 永不在前端、用户内容永不在日志、来源可信链不可绕过
