# 来源、使用范围与许可

《夜航》按小型演出调音和临时改稿的工作流程设计。场景为模拟委托，采用 AI 辅助创作和程序实测。没有真实委托人资料、生产数据、录音、外部图片或嵌入字体文件。

## 逐项登记

| 路径 | 制作方式 | 用途 |
| --- | --- | --- |
| README.md、brief.md、rubric.md、distinct.md、SOURCES.md | 围绕本题设计两轮任务、使用说明、评价方法、差异记录和本清单 | 发题、复核、归档 |
| inputs/score.csv | 为四小节写作 32 个音高和触发事件，按 120 BPM 换算帧与采样 | 乐谱数据 |
| inputs/sync.md | 根据同一时间表写出合成、衰减与测量约定 | 音画设计说明 |
| inputs/layout.svg | 按本题第 48 帧的构图重新绘制独立 SVG，含双帆、舱灯、远山、月盘、右岸灯塔和海面反光 | 构图参考 |
| reference/index.html、player.js | 自行编写 HTML、样式、控制逻辑与音频时间轴 | 离线交互 |
| reference/music.js、rig.js、scene.js、avi.js | 本题专用合成器、三维帆布与旗帜网格、WebGL 2 着色器及 RIFF 写入程序，由本题前期试作完善 | 声音、画面、成片 |
| art/sets.py、reference/sets.js | 用自编 Blender 脚本构造曲面船体、桅杆、固定索具、灯塔、松林与山体，以 Cycles 渲染两个透明图层并封装为网页素材。未使用外部模型、贴图或模型库 | 造型与光影 |
| checks/browser.py、verify.cjs | 根据乐谱独立实现声部计算，编写浏览器操作流程、文件测量与错误对照 | 自动复验 |
| evidence/view-390.png、view-1280.png、no-kick-390.png、no-kick-1280.png | 本题网页在两种宽度下的实测截图，无浏览器外框 | 视觉核对 |
| evidence/browser.txt、decode.txt | 本题测试脚本的控制台标准输出 | 定量复核 |

## 许可

交付方在其有权许可的范围内，授权本题委托方、最终数据客户及其为本项目委托的处理方在全球范围内长期、免版税地复制、存储、运行、展示和使用以上题面、输入、代码、插画、合成音乐、生成视频、评测材料和记录。许可包括整理为数据集、标注、翻译、改写、加工、制作衍生版本，以及用于商业或非商业 AI 模型的训练、微调、评测与结果验证。允许在这些用途所需的范围内向项目参与方传递材料并授权其处理。公开展示不另行向公众授予第三方软件的权利。

## 技术参考与外部环境

[Microsoft 的 AVI RIFF 格式说明](https://learn.microsoft.com/en-us/windows/win32/directshow/avi-riff-file-reference) 用于核对文件结构。[Tone.js 的 Draw 设计](https://github.com/Tonejs/Tone.js/blob/dev/Tone/core/util/Draw.ts) 用于了解音频时钟与绘制时机的关系。没有复制这两处的代码、文字或素材。网页使用浏览器内置接口与本机字体，未引入第三方运行库。

Blender、Edge、Python、Playwright、Node.js、FFmpeg 只作为外部运行或验证工具，未随题包分发，分别受其自身许可约束。
