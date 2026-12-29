---
title: 隐私说明
date: 2026-12-29 17:50:00
type: privacy
toc:
  enable: false
sidebar: true
indexing: false
comments: false
---

本站由刘宇杭维护。以下说明适用于 Cloudflare 主站和 GitHub Pages 镜像，更新于 2026 年 12 月 29 日。

## 本站自建的访问分析

我希望了解读者从哪里找到文章、哪些内容值得继续写，以及哪些资料链接有人使用。两个站点的浏览器脚本会向主站发送少量计数，在独立的 Cloudflare D1 数据库中按北京时间的日期、站点、公开内容编号和来源类别汇总。只有站主可以查看和导出汇总。

- **来源与浏览**　记录页面浏览次数。常见站外来源只保留域名类别，其他来源归入其他站外、站内跳转或直接及未知。
- **阅读与点击**　文章记录到达正文 25%、50%、75%、90% 的次数，以及页面可见且近期有操作的累计秒数。记录资源链接的点击总数，并区分到达 90% 后点击 GitHub、原始视频和下载资料的次数。滚动到页面底部不能说明读完文章，点击也不能证明已下载。
- **搜索**　站内搜索在浏览器中进行。统计只累计无结果的次数，不上传搜索词。搜索词可能出现在本地地址栏、历史记录以及你分享的搜索链接中。

访问分析不设置跟踪 Cookie，不生成访客标识或设备指纹，不统计独立访客。统计库不保存 IP 地址、完整来源网址、查询参数、原始搜索词、邮箱、留言或 AI 对话。数据按天汇总，默认保留 90 天，站主可缩短至 30 天或 7 天。查询按保留期截断，过期记录在下次写入或站主清理时删除。托管商的网络日志和备份按各自政策处理。

## 主站的 Cloudflare Web Analytics

Cloudflare Pages 还会在主站页面中自动加载独立的 [Web Analytics 脚本](https://developers.cloudflare.com/web-analytics/data-metrics/data-origin-and-collection/)，收集页面浏览与加载性能指标。GitHub 镜像未使用这段脚本。主站的这项服务早于本站自建统计启用，部分数值基于抽样估算。

为了查看历史趋势，我在本地单独保留了 2026 年 12 月 29 日以前的主站日汇总，只含日期、浏览量、访问次数和抽样标记。历史汇总不与新系统的计数相加，也不用于推算阅读深度或点击行为。

## 你的选择

浏览器开启“请勿跟踪”（DNT）或全局隐私控制（GPC）时，本站自建统计会停用。下面的开关也只控制当前域名的自建统计，无法关闭 Cloudflare 独立加载的脚本。若要一并停用，可在浏览器中拦截 `static.cloudflareinsights.com` 的脚本。停用偏好只保存在浏览器本地，清除站点数据后需重新设置。分析脚本被拦截或停用时，仍可正常阅读。

<div class="privacy-choice">
  <p id="privacy-status" role="status">关闭 JavaScript 时不发送访问统计。</p>
  <button id="privacy-switch" type="button" hidden>停用本站自建统计</button>
</div>

主站和镜像的浏览器设置各自独立。要在两边都停用，请分别打开[主站停用入口](https://lyhhub.pages.dev/privacy/#analytics-off)和[镜像停用入口](https://liorenyuhang.github.io/privacy/#analytics-off)。

## 留言、搜索与 AI 助手

提交留言或评论时，昵称与公开内容会展示在页面上。选填的邮箱用于回复通知，不会作为评论内容公开。提交时使用 Cloudflare Turnstile 验证并进行反垃圾限制。请勿在公开内容中填写隐私信息。

使用站内 AI 助手时，你提交的问题和必要的上下文会交由本站服务处理，可能调用 DeepSeek 生成回答。对话可在当前标签页的会话存储中保留。请勿输入密码、证件号或其他敏感信息。停用访问分析不会关闭这些由你主动使用的功能。

## 托管与联系

网络请求会由相应的托管服务处理。GitHub Pages 会出于安全目的记录访问者的 IP 地址。镜像的统计请求也会到达 Cloudflare 主站。详情可查阅 [Cloudflare 隐私政策](https://www.cloudflare.com/privacypolicy/) 和 [GitHub Pages 数据说明](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)。

如需反馈问题或处理公开留言，请通过[关于页](/about/)中的邮箱联系我。

<script src="/js/privacy.js" defer></script>
