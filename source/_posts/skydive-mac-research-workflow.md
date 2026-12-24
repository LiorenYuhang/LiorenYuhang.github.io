---
title: "Skydive 初体验 — 让 ChatGPT 和我一起操作 Mac"
date: 2026-12-15 22:46:19
lang: zh-CN
permalink: skydive-mac-research-workflow/
tags: [Skydive, ChatGPT, AI Agent, macOS, 科研工作流]
categories: AI 应用
description: "第一次在 Mac 上用 Skydive，我和 ChatGPT 看着同一块屏幕，边讨论边查论文，也一起整理了方案、搭了仿真框架。结合这次体验，聊聊它怎么操作电脑，以及做课题时哪些事还得自己验证。"
---

平时做课题，我会和 AI 讨论方案，也会把一些具体的工作交给 Agent。以前搭 ROS 系统的时候，我就让 Agent 帮忙做过一些调整。

两个人坐在一台电脑前讨论问题，说一句“你看这里”，鼠标往屏幕上一指，对方就知道我说的是哪一项。换成在聊天窗口里问 AI，要是它看不到我的屏幕，光解释这个“这里”在哪儿，有时就得写上几句，或者截张图发过去。

今天凌晨，OpenAI 发布了 [Skydive](https://openai.com/index/meet-skydive/)。我也在 Mac 上试了试。给它相应的权限以后，我和 ChatGPT 可以看着同一块屏幕讨论，它还可以直接操作电脑。查资料时，我一边说，它一边查。看到搜索结果，想换个条件，随时可以打断它。

<!-- more -->

## 一、边聊边查论文

Skydive 就在 Mac 版 ChatGPT 里。图 1 中鼠标指着的这个小图标，就是它的入口。

<figure>
  <img src="/images/15-skydive/01-chatgpt-entry.webp" alt="ChatGPT 桌面应用左下角，鼠标停在 Skydive 图标上，显示 Open Skydive" width="1440" height="810" style="display: block; width: 100%; max-width: 560px; height: auto; margin: 0 auto;">
  <figcaption style="position: static; display: block; margin: 0.7em auto 0; text-align: center; font-size: 0.85em; line-height: 1.6;">图 1. ChatGPT 里的 Skydive 入口。图片来自 <a href="https://openai.com/index/meet-skydive/" target="_blank" rel="noopener">OpenAI《Meet Skydive》</a>。</figcaption>
</figure>

Skydive 支持语音和文字，同一次对话里就可以来回切换。

这次我用语音和它讨论方案，聊到了传统控制、预测和强化学习残差。聊到一种做法，想知道以前有没有人做过，我就接着让它查相关的论文，找到以后又让它把论文下载了下来。

如果有现成的英文篇名，复制粘贴一下，比对着电脑念一遍方便。可讨论方案的时候，往往连论文叫什么都不知道。要找的是哪一类文章，刚才倒是已经说得很具体了。这时候能顺着前面的话直接往下查，就省得把问题重新组织一遍。

后来我和它把讨论的内容整理成方案，又在 Mac 上搭了一个仿真框架。我的开发和科研工作分散在几台电脑上，所以搭框架时就考虑了可移植性。项目已经放进了 GitHub 私有仓库。

## 二、看着同一块屏幕

除了查论文，我还用 Skydive 整理了之前的聊天和项目。写这篇博客时，我和它一起翻了翻自己的旧文章，又看了看 [OpenAI 的官网](https://openai.com/index/meet-skydive/)。

给这篇文章配好图以后，我让它在 Chrome 里打开本地预览。原本想看看图片排得怎么样，读下来，倒是正文有几段想改。页面就开在眼前，我可以边看边说，告诉它哪一段想保留，哪一段需要重写。

为了不把私人聊天和项目内容截进去，文中三张图都取自 OpenAI 的官方介绍和演示视频。图 2 里打开的是 Photoshop，顶部中央带麦克风图标的那一小条就是 Skydive。

<figure>
  <a href="/images/15-skydive/02-skydive-in-app.webp" target="_blank" rel="noopener"><img src="/images/15-skydive/02-skydive-in-app.webp" alt="OpenAI 的 Photoshop 演示画面，顶部中央可见带麦克风图标的 Skydive 输入框" width="2840" height="1720" loading="lazy" style="display: block; width: 100%; height: auto; margin: 0 auto;"></a>
  <figcaption style="position: static; display: block; margin: 0.7em auto 0; text-align: center; font-size: 0.85em; line-height: 1.6;">图 2. Skydive 悬浮在应用窗口上方。图片取自 OpenAI <a href="https://player.vimeo.com/video/1254654048?h=2fd66cbc22" target="_blank" rel="noopener">官方演示视频</a>的封面，点击图片可查看原图。</figcaption>
</figure>

按 OpenAI 的介绍，Skydive 也能反过来指给我看。比如学 Photoshop 时，不知道某个按钮在哪儿，可以让它直接在屏幕上圈出来。

想自己操作时，可以随时接过鼠标。不过按[官方帮助](https://help.openai.com/en/articles/20001745-using-skydive-on-your-mac)的说明，移动鼠标或打字可能只会暂时打断它，有些动作还会继续。要结束当前任务，可以点 **Stop**。

## 三、它怎么知道下一步该点哪里？

还是拿查论文举例。点了一篇论文的链接，浏览器可能直接打开 PDF，也可能先跳到论文的介绍页。前一种情况已经能看到正文了，后一种还得在页面上找 PDF 入口。光知道刚才点了哪个链接，还不知道下一步该干什么。

用我平时做控制的说法，页面的变化就是**反馈**。根据上一步操作的结果，决定下一步怎么做，这样就构成了一个闭环。

[OpenAI 的 Computer use 开发文档](https://developers.openai.com/api/docs/guides/tools-computer-use)里就有一种很直观的做法。程序把屏幕截图交给模型，模型给出要做的动作，程序执行完，再把新的截图发回去。照这个办法，哪怕事先不知道这个网站的下载按钮在哪儿，也可以根据打开后的页面继续找。

Skydive 在这个过程中改了什么？图 3 把两种做法放在了一起。

<figure>
  <img src="/images/15-skydive/03-screen-and-voice.png" alt="上图按截图、发送截图、操作、再次截图排列，下图中实时画面和音频在多次操作期间持续输入" width="1650" height="993" loading="lazy" style="display: block; width: 100%; height: auto; margin: 0 auto;">
  <figcaption style="position: static; display: block; margin: 0.7em auto 0; text-align: center; font-size: 0.85em; line-height: 1.6;">图 3. 逐次截图与连续接收画面、语音的区别。机制示意图来自 <a href="https://openai.com/index/meet-skydive/" target="_blank" rel="noopener">OpenAI《Meet Skydive》</a>。</figcaption>
</figure>

图 3 上半部分是 OpenAI 以前用的逐次截图方式。下半部分是 Skydive。蓝色的 Action 方块表示模型在操作电脑。看它上面的两行，操作还在进行，画面和声音也在往模型里传。

按 OpenAI 在 [《Meet Skydive》](https://openai.com/index/meet-skydive/) 里的介绍，Skydive 会把整个桌面的实时视频传给模型。用语音时，声音也会被编码成一小段一小段的数据，直接送给模型。所以一句话还没说完，它就有可能先做起前面已经说清楚的事。

再看刚才那个例子。假设浏览器正在打开论文，页面一变，模型就有机会看到新的内容，省去了专门再请求一次截图的等待。这里讲的是连续传画面的好处。模型实际每秒处理多少帧、怎么挑选画面，前面这份介绍没有交代。

这也提醒我，即便项目放在私有仓库里，只要我把它打开在桌面上，Skydive 就能看到屏幕上显示的内容。按 [OpenAI 的说明](https://openai.com/index/meet-skydive/)，Skydive 不保存屏幕图像、视频或麦克风音频。如果安全检查标记了问题，OpenAI 可能保留提示内容或语音转录、屏幕内容的文字摘要和操作记录。哪些资料可以打开给它看，哪些文件可以上传，还得自己确认。

## 四、同一个模型，快了多少？

OpenAI 在[系统卡的 Skydive 附录](https://deploymentsafety.openai.com/gpt-6-1-terra/skydive)里写明，Skydive 用的是 GPT‑6.1 Terra。[官方发布的对比测试](https://openai.com/index/meet-skydive/)中，两边用的都是这个模型。

在 OSWorld 2.1 这套桌面任务里，原有的 ChatGPT 电脑操作功能每项任务约用 11 分钟，Skydive 约用 2 分钟，准确率相近。除了图 3 里画出来的部分，OpenAI 还优化了模型接收和处理画面、声音的过程，重新开发了连接模型和电脑的软件。各部分分别省了多少时间，单凭这组结果分不出来。

我这次没有做计时对比。论文网站响应慢，点完链接一样得等，浏览器也要花时间把 PDF 显示出来。

## 五、以后我想怎么用 AI 做课题

研究怎么把强化学习用到机器人控制里，是 AI 和我课题的一种联系。今天试完 Skydive，我更想聊聊另一种。就算暂时不改机器人的控制算法，AI 也已经开始改变我做这个课题的方式了。

拿画实验曲线来说，问 ChatGPT 怎么画，得到一段代码，我可以自己拿去跑。用上 Agent，可以让它直接在工程里改程序、生成图。现在有了 Skydive 这样的工具，我更想试试的是，第一张图画出来以后，能不能对着图和它一起往下查。

在 [Stewart 平台原生力控那篇文章](/2026/11/13/6-pus-stewart-5-position-to-native-force-control/)里，我让平台升高 10 mm，再慢慢降回来。那篇文章的图 2 里，两条曲线大部分时间都叠在一起。一条是我给定的高度，另一条是根据六根滑杆的编码器读数和机构的几何关系，算出来的平台高度。

如果我把这张图交给 AI，让它分析一下平台走得准不准，其实我这个问题就没问清楚。拿图里的两条线做减法，能算出估计高度和目标之间差了多少。要知道上盘实际走到了哪里，还得另外量一次。模型再擅长读图，也补不上这次独立测量。

这次搭的仿真框架，我想先换台电脑试试，看看能不能重新配好环境，用相同的输入和配置复现仿真结果。Agent 帮忙改过的地方，我得看懂它为什么这样改，才能判断是否适合我现在的系统。

实机这边，我打算继续看这套力控在不同负载和实际任务下的表现。等有了几组可比的实验记录，我希望能像今天用 Skydive 查论文一样，和它一起看曲线。比如发现某一段误差变大了，就把这一段放大，翻出那段时间六根滑杆各自的受力记录，再调出另一组负载下走同一段轨迹的记录，放在一起看。

这些图我当然可以事先写好脚本来画。难的是，做实验之前，我未必知道看完第一张图以后还想看哪一张。

这部分探索，我很愿意和 AI 一起做。等到弄清楚哪几组数据值得长期跟踪，再把比较条件和计算方法写进脚本。下次做同样的实验，哪怕换台电脑、换个模型，甚至不用 AI，也能按同样的办法把结果算出来。
