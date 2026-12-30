# 维护学术档案与双语简历

正式履历、论文和专利资料在 [public.yml](public.yml) 维护。中文页 `/about/`、英文页 `/about/en/`、BibTeX、知识库里的中文关于页和四份简历共用这份资料。

桌面首页的头图下方直接显示专题。屏幕宽度不超过 991 px 时，侧栏收起，首页改在头图下方显示学校、身份和研究方向。学校和身份取自 `public.yml` 的 `school.zh` 和 `role.zh`，研究方向短句取自 [首页配置](../source/_data/home.yml) 的 `field`。中英文档案沿用导航中的「关于」和「EN」入口。

## 仅调整中英文网页

[web.yml](web.yml) 只影响两个语言版本的网页。修改后运行 `npm run build` 即可，简历、BibTeX 和知识库仍使用原始资料。

- `paper_order` 按展示顺序填写 `papers` 中的 `key`。未列出的论文按原顺序排在末尾。年份放在出处行，若会议名称以发表年份开头，页面会省去重复的年份。调整展示顺序时保留原文署名顺序。
- `glosses` 按论文的 `key` 或专利号填写英文短释。英文页保留中文原题，用 “English summary” 标明短释，避免误作正式译名。
- `research` 按 `public.yml` 中的 `research.icon` 对应研究方向。用 `text.zh` 和 `text.en` 简述研究问题和个人完成的工作。中英文的实验条件、数据和项目分工应一致。两种语言的研究方向均只展示图标、标题和说明。

## 引用与导出

中英文页面都从「引用 / Cite」展开单篇引用，默认使用 IEEE。每篇论文可单独切换 IEEE、GB/T 7714、APA 和 BibTeX，切换页面语言时保留已选格式。「复制引用」复制当前显示的纯文本。浏览器拒绝剪贴板权限时会选中文本，方便手动复制。单条引用不预填编号，便于粘贴到已有的参考文献列表中。

选择 BibTeX 后可下载单篇 `/about/publications/<key>.bib`。论文区顶部的「全部 BibTeX」仍下载整库 `/about/publications.bib`。链接中的论文键后可附加 `-ieee`、`-gb`、`-apa` 或 `-bibtex`，例如 `/about/#Ma2023Electricity-ieee`。

所有格式均从 `public.yml` 的论文记录生成。英文姓名按名在前、姓在后填写，中文姓名和题名保留原文。`ieeeVenue` 可填期刊或会议的标准缩写，`sentenceTitle` 可填按句首大小写排版的英文题名，会议论文可用 `publisher` 补充出版者。这三个字段只用于格式化引用，不覆盖正式题名和刊名。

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
- 本地工程简历使用 `work`、`code`、`skills`。中英文关于页和知识库的关于页条目均不展示这三组数据。工程结果可沿 `work.url` 回到对应实验文章。升降试验的数值来自编码器和正运动学重建，保留这个限定条件。

## 文件位置

`tools/profile.js` 负责公开数据和引用格式。`scripts/profile.js` 注册 Hexo 模板、单篇和整库 BibTeX 路由。页面见 `layouts/profile.njk`、`source/css/profile.css` 和 `source/js/profile.js`。复制和展开交互复用 `source/js/site-shell.js`。两个入口保留在 `source/about/` 下，站内检索只收一份中文正文。简历版式见 `profile/cv.njk`、`profile/cv.css`，本机导出命令实现在 `tools/profile-pdf.js`。
