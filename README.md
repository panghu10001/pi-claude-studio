# Claude Studio · PI-Desktop 社区主题

米白与深墨两套纯色背景，搭配分层的思考与工具文字、可调阅读宽度和 Clawd 像素小蟹。1.4.12 沿用个人版的星芒标志、桌宠图集、动作预览库和六份离线字体。

> **非官方项目与素材声明**　Claude Studio 由社区独立开发，与 Anthropic 及 PI-Desktop 官方无隶属关系，未获其背书。项目代码采用 MIT。仓库和安装包内的 Claude 标志、Clawd 角色及相关动画、Anthropic 字体不在本项目 MIT 授权范围内。维护者尚未核实这些素材的再分发授权。请在使用或再分发前阅读 [素材来源与权利声明](NOTICE.md)。

![浅色聊天界面](docs/light.png)

![深色聊天界面](docs/dark.png)

## 安装和使用

1. 在仓库 Releases 下载 `.piplug` 文件，在 PI-Desktop 的插件页手动安装或更新。清单声明最低版本为 0.23.0。
2. 在外观设置选择 Claude Jelly 浅色或深色。点击输入栏旁的小蟹打开工作台，也可以用 Tab 聚焦后按 Enter 或空格。按 Esc 关闭。
3. 在工作台调整行距、字体与阅读宽度。小蟹停在任务栏或审批栏的右上方，随展开和折叠移动。没有这些栏位时，它停在输入框右上方。将鼠标停在小蟹上可查看已有会话费用。换算只作估计，具体账单请以服务商为准。

Anthropic Sans 用于界面，Serif 用于阅读，Mono 用于代码。中文由系统字体回退。插件 ID 仍为 `local.claude-studio`，安装会更新同一 ID 的旧版本。插件在手动安装后生效。

## 权限和数据

| 权限 | 用途 |
| --- | --- |
| `ui.theme` | 注册和切换两套主题 |
| `renderer.extension` | 在宿主窗口显示工作台、桌宠、上下文卡片，并处理已渲染的消息 |
| `session.read` | 识别当前会话，隔离各会话的统计与书签 |
| `usage.read` | 汇总当前会话已完成的用量和费用记录 |

渲染扩展运行在应用界面中，有能力读取可见内容。导航、文件链接索引和统计会在本地处理已加载消息。保存书签会保存最多 240 个字符的消息摘录。偏好、片段、书签和导入媒体使用本机浏览器存储。共享设备前请先检查本地数据。复制功能会按操作写入系统剪贴板。请只导入可信的本地素材。插件未声明网络或命令执行权限。

## 从源码构建

需要 Node.js 20 或更新版本。基础构建和单元测试无需下载依赖。

```sh
node scripts/build.mjs
npm test
node scripts/stage.mjs
```

在 PI-Desktop 中对 `dist/claude-studio` 依次运行 PluginCheck 和 PluginPack。运行目录由清单、主入口、主题、字体许可及渲染模块组成。源码中的 `manifest.json` 和 `themes/` 由构建脚本生成。

浏览器测试可选。设置 `PLAYWRIGHT_MODULE` 指向本机 playwright-core 的 `index.mjs`，`BROWSER_EXE` 指向 Chromium 浏览器，`PI_SCRATCH_DIR` 指向可写的临时目录。完成上面的构建后，运行 `node scripts/browser-test.mjs --local-fonts` 检查打包目录内的字体和交互。桌宠布局测试 `node scripts/mascot-dom-test.mjs` 另需 `PI_HOST_CSS` 指向本机 PI 渲染样式表。截图使用示例消息。

## 许可

项目代码采用 [MIT](LICENSE)。[NOTICE.md](NOTICE.md) 列出第三方素材的来源、适用许可和未核实的授权事项。安装包根目录也附有这两份文件。
