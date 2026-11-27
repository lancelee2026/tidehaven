# 海下拾光 · 北岬与浅礁

**HS09 · 0.1.0 · T00 按钮切换实验。** 灯塔与海底捕捞的连续空间连接仍待开发。 从北岬守望屋的拱窗边出发，到近岸浅礁潜水，再回到出发时站立的位置。两处场景沿用原工程的模型、材质、光照、动画和输入。

## 从 GitHub 克隆后构建

小屋原版来自 [northlight-watch-house v1.0.0](https://github.com/lancelee2026/northlight-watch-house/releases/tag/v1.0.0)，海底原版来自 [bluetime 的 72c124f](https://github.com/lancelee2026/bluetime/commit/72c124f6d396ff4caee53944c37db42bcc63d807)。

GitHub 源码检出后，用有仓库读取权限的账号登录 GitHub CLI，在项目目录下载固定基线，再运行构建。构建时会核对归档的 SHA-256。

```sh
gh release download t00-v0.1.0 --repo lancelee2026/tidehaven --dir baselines \
  --pattern northlight-handoff.zip --pattern cabin.js.gz \
  --pattern reef-source.tar.gz --pattern reef-preview.zip
python3 tools/build.py
python3 tools/serve.py --no-open
```

## 试玩

在 Mac 上解压整个交接包，双击根目录的 **启动试玩.command**，用桌面 Chrome 打开出现的本机地址。运行成品需要 Python 3 和支持 WebGL 2 的浏览器。也可以在本目录运行以下命令。

```sh
python3 tools/serve.py --no-open
```

打开 <http://127.0.0.1:4189/>。服务仅监听本机。运行已打包的成品无需联网或安装 npm 依赖。

- **屋里**　拖动环顾，WASD 行走，右下角切晴天或暴雨夜。右上角「出海潜水」进入浅礁。H 隐藏或恢复界面。
- **海里**　拖动调整视线，WASD 游动，Q 下潜，E 上浮。按原版规则靠近并捕捞，满袋后上浮卸袋。顶部「回小屋」返回。潜水音效从首次交互启动。
- **再次进入**　本次页面内记住离开小屋前的天气、站位和朝向。海底位置、渔获和进度写入独立本地存档。刷新先回小屋初始机位，下次潜水读取最近的海底记录。保持同一浏览器、同一地址和端口可续玩。

## 交接目录

| 路径 | 内容 |
|---|---|
| `build/` | 可运行静态站，入口为根 `index.html`，通过本地 HTTP 服务打开 |
| `web/` | 双场景入口、单场景路由、加载与重试，以及局部状态适配 |
| `baselines/` | 原小屋交接 ZIP、海底 Git 源码归档和原预览 ZIP、拆分版小屋脚本及 SHA-256 清单 |
| `docs/T00-验收.md` | 原版溯源、兼容决策、重建步骤、验收范围与回退办法 |
| `docs/产品与工程总纲-v2.0.md` | 负责人提供的产品总纲 |
| `qa/evidence/` | 新试玩的晴夜、水下、上浮截图，连续录屏，以及原版/接入版成对截图与机器记录 |
| `tools/`、`qa/` | 组装、复核源码、运行、归档及浏览器回归脚本 |
| `BUILD_ID.json`、`history.bundle` | ZIP 中这一次构建的确切 Git 提交，以及独立分支的历史 |

原小屋交接包内另有 2400 × 1500 晴天及暴雨夜截图、37.5 秒小屋游览和原工程制作文档。本次双场景连续录屏为 1440 × 900 的无声画面，文件名为「小屋与浅礁-无剪辑.mp4」。船只、实体码头、小镇交易和家装属于后续阶段。
