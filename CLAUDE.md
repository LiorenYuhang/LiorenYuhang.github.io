# CLAUDE.md — AI 协作入口指引

> 本项目为个人技术网站（Hexo + NexT + Cloudflare Pages + 站内 AI 助手）。
> AI Agent 进入项目执行任何任务前，请先查阅对应规范。

## 1. 唯一总工程规范 (Single Source of Truth)

开始任何代码修改、博客维护或部署前，必须阅读：
- [`AGENTS.md`](AGENTS.md) — 项目总工程规范，包含架构、目录树、代码与 Git 规范、安全约束与测试要求。

## 2. 本地目录

Windows 上从 `E:\CODE\Website\web` 运行网站命令。macOS 示例使用 `~/Code/Website/web`，已有项目沿用实际的仓库根目录。

- `../docs/` 存放本机任务书和体验评审。根据本次需求选读，文档目录独立于网站仓库。
- `../studio/` 和 `../analytics/` 分别是私有写作工作台和访问统计仓库，操作前读取各自的 `AGENTS.md`。
- 查阅 AI 助手排障、Cloudflare 运维或历史反馈资料时，先确认本地文件是否存在，结合网站源码和实际配置判断。

## 3. 常用开发与测试命令

```bash
npm run build                         # 构建知识库 + Hexo 静态站点 + 复制路由
npm run test:4b                       # Functions 后端测试体系（11 套件，71 用例）
node tests/search.test.js             # BM25 站内检索与双评分基准测试（59 用例）
node tests/search-regression.test.js  # 检索边界与 Badcase 回归测试（5 用例）
npx hexo server                       # 本地 Hexo 预览服务
```

## 4. 黄金工作原则

1. **代码事实优先**：若旧文档与代码冲突，以代码为准；严禁直接修改构建产物（`knowledge-base.json`、`public/`）。
2. **最小修改范围**：专注任务本身，严禁顺便重构无关模块；API Keys 绝不下发客户端与生产日志。
3. **验证闭环**：提交前确保 `npm run test:4b` 全绿、检索单测全绿、`npm run build` 成功且 `git diff --check` 无空白异常。
