# 年度回顾与技术年轮维护

在网站根目录执行，Windows 与 macOS 使用相同命令。

Windows 可用 `Set-Location E:\CODE\Website\web`，Mac 可用 `cd ~/Code/Website/web`（以实际克隆位置为准）。先用 `git status -sb` 检查本地改动，确认可快进后用 `git pull --ff-only origin main` 同步主分支。首次安装或锁文件变动时，在本机用 Node.js 20 或更高版本运行 `npm ci`。网站仓库不负责同步尚未公开的草稿。

```sh
npm run year:new -- 2027
npm run year:preview -- 2027
```

第一条创建 `years/2027.yml`，已有同名文件时退出。第二条在系统临时目录构建站点，仅在本机 `http://127.0.0.1:4116/year/2027/` 预览。按 Ctrl+C 结束，改完配置后重新启动。端口占用时可设置环境变量 `PORT`。预览包含已公开年份和指定的一个草稿，不启动云端 API。查看已有年份直接运行 `npm run year:preview -- 2026`。

## 编辑

参照 [2026.yml](2026.yml) 填写短标题、开场和章节。年份单独填写，封面默认沿用《望星人》。`chapters` 可按阅读顺序增减，每幕只放一种主素材。

```yaml
chapters:
  - label: 麻将
    heading: 实验台上，立着一块麻将
    text: 我把麻将立在动平台上，用手慢慢倾斜底座。
    posts: [6-pus-stewart-4-attitude-stabilization]
    links: [读姿态稳定实验]
    poster: ./attitude.jpg
```

- `posts` 写当年公开文章在 `source/_posts/` 下的文件名，省略 `.md`。链接按 Hexo 实际地址生成，日期默认取第一篇的发表日，时间段用 `period`，原文小节用 `fragment`。`links` 是对应的短链接文字，省略则用原题。`label` 用两三个字方便手机跳转。
- 默认取 `source/_data/topics.yml` 的专题主图或演示。可用 `image` 或 `video` 指定替换素材，并提供 `alt`、原始 `width` 和 `height`。视频需配静态 `poster`，点击才加载。图片出处用 `credit`，短引文用 `quote`。来信插图用 `letters: true`，多篇文章配图用与 `posts` 一一对应的 `frames`。
- `/images/…` 只引用站内已有公开素材。年度专用素材放在 `years/年份/`，以 `./文件名` 引用。只有当该年生成时才会输出引用的文件。未公开的年终文章和视频请留在仓库外。
- 年终文章公开后，`essay` 填文章文件名（省略 `.md`），可跨年。年度视频公开后，`film` 填 HTTPS 观看链接。各项为 `null` 时隐藏，两项均空则不留空位。

## 发布开关

默认 `status: draft`。确认内容可公开后改为 `status: published`，运行 `npm run build` 生成本地静态文件。没有公开年份时不生成 `/year/` 和页脚入口。按年份倒序生成索引。构建命令本身不发布网站。

`tools/public-posts.js` 按站点时区筛选公开文章并按路径去重。回顾末尾按可用情况显示年度视频、年终总结和当年技术年轮。全年文章仍在文章归档中。

## 技术年轮

`/timeline/` 与年度回顾共用公开文章索引，按发表时间从早到晚排列。封面每年一圈，圆点按节点顺序排列。切换阅读路径时，刻度旋转，符合条件的圆点亮起。只有一个可见年份时，页面隐藏年份选择框。第二个年份有可见节点后，选择框自动恢复。旧链接如 `/timeline/?year=2026#y2026` 仍可使用。年度回顾发布后，两页自动互相链接。

年轮只收录手动选定的节点。新增或编辑时，在 [timeline.yml](../source/_data/timeline.yml) 的 `posts` 下按文章源文件名（省略 `.md`）配置。`label` 写标题，`note` 写一句说明，`action` 写原文入口文字。`related` 可按 `id` 关联同一节点的较早文章。`links` 可补充入口。实机演示和代码仓库从专题配置读取。`direction` 可指定 `research`（机器人研究）、`engineering`（机器人工程）、`dev`（开发实践）或 `ai`（AI 应用）。省略时优先匹配文章分类，无法匹配时归入开发实践。

`route` 填 `robot` 或 `web`，将文章编入并联机器人或网站演进路径。`pin` 填短标题，置顶在“精选”菜单中，原节点仍按时间排列。`hidden: true` 只从年轮隐藏该节点。没有原文的节点须经作者选定，按 `milestones` 现有格式填写本站公开仓库的完整提交编号和实际提交日 `event_date`（北京时间，带引号）。不会从文章发表日推断实验时间。

例如，编辑已有文章时可在 `posts` 下保留一份配置，按需填写以下字段。

```yaml
posts:
  6-pus-stewart-4-attitude-stabilization:
    label: 基座在晃，怎样让动平台保持原来的姿态？
    direction: research
    route: robot
    pin: 姿态稳定
```

### 本地预览与发布

年轮在筛选条件改变时写入浏览器历史。依次点“并联机器人”“网站演进”“全部”，用后退、前进检查地址栏、筛选按钮、圆点与节点数量是否一致。从“精选”跳到节点时，检查吸顶栏数字与高亮位置。旧方向链接如 `?direction=research` 仍可用，同时指定阅读路径（如 `?route=robot`）时以路径为准。

年度回顾末尾保留 `/year/2026/#journal` 和 `/year/2026/#journal-list` 两个旧锚点，均可直达结尾的链接。

Windows 和 macOS 都可以在网站根目录运行 `npm run year:preview -- 2026`，然后打开 [技术年轮](http://127.0.0.1:4116/timeline/)、[并联机器人](http://127.0.0.1:4116/timeline/?route=robot) 或 [网站演进](http://127.0.0.1:4116/timeline/?route=web)。修改配置后重新启动预览。用 `node --test tests/timeline.test.js` 检查跨年归档、去重和可见性。

发布前运行 `npm run build`。年轮和年度回顾分别生成，年轮不要求先配置年度回顾。页脚只在有可见节点时显示年轮入口。两个域名共用统计标识 `$timeline`，自建统计不记录年份、方向或阅读路径参数。

经授权推送 `main` 后，Cloudflare Pages 和 GitHub Actions 分别构建。检查 [主站年轮](https://lyhhub.pages.dev/timeline/) 与 [镜像年轮](https://liorenyuhang.github.io/timeline/)，从年度回顾结尾进入年轮，再返回同一域名的年度回顾。
