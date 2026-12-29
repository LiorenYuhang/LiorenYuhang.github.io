# 维护学术档案与双语简历

公开资料只改 [public.yml](public.yml)。中文入口保留 `/about/`，英文入口为 `/about/en/`。网页、BibTeX、知识库里的中文关于页和四份简历共用这份资料。

## 重新生成

在网站根目录使用 Node.js 20.19 或更高版本。首次克隆后执行 `npm ci`。打印使用本机的 Chrome 或 Edge，Windows 和 macOS 使用同一个命令。

```sh
npm run profile:build
```

该命令运行常规网站构建，再按学术和工程两种版式导出中英文 A4 PDF。网页在 `public/about/`，引用库在 `public/about/publications.bib`。PDF 默认保存在用户目录下的 `.website-profile/exports/`，文件名为 `Yuhang-Liu-{academic,engineering}-{zh,en}.pdf`。可以通过 `npm run profile:build -- --out "绝对路径"` 指定网站工作树外的目录，重新导出会更新同名文件。

只生成网站执行 `npm run build`。公开构建不调用 PDF 导出器，不读取本机私有数据。预览上一次构建的静态站点可运行以下命令。

```sh
npm run server -- --static --ip 127.0.0.1 --port 4130
```

打开 [中文](http://127.0.0.1:4130/about/)、[英文](http://127.0.0.1:4130/about/en/) 和 [BibTeX](http://127.0.0.1:4130/about/publications.bib)。替换数据后重新生成并刷新。静态站点没有云端 API。

Windows 也可把 `$env:PROFILE_CHROME` 设为浏览器可执行文件的路径，macOS 可在命令前传入 `PROFILE_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`。Windows 已验证，Mac 请检查苹方字体、页码、换行以及复制的中文是否正确。

## 如何更新一条成果

1. 论文在 `papers` 追加或修改一条。保留唯一且稳定的 `key`，类型为 `article` 或 `inproceedings`，`authors` 按原文顺序全列，标题使用原刊题名，`doi` 填不含网址前缀的标识符。`volume` 和 `issue` 用带引号的文字，页码写成 `61–69`。未提供 DOI 时页面不生成对应链接。英文和中文名字按 `name` 匹配，加粗本人的署名。
2. 专利在 `patents` 记录正式题名、发明人、编号、公告来源和已核实的日期与状态。正式科研项目在 `projects` 中按开始时间倒序排列。网页展示项目名称、计划来源、起止月份和本人参与的工作，`rank` 仅在本地简历排版时显示。名单顺序不能解释成贡献比例。
3. 一般说明用 `zh` 和 `en` 分别维护。论文题名、作者、专利题名按来源保留原文，无正式译名时不要杜撰。`work.url` 使用站内公开文章路径，`code.repo` 使用公开的 GitHub 仓库名。开源仓库改成私有后及时移除链接。
4. 重新生成后，检查两个语言版本、`.bib` 条目和四份 PDF。增删长标题后看一下 A4 分页，确认作者、正文和 DOI 没有跨页断裂或遮挡。学术版先列研究和论文，工程版先列实现、测试结果和代码。两版都保留完整论文列表。

## 仅本机的补充经历

可在 Windows 的 `$HOME\.website-profile\private.yml` 或 macOS 的 `~/.website-profile/private.yml` 另建补充资料。该文件不放进仓库。格式如下，`kind` 可选 `academic` 或 `engineering`，省略时适用于两个版本。未提供对应语言时该条自动略去。

```yaml
extra:
  - kind: engineering
    zh:
      title: "仅供投递的经历标题"
      text: "可向该接收方披露的职责和成果"
    en:
      title: "Experience title"
      text: "Verified details for this recipient"
```

运行 `npm run profile:build -- --private` 才会读取这个文件，输出名增加 `-private` 后缀，不会覆盖默认导出的四份文件。给他人发送前核对内容和文件名。不要将私有履历、生成的 PDF、校对清单或临时文件加入站点源码。

## 资料依据

- 教育、校邮、研究方向、竞赛和工具沿用原网站[中文关于页的历史版本](https://github.com/LiorenYuhang/LiorenYuhang.github.io/blob/c499d396c1b33f7367636e1958cae0a8c594b153/source/about/index.md)。两项科研项目按本人补充的科研开展情况表更新。项目英文名为说明性翻译。
- 四篇论文分别可按 [OVJ 期刊页](https://www.openveterinaryjournal.com/?mno=317905)、[《综合智慧能源》当期目录](https://www.hdpower.net/CN/volumn/volumn_1336.shtml)、[Energy Reports 元数据](https://api.crossref.org/works/10.1016/j.egyr.2023.04.171)、[ACPEE 元数据](https://api.crossref.org/works/10.1109/ACPEE53904.2022.9783675) 核对。Energy Reports 增刊标识沿用原关于页。
- 专利来源在每条记录的 `source`。南非专利按 [2023 年 5 月公报，第 396 页，第 72 栏](https://iponline.cipc.co.za/Publications/PublishedJournals/E_Journal_May%202023%20Part%202.pdf#page=396) 排列发明人，2 月申请记录的次序不同。
- `work`、`code`、`skills` 仅用于本地工程简历，不在关于页和对应的知识库条目中展示。工程结果可沿 `work.url` 回到对应实验文章。升降试验的数值来自编码器和正运动学重建，保留这个限定条件。

## 文件位置

`tools/profile.js` 负责公开数据和 BibTeX。`scripts/profile.js` 注册 Hexo 模板和引用库路由。页面见 `layouts/profile.njk`、`source/css/profile.css` 和 `source/js/profile.js`。两个入口保留在 `source/about/` 下，站内检索只收一份中文正文。简历版式见 `profile/cv.njk`、`profile/cv.css`，本机导出命令实现在 `tools/profile-pdf.js`。
