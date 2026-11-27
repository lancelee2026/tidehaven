# 海下拾光 · 北岬海岸

HS09-T01。窗前看到的灯塔在北岬东侧。守望屋的门位于房间右侧，出门沿草径走到灯塔前，向西下坡到木码头。小船可以驶到原《海下拾光》的浅礁，潜水捞到的扇贝和螃蟹可以带回岸。

## 启动试玩

解压整个交接包，双击 Mac 根目录的 **启动试玩.command**。也可以在本目录运行命令，再用桌面 Chrome 打开 [北岬海岸](http://127.0.0.1:4191/)。运行随包成品需要 Python 3 和 WebGL 2，成品资源均在本地。

```sh
python3 tools/serve.py --no-open
```

| 地点 | 操作 |
|---|---|
| 守望屋、海岸 | 用鼠标拖动环顾，WASD 行走。门朝东，走过门槛后向左下坡。V 切换晴天和暴雨夜。 |
| 码头 | 靠近泊位的小船，按 F 登船。 |
| 船上 | W 前进、S 倒车，A/D 转舵。离开码头后，按 F 从船舷入水。 |
| 水中 | 拖动环顾，WASD 游动，Q 下潜、E 上浮。浅礁有扇贝和螃蟹。靠近、稳住视线，根据提示采集。 |
| 返岸 | 浮到船边，按 R 收进船舱，F 登船。驶回原泊位，F 下船，沿步道返回屋内。 |

首次从屋内开始。在同一浏览器、同一地址和端口刷新可恢复最近站位、天气、船位和渔获。试玩录屏、晴雨截图、原图对照、测试记录及按世界坐标绘制的地图在 `qa/t01/`。本轮设计、验证范围和已知限制见 [T01 交接](docs/T01-交接.md)。

## 源码和固定基线

在融合仓库的 `t01/coastal-world` 分支开发。原小屋为 [Northlight v1.0.0](https://github.com/lancelee2026/northlight-watch-house/releases/tag/v1.0.0)，海底为 [Bluetime 72c124f](https://github.com/lancelee2026/bluetime/commit/72c124f6d396ff4caee53944c37db42bcc63d807)。`baselines/manifest.json` 记录两套原工程交接物的校验值。离线包内含基线，从 GitHub 克隆后可另行获取。

```sh
gh release download t00-v0.1.0 --repo lancelee2026/tidehaven --dir baselines \
  --pattern northlight-handoff.zip --pattern cabin.js.gz \
  --pattern reef-source.tar.gz --pattern reef-preview.zip
python3 t01/build.py
python3 tools/serve.py
```

源码重建使用 Node.js、npm、Python 3.12 或更新版、Pillow 和 jpegtran。`t01/build.py` 先验 SHA-256，再解压出独立工作副本，应用室内门洞和 reef-canyon 改造、构建两套渲染模块、输出 `build-t01/`。新增美术位于 `t01/coast-art.js` 和 `t01/art/`，贴图来源随附于 `sources.json`。

T00 的构建、源代码和存档独立。需要对照时运行 `python3 tools/build.py` 和 `python3 tools/serve.py --t00`，使用 4189 端口。详见 [T00 实验记录](docs/T00-验收.md)。
