# 书还到了哪里？

数据图表复刻 · 困难 · 05399

复刻六馆通借通还月报中的双岸流向图。给读者看归还路径，给审题人看每条色带为何在该位置、占该宽度。此题为独立拟制的委托场景。

## 直接运行

解压完整目录，用桌面 Edge 或 Chrome 打开 [reference/index.html](reference/index.html)。可断网，无构建、账号或安装步骤。默认进入 10 月跨馆视图。点选一条色带，或展开明细表按数字选择。按 Esc 恢复全图。键盘用户用 Tab 选取，再按 Enter 或空格。手机浏览器可由任意本地静态服务打开原样文件。

## 四份材料

| 用途 | 入口 |
|---|---|
| 原始需求 | [编辑部三轮委托](brief/委托单.md) |
| 输入 | [印前规格与数据字典](inputs/规格.md)、[台账](inputs/register.json)、inputs/proofs 内 8 张矢量校样 |
| 完整参考成品 | [网页](reference/index.html)、[页面样式](reference/desk.css)、[台账副本](reference/desk-data.js)、[计算与几何](reference/circulation.js)、[交互逻辑](reference/page.js) |
| 验收 | [逐项判据](rubric/验收.md)、rubric 内三个复核程序、rubric/evidence 实测画面与结果 |

发题时只给原始需求、数据字典、台账和 8 张 SVG。其余留在评测端。来源和使用范围见 [SOURCES.md](SOURCES.md)。交付文件校验值见 [SHA256SUMS.txt](SHA256SUMS.txt)。

## 数据更新

在工作副本中编辑 reference/desk-data.js 内的 DESK_DATA 对象，保存后刷新。它是 inputs/register.json 的本地镜像，外加一个常量声明，使双击本地网页时不用发出读取 JSON 的网络请求。静态底稿、坐标和 screenshot 都不被网页读取。要同步换题，请同时替换原始 JSON 与镜像，重新出图和计算期望值。随附判据和测试中的基准数字针对本期，保留原件方便回归。

## 可选复验

在解压后的 05399-transit 目录打开终端。日常看网页不依赖下述任何开发工具。第一项只需 Node.js 20+，第二项只需 Python 3.10+。以下命令在 Node.js 26 和 Python 3.12 测过。

```text
node rubric/check.cjs
python inputs/press.py regenerated
```

第一项将 4 种组合的 144 格矩阵和 11 种宽度下的所有路径，与独立生成的坐标逐一对照。第二项只使用 Python 标准库，以分数计算坐标，在 regenerated 写出另一套稿件。可直接和 inputs/proofs 比对。

浏览器重验可用 Playwright 1.66.1 和 Pillow 13.0.0。若机器尚无这些检查工具，可在一次性测试目录内安装，然后在断网条件下运行。安装阶段需要访问各工具官方发行源。

```text
npm install --no-save --no-package-lock playwright@1.66.1
npx playwright install chromium
python -m pip install Pillow==13.0.0
node rubric/browser.cjs check-results
python rubric/compare.py check-results
```

本机已有 Edge 时可省去下载 Chromium 一步，改为在 PowerShell 运行 `$env:PROOF_BROWSER="msedge"` 后再运行浏览器核验。两个程序共用 check-results，选择空目录，避免覆盖上次测试。浏览器记录实际绘图区和取整坐标，网页与图稿在同一环境、同一字号栅格下比较。独立对比程序只读配对截图，按左标、色带、右标分别计误差。不同平台不宜直接拿随包 PNG 跨机器比较字体。

## 复验注意

check.cjs 和 browser.cjs 是对随附参考解的回归检查。第三方答案可自行选择 SVG、Canvas 或其他可访问方式，只要满足 [验收表](rubric/验收.md) 的可观察行为，无需采用本仓库的变量名和 DOM 结构。
