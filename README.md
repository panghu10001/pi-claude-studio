# Claude Studio · PI-Desktop 社区主题

米白与深墨两套纯色背景，搭配分层的思考与工具文字、可调阅读宽度，以及原创桌宠「潮汐」。这是独立社区项目，与 Anthropic 和 PI-Desktop 官方无隶属关系。

![浅色聊天界面](docs/light.png)

![深色聊天界面](docs/dark.png)

## 安装和使用

1. 在仓库 Releases 下载 `.piplug` 文件，在 PI-Desktop 的插件页手动安装或更新。清单声明最低版本为 0.23.0。
2. 在外观设置选择 Claude Jelly 浅色或深色。点击输入栏旁的小蟹打开工作台，也可以用 Tab 聚焦后按 Enter 或空格。按 Esc 关闭。
3. 在工作台调整行距、字体与阅读宽度。小蟹停在任务栏或审批栏的右上方，随展开和折叠移动。没有这些栏位时，它停在输入框右上方。将鼠标停在小蟹上可查看已有会话费用。换算只作估计，具体账单请以服务商为准。

公开版使用 Inter 与系统字体、原创小蟹和图标。插件 ID 为 `local.claude-studio`，与早期个人版共用同一标识，安装会替换已有版本。建议先导出偏好设置。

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

浏览器测试可选。设置 `PLAYWRIGHT_MODULE` 指向本机 playwright-core 的 `index.mjs`，`BROWSER_EXE` 指向 Chromium 浏览器，`PI_SCRATCH_DIR` 指向可写的临时目录。`node scripts/browser-test.mjs` 使用模拟界面。桌宠布局测试 `node scripts/mascot-dom-test.mjs` 另需 `PI_HOST_CSS` 指向本机 PI 渲染样式表。截图使用示例消息。插件随宿主界面更新可能需要适配。

## 许可

项目代码采用 MIT。字体及上游依赖遵循各自的许可，详见 [LICENSE](LICENSE) 和 [NOTICE.md](NOTICE.md)。
