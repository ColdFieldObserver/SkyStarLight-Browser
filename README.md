# SkyStarLight Browser

![Electron](https://img.shields.io/badge/Electron-45.8.2-47848F?logo=Electron&logoColor=white)
![React](https://img.shields.io/badge/React-19.2.9-61DAFB?logo=React&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8.4.1-9135FF?logo=Vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7.1.2-3178C6?logo=TypeScript&logoColor=white)
![Fluent UI](https://img.shields.io/badge/Fluent%20UI-v9-0F6CBD)
![License](https://img.shields.io/badge/License-MIT-green)

SkyStarLight Browser 是一个 Fluent 风格的 Chromium 内核浏览器外壳：基于 **Electron 45.8.2 + Vite 8.4.1 + React 19.2.9 + TypeScript 7.1.2 + Griffel**，界面使用 **Fluent UI v9**（`@fluentui/react-components`）组件与设计令牌，图标使用 Iconify 的 **Fluent UI System Icons** 本地子集。不改 Chromium 内核，所有功能都在应用层实现；功能实现参照 `PidanUI-Browser`，外观全面改为 Fluent 设计语言。

## 功能

- 多标签页：新建 / 关闭 / 切换 / 拖拽排序 / 中键关闭 / 右键菜单 / 标签休眠与唤醒；可选纵向标签栏（左侧全高侧栏，宽度 150–320px 可调，选中项带左侧强调色条）
- 地址栏：网址与搜索词自动判别（放行 `view-source:` 源码链接）、历史建议下拉、安全状态图标、固定铺满工具栏中间区域；右侧依次为下载、收藏、菜单按钮
- 导航：前进 / 后退 / 刷新 / 停止 / 主页、加载进度条与轮换加载文案
- 链接地址预览：鼠标指向链接或键盘焦点落在链接上时，窗口左下角以透明小窗淡入显示链接地址（焦点优先，显隐只有淡入淡出）
- 书签栏 + 书签管理、历史记录、下载管理、扩展管理、侧边栏设置页（Win11 Fluent 导航，Router 切换各分区）
- 扩展：支持 crx / zip / 已解压目录安装，支持按 Chrome 应用商店 / Edge 加载项链接或 32 位 ID 直装
- 页面内查找、缩放、DevTools、打印、查看网页源代码（菜单 / 右键 / Ctrl+U，新标签页以 `view-source:` 打开）、原生右键菜单（自绘 Fluent 菜单面板）
- Chrome 同款快捷键
- 系统窗口外框 + 隐藏标题栏 + 自绘横向标签栏与标题栏按钮（标签过多时横向滚动并出现左右翻页按钮，标题栏留白可拖动窗口；保留最小化 / 最大化贴靠动画）
- 自定义 `skystar://` 协议承载外壳、内部页面与 `/api/*`
- 本地加密密码库（PBKDF2-SHA256 + AES-256-GCM + safeStorage）
- 隐私与安全：缓存 / Cookie / 站点数据清理、站点权限规则与请求日志
- 本机账户 + `SyncProvider` 接口（云同步留位）
- **主题与外观**：深浅模式（跟随系统 / 浅色 / 深色，默认跟随系统）与主色调色板（9 个预设强调色 + 自定义取色 / 十六进制），改动即时生效并自动保存；主色只替换 Fluent 品牌强调色令牌（按钮、选中条、进度条、焦点等），背景与文字仍用中性色，亮色强调色自动适配深色前景字
- 自更新：检查 GitHub Release，按镜像下载并静默覆盖安装

## 开发

环境要求：Node 22+、pnpm（版本由 `packageManager` 固定为 pnpm 12.18.0，可用 Corepack 启用）。

```bash
pnpm install
pnpm dev
```

`pnpm dev` 会启动 electron-vite 的 Vite dev server 与 Electron；开发期 `skystar://` 请求由主进程代理到 Vite（保留 HMR 与 `skystar://` 源）。

> 如果终端里设置了 `ELECTRON_RUN_AS_NODE=1`（部分 IDE / Agent 环境会注入），Electron 会退化成普通 Node 进程，启动前请先取消该变量。

## 检查与构建

```bash
pnpm lint         # oxlint
pnpm typecheck    # tsc（主进程 / preload 用 tsconfig.node.json，渲染层用 tsconfig.web.json）
pnpm format       # Prettier 写入
pnpm format:check # Prettier 检查
pnpm build        # electron-vite build → out/
pnpm pack / dist  # electron-builder 打包
pnpm icons:fluent # 按 tools/extract-fluent.mjs 的名单生成 src/renderer/icons/fluent.json
```

## 目录结构

```text
src/
  shared/            主进程与渲染层共用：类型、应用身份常量、深浅模式解析
  main/              主进程：窗口、标签、协议、菜单、面板、IPC、存储、扩展、密码库、更新
  preload/           shell / panel / page 三个隔离桥
  renderer/
    shell/           外壳（横向标签栏、工具栏、地址栏、建议、查找栏、书签栏）
    panel/           自绘菜单面板（独立透明窗口）
    bookmark/        收藏对话框（独立透明窗口）
    status/          链接地址气泡（独立透明窗口，左下角淡入淡出）
    pages/           内部页面入口（7 个 HTML）与 views/*View.tsx（含 6 个设置分区视图）
    components/      Page.tsx：内部页共用骨架与列表行
    dialog.tsx       基于 Fluent Dialog 的 alert / confirm / prompt
    theme/           AppThemeProvider、强调色主题生成与深浅模式解析
    icons/           UiIcon：直接同步渲染本地 Fluent 子集 SVG
    styles/          global.css：仅全局重置与标题栏拖拽区
    api.ts format.ts 内部页请求与展示格式化工具
theme/theme.json     默认主题（深浅模式偏好 + 搜索引擎表）
tools/               Electron 安装、Fluent 图标子集抽取、应用图标生成
assets/ build/       品牌图与打包图标
```

## 主题与协议

- 主题只保存 `appearance.mode`（`system` / `light` / `dark`）、`appearance.accent`（强调色，默认 `#0f6cbd`）与 `search`（默认引擎、引擎模板表）。用户改动写到 `userData/theme.json`，恢复默认即删除该覆盖文件，并把标签栏布局一并恢复为横向 + 默认侧栏宽度 216px。
- 主进程把深浅模式写入 `nativeTheme.themeSource`，并在主题变化后广播 `page:theme`；渲染层 `AppThemeProvider` 按解析结果选择 `webLightTheme` / `webDarkTheme`；设置强调色时由单个色值生成 16 阶 Fluent 品牌色阶并重建主题，中性色与状态色保持不变。
- 标签栏布局（`tabLayout`: `horizontal` / `vertical`，`sidebarWidth`: 150–320，默认 216）保存在设置里；纵向模式下左侧全高侧栏承载标签，内容视图与链接地址气泡自动避开侧栏宽度。
- 内部页地址：`skystar://newtab/`、`skystar://settings/`、`skystar://history/` 等；设置页各分区走 `skystar://settings/[page]`（如 `skystar://settings/theme`），由左侧侧边栏与前端 Router 在同页切换；外壳、面板、书签弹窗与链接气泡分别是 `skystar://app/shell/index.html`、`skystar://app/panel/index.html`、`skystar://bookmark/`、`skystar://app/status/index.html`。
- 图标：本地 `@iconify-json/fluent` 子集（`UiIcon` 直接同步渲染 SVG，命名形如 `fluent:arrow-left-20-regular`），离线可用，不依赖 Iconify 运行时与在线 API，避免首帧空占位再补图标的闪动。

## 协作

- 主分支保护：开发在 `feat/stage-one` 等特性分支进行，通过 PR 合并。
- 提交信息使用中文并带 `feat:` / `fix:` / `style:` / `chore:` / `docs:` 前缀。
