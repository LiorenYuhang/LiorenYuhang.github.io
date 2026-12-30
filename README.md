# 刘宇杭的个人网站

[主站](https://lyhhub.pages.dev/) · [文章归档](https://lyhhub.pages.dev/archives/) · [学术档案](https://lyhhub.pages.dev/about/) · [English profile](https://lyhhub.pages.dev/about/en/) · [GitHub Pages 镜像](https://liorenyuhang.github.io/)

我在这里记录机器人实验、控制软件和这个网站本身的开发过程。网站用 Hexo 和 NexT 生成静态页面，主站还通过 Cloudflare Pages Functions 提供站内问答和留言等服务。

## 从文章找到代码

| 专题 | 可以先看 | 对应源码 |
| --- | --- | --- |
| [主动稳定与扰动抑制](https://lyhhub.pages.dev/start-here/active-stabilization/) | [手动倾斜基座时，上盘怎样保持姿态？](https://lyhhub.pages.dev/start-here/active-stabilization/?case=attitude) | [位置伺服](https://github.com/LiorenYuhang/6pus-bone-drill-position-control)、[受力反馈辅助位置控制](https://github.com/LiorenYuhang/6pus-bone-drill-force-assisted-position-control)、[原生轴向力控](https://github.com/LiorenYuhang/6pus-bone-drill-force-control) |
| [机器人软件与系统工程](https://lyhhub.pages.dev/start-here/robotics-systems/) | [一根电缸用 UART，多根电缸怎样共用总线？](https://lyhhub.pages.dev/2026/06/16/因时微型伺服电缸-ROS2控制-从UART到Modbus总线/) | [UART 驱动](https://github.com/LiorenYuhang/inspire-motor-uart)、[Modbus RTU 驱动](https://github.com/LiorenYuhang/inspire-motor-modbus) |
| [网站与 AI 工程实践](https://lyhhub.pages.dev/start-here/web-ai/) | [站内助手怎样检索文章并给出引用？](https://lyhhub.pages.dev/2026/08/14/从一个想法到可用系统：Hexo%20个人网站站内%20AI%20助手开发复盘/) | [知识库生成](scripts/build-knowledge-base.js)、[问答接口](functions/api/assistant.js) |

## 本地预览

在仓库根目录使用 Node.js 20 和 npm，与 [GitHub Pages 构建环境](.github/workflows/deploy.yml) 保持一致。

```bash
npm ci
npm run build
npm run server
```

打开 [localhost:4000](http://localhost:4000/)。构建命令先更新知识库，再将静态页面生成到 `public/`。修改文章后可在 Hexo 服务中预览排版，更新问答使用的知识库需要重新构建。

Hexo 本地服务只预览站点页面。要调试 `/api/*`，先按 [.dev.vars.example](.dev.vars.example) 和 [Wrangler 配置](wrangler.jsonc) 准备相应服务的本地变量和数据库，再在构建后执行 `npm run pages:dev`。请将密钥保存在本机，勿写入前端或提交到仓库。

## 内容和页面在哪里改

| 内容 | 源文件 |
| --- | --- |
| 文章与配图 | [文章](source/_posts/) · [图片](source/images/) · [写作规范](BLOG_WRITING_GUIDE.md) |
| 首页 | [首页模板](layouts/home.njk) · [头图、望星人和窄屏研究方向](source/_data/home.yml) · [首页样式](source/css/home.css) |
| 专题 | [专题顺序、演示与仓库链接](source/_data/topics.yml) · [专题模板](layouts/topic.njk) |
| 中英文简介、论文与 BibTeX | [学术档案维护说明](profile/README.md) |
| 站内检索与问答 | [页面搜索](source/js/site-search.js) · [问答面板](source/js/ai-assistant.js) · [服务端逻辑](functions/lib/) |
| 留言与评论 | [留言页](layouts/guestbook.njk) · [评论接口](functions/api/comments.js) |

`main` 分支保存源码。推送到该分支会触发 GitHub Actions，把 `public/` 的静态内容发布到 `gh-pages`。镜像上的站内问答会引导读者前往主站。
