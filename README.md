# 夜航 · 八秒钟的开场

乐手决定现场打鼓。调音师关掉低鼓，在同一帧上看见月亮缩回原来的大小。导出的片子里，电琴旋律、波浪和星光照常继续。

![夜航参考网页，停在第五拍](evidence/view-1280.png)

## 怎样发题

这是 **一道中等难度的音乐可视化编程题**。一次发题时，只给开发者 [两轮委托](brief.md) 和整个 [inputs](inputs/) 目录。若需要模拟改稿，第一轮只发委托书正文从“第一轮”到 R4 的内容与整个 inputs，第二轮再补发从“第二轮”到文末的内容。其余文件仅供评测员使用，包括 [参考成品](reference/)、[是非评分表](rubric.md)、[实测记录](evidence/) 和 [复验工具](checks/)。[素材与许可](SOURCES.md) 及 [选题差异](distinct.md) 随题归档。

## 先看第五拍

解压后打开 [参考网页](reference/index.html)。不播放，直接取消低鼓，月盘会缩小，时间仍为 2.00 秒。恢复低鼓，再按一次“上一帧”，月盘读数应变为 100.9 像素。对照 [构图稿](inputs/layout.svg) 和 [去鼓截图](evidence/no-kick-1280.png)。这条操作用于快速检查。完整验收还须核对导出片的画面和声音。

## 打开参考网页

1. 将仓库完整解压到空文件夹。用支持 WebGL 2 的 Windows 桌面版 Edge 打开 **reference/index.html**。无需构建、安装扩展或启动服务器，可断网使用。保留同目录六个 JS 文件。播放时按音频时间连续绘图。预览画布为 1920×1080，设备较慢时自动降低播放分辨率，暂停和选帧后恢复。读数与导出采用 960×540 坐标。
2. 首屏停在第 48 帧。点击播放听三轨，暂停后用时间轴或前后单帧按钮定位。复位会打开全部声部并回到第 0 帧。
3. 刷新网页回到第 48 帧。全轨导出一次，取消低鼓再导出一次。等待各自的 192 帧进度完成。得到 `夜航-全轨.avi`、`夜航-电琴沙锤.avi`，可用支持 MJPEG 和 PCM 的本地播放器打开。若浏览器询问下载位置，分别保存。两片合计建议留出 120 MB 磁盘空间。

[390 像素全轨](evidence/view-390.png) · [390 像素去鼓](evidence/no-kick-390.png) · [1280 像素去鼓](evidence/no-kick-1280.png)

## 独立检查导出的文件

在仓库根目录打开终端。使用 Node.js 24 和 PATH 中的 FFmpeg，无需 npm 包。把两个下载文件按上述顺序放在根目录并改名为 night.avi 和 off.avi，运行

```sh
node checks/verify.cjs night.avi off.avi
```

也可传入实际文件路径，第三个参数可指定 FFmpeg 可执行文件路径。脚本直接解码两片，读取 inputs/score.csv，检查格式、逐帧月盘、逐采样同步与每拍能量。此命令适用于参考网页的两片成品。自定音色或配色按评分表的替代方法检查。成功的末行以 `PASS 16 beat windows` 开头。有断言失败时进程返回非零，按 [评分表](rubric.md) 定位。两个大文件由网页现场生成。末尾的七行 REJECTED 是刻意注入的错误对照。

## 可选的自动操作与导出复验

测试机为 Windows、Edge 159、Python 3.13、Playwright 1.66.1、Node.js 24、FFmpeg。若需自动操作参考网页，先在独立 Python 环境安装 `playwright==1.66.1` 并确保已安装 Edge。以下命令从仓库根目录运行。父目录须可写，且 review 目录尚不存在。重复试验请更换两个命令中的目录名。

```sh
python checks/browser.py ../review
node checks/verify.cjs ../review/night.avi ../review/off.avi
```

第一步复制输入和网页到新目录，断网操作并保存两片与四张截图。第二步不读取网页状态。上述快速检查以软件渲染运行浏览器。若要复现随包的 [浏览器记录](evidence/browser.txt) 和 [解码记录](evidence/decode.txt)，使用下面的完整检查，两种检查任选一种即可。

```sh
python checks/browser.py ../review --all-mixes
node checks/verify.cjs ../review/night.avi ../review/off.avi --all-mixes
```

完整检查使用 Edge 默认的图形加速设置。预留 400 MB 存放七个 AVI。低鼓、电琴、沙锤依次记为 1、2、4，文件编号为选中声部之和。例如 mix-5.avi 是低鼓和沙锤。另两片 night.avi 和 off.avi 分别对应 7 和 6。七片均检查文件格式、音轨和月盘半径。自动测试将浏览器扬声器静音，验音来自导出的 PCM。试听及画面构图按评分表另行核对。

## 重建场景素材（可选）

[sets.js](reference/sets.js) 已内嵌本题自制的透明船模和岸景渲染图。打开网页不依赖 Blender。要编辑模型，将 [sets.py](art/sets.py) 单独复制到新的空目录，在该目录运行以下命令（Blender 4.5 LTS，命令行可调用 blender）。

```sh
blender -b --factory-startup --python-exit-code 1 --python sets.py -- boat coast
```

得到 Junk.blend 和 Cape.blend 两个可编辑场景、对应的 PNG 和新生成的 sets.js。场景使用 Cycles 渲染，支持 OptiX 时优先使用，否则可用 CPU。将新生成的 sets.js 复制到网页的 reference 目录以替换图层。不同设备的降噪结果可能有轻微差异。静态船模只包含船身、舱室、桅杆和固定索具。帆布、桅旗、悬灯、水面与倒影在浏览器中实时生成。

## 源码索引

- [music.js](reference/music.js) 内嵌分轨谱的音高，按半拍和整拍求触发点及音频采样。修改 CSV 后需同步更新该文件。
- [rig.js](reference/rig.js) 使用四张三维网格绘制帆面和燕尾旗。依据时间、帆骨位置和到桅杆的距离计算风压与弯曲，随曲面法线变化计算明暗。模型以表现迎风鼓帆为目的，未求解完整流固耦合。
- [scene.js](reference/scene.js) 通过 WebGL 2 实时绘制天空、月盘、星光、帆船与海浪。
- [player.js](reference/player.js) 用 Web Audio 时钟播放，处理选帧、声部开关和下载。
- [avi.js](reference/avi.js) 在另一张画布上逐帧编码 JPEG，与 PCM 交错写入 AVI。
