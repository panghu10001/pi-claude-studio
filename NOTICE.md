# 素材来源与权利声明

Claude Studio 是独立开发的 PI-Desktop 社区插件，与 Anthropic 和 PI-Desktop 官方无隶属关系，未获其背书。文中“原版”指沿用本项目个人版的素材。Claude、Clawd、Anthropic 及相关标志的权利归各自权利人所有。

## 授权范围

项目的 MIT 许可适用于本项目有权授权的代码。以下标志、角色、图集、动画数据及 Anthropic 字体不在本项目 MIT 许可范围内。仓库、预览图和安装包中可见或内嵌的副本遵循相同的权利边界。维护者尚未核实这些素材的再分发授权。本声明用于说明来源和归属，不授予商标使用权或素材再分发权。请在使用、修改或再分发前确认所需权限。

| 素材 | 来源与文件 |
| --- | --- |
| Claude 星芒标志 | `scripts/build.mjs` 中的标志路径嵌入两份 `themes/claude-*.css`。标志相关权利归 Anthropic。 |
| Clawd 桌宠的 19 套状态图集 | `renderer/mascot-assets.mjs` 来自 [Nwflower/dsh-claude-style](https://github.com/Nwflower/dsh-claude-style)。据[上游声明](renderer/vendor/dsh-LICENSE.txt)，其中笔记本动画包含 Claude Code 的帧，其他图集由上游参照该角色绘制。上游明确排除了这些图集的 MIT 授权。 |
| 25 种手动预览动画 | `renderer/clawd-data.mjs` 的数据来自 [tarnish233/pi-cc-clawd](https://github.com/tarnish233/pi-cc-clawd) 的 [official-sprites.json](https://github.com/tarnish233/pi-cc-clawd/blob/HEAD/assets/official-sprites.json)。其[来源说明](https://github.com/tarnish233/pi-cc-clawd/blob/HEAD/assets/README.md) 称数据提取自 Claude 桌面应用。播放代码与动画数据的授权范围分开。 |
| Anthropic Sans、Serif、Mono | `renderer/font-faces.mjs` 内嵌 [Claude 网站](https://claude.com/) 使用的正体与斜体共六份 WOFF2。字体元数据标注 Copyright 2025–2026 Anthropic PBC。`assets/fonts/OFL.txt` 不适用于这六份字体。 |

This is an independent, unofficial community plugin. The MIT license covers the project code. It excludes the Claude mark, Clawd artwork and animation data, and the six embedded Anthropic font files. Redistribution rights for these assets have not been verified. This notice grants no additional rights or endorsement.

## 开源依赖与致谢

- [dsh-claude-style](https://github.com/Nwflower/dsh-claude-style)，Copyright 2026 Nwflower。适配的桌宠调度、光标、色板、偏好和文字渐显逻辑采用 MIT。保留 [上游许可](renderer/vendor/dsh-LICENSE.txt) 以及 `renderer/palette-data`、`renderer/prefs-contracts`、`renderer/reveal` 下的来源记录。未包含 Sodium 引擎。
- 主题集成与视觉参考包括 ebo 的 [PI Desktop Claude theme](https://github.com/B1eight/pi-desktop-claude-theme) 和 Caho1 的 [open-claude-ui](https://github.com/Caho1/open-claude-ui)。署名见 [LICENSE](LICENSE)。
- Inter Variable 与 Noto Serif Variable 采用 [SIL Open Font License 1.1](assets/fonts/OFL.txt)。Noto Serif 字体文件保留在包内，未注册为网页字体。中文字体从本机系统加载。用户导入的媒体由各自权利人授权。
- [Culori](renderer/vendor/culori-LICENSE.txt) 和 [Lottie Web](renderer/vendor/lottie-LICENSE.md) 使用各自的 MIT 许可。

如需更正署名或联系维护者处理素材问题，请在项目的 GitHub Issues 中说明涉及的文件和来源。请勿在公开问题中提交隐私信息。
