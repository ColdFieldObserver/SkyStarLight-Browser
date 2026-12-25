<div align="center">

![SkyStarLight Browser](assets/brand/skystar.png)

# SkyStarLight Browser

![Last Commit](https://img.shields.io/github/last-commit/ColdFieldObserver/SkyStarLight-Browser?label=Last%20Commit)
![Electron](https://img.shields.io/badge/Electron-45.8.2-47848F?logo=Electron&logoColor=white)
![React](https://img.shields.io/badge/React-19.2.9-61DAFB?logo=React&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.4.1-9135FF?logo=Vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7.1.2-3178C6?logo=TypeScript&logoColor=white)
![Fluent UI](https://img.shields.io/badge/Fluent%20UI-v9-0F6CBD)
![License](https://img.shields.io/badge/License-MIT-green)

SkyStarLight Browser 是一个 Fluent 风格的 Chromium 内核浏览器外壳，使用 Electron 45.8.2 + Vite 8.4.1 + React 19.2.9 + TypeScript 7.1.2 + Griffel 构建，界面组件与设计令牌来自 Fluent UI v9。不改 Chromium 内核，所有功能都在应用层实现；功能实现以同样基于 Electron 的蛋仔风祖先项目 [Eggy 浏览器](https://github.com/zsxydh/egge-browswer) 为基准——原版界面用原生 JS / HTML / CSS 手写，本版保留 Electron 外壳，在其上引入 electron-vite、Vite、React、TypeScript 与 Fluent UI 等框架化技术栈重新实现，外观改用简化的 Fluent 设计语言，也更易维护。

</div>

## 浏览器结构

整窗是「标签栏 + 工具栏 + 网页内容区」的原生外壳版式：系统窗口保留外框与最小化 / 最大化贴靠动画，标题栏隐藏，改为自绘横向标签栏与窗口按钮（标题栏留白可拖动窗口）。

- **标签栏**：新建 / 关闭 / 切换 / 拖拽排序 / 中键关闭 / 右键菜单 / 休眠与唤醒，标签过多时横向滚动并出现左右翻页按钮；可选左侧全高纵向侧栏（宽度 150–320px 可调，选中项带左侧强调色条）。
- **工具栏**：前进 / 后退 / 刷新 / 停止 / 主页、地址栏与搜索词自动判别（放行 `view-source:` 源码链接）、历史建议下拉、安全状态图标、加载进度条与轮换加载文案；地址栏右侧依次为下载、收藏、菜单按钮。
- **链接地址气泡**：鼠标悬停或键盘焦点落在链接上时，窗口左下角以透明小窗淡入显示目标地址（焦点优先）。
- **菜单与弹窗**：自绘 Fluent 菜单面板、原生网页右键菜单、收藏弹窗（选择 / 新建文件夹）、内部页对话框（alert / confirm / prompt）。
- **内部页**：新标签页、设置、历史记录、收藏、下载管理、扩展管理、错误页；标签页内支持查找、缩放、DevTools、打印与查看源代码，并内置 Chrome 同款快捷键。
- **设置页**：左侧 Fluent 侧边栏 + Router 分区切换——常规、主题、搜索引擎、密码库、隐私、快捷键、关于；窄窗口下侧边栏收成顶部横向导航。
- **扩展与隐私**：支持 crx / zip / 已解压目录安装，以及 Chrome 应用商店 / Edge 加载项链接或 32 位 ID 直装；缓存 / Cookie / 站点数据清理、站点权限规则与请求日志。
- **账户与安全**：本机加密密码库（PBKDF2-SHA256 + AES-256-GCM + safeStorage）、本机账户与留位的 `SyncProvider` 云同步接口。
- **主题与外观**：深浅模式（跟随系统 / 浅色 / 深色）与主色调色板（9 个预设强调色 + 自定义取色 / 十六进制），改动即时生效并自动保存。
- **自更新**：检查 GitHub Release，按镜像下载并静默覆盖安装。

## 技术栈

- [Electron 45.8.2](https://www.electronjs.org/)（桌面外壳；`WebContentsView` 承载标签页，主进程 / preload / 渲染层隔离）
- [electron-vite 6.0.0](https://electron-vite.org/) + [Vite 8.4.1](https://vite.dev/)（构建与开发服务器）
- [React 19.2.9](https://react.dev/) + [react-router-dom 7](https://reactrouter.com/)（外壳、内部页与设置分区路由）
- [TypeScript 7.1.2](https://www.typescriptlang.org/)（主进程 / preload 与渲染层分用 `tsconfig.node.json` / `tsconfig.web.json`，lint 用 [oxlint](https://oxc.rs/docs/guide/usage/linter.html)）
- [Fluent UI v9](https://react.fluentui.dev/)（`@fluentui/react-components` 9.75.3 组件与设计令牌）+ [Griffel](https://griffel.js.org/) 1.7.8（`makeStyles` 样式）
- [@iconify-json/fluent](https://icon-sets.iconify.design/fluent/)（Fluent System Icons 本地子集，构建期抽取、离线可用）

## 外壳窗口与布局

- 主窗口只有一个 `BrowserWindow`，每个标签对应一个 `WebContentsView`；外壳是独立的 `skystar://` 页面，通过 `chromeHeight(h, side)` 上报顶部外壳高度与纵向侧栏宽度，主进程据此摆放内容区。
- 外壳之外有三个独立透明小窗：菜单面板、收藏弹窗与链接地址气泡；面板与弹窗在屏外完成光栅化后再平移到位，避免首帧闪动。
- 外壳、内部页、面板通过 `skystar://` 协议加载；开发期除 `/api/*`、`/icon/*`、`/asset/*` 外由主进程代理到 Vite（保留 HMR 与 `skystar://` 源），生产期从 `out/renderer` 读取。
- 主题通过 `nativeTheme.themeSource` 与 `page:theme` 广播同步到所有页面；内部页启动时先取主题再渲染，避免首帧深浅色闪烁。
- 内部页链接使用规范绝对地址 `skystar://<page>/`，设置页分区走 `skystar://settings/<page>` 并由前端 Router 同页切换。

## 数据文件

- `theme/theme.json` —— 默认主题：`appearance.mode`（`system` / `light` / `dark`）、`appearance.accent`（默认 `#0f6cbd`）与 `search`（默认引擎、引擎模板表、主页）。
- `userData/theme.json` —— 用户主题覆盖（`ThemePatch`）；恢复默认即删除该覆盖文件，并同时把标签栏布局恢复为横向 + 默认侧栏宽度 216px。
- `userData/settings.json` —— 标签栏布局（`tabLayout`: `horizontal` / `vertical`，`sidebarWidth`: 150–320）等设置。
- `userData/history.json` / `bookmarks.json` / `downloads.json` —— 历史记录、书签与下载记录存储。
- `src/shared/constants.ts` —— 应用身份常量与设置分区路由真值（`SETTINGS_SECTIONS`）。
- `src/shared/appearance.ts` / `src/shared/layout.ts` —— 深浅模式、强调色、标签栏布局的规范化工具，主进程与渲染层共用。
- `src/renderer/icons/fluent.json` —— 由 `tools/extract-fluent.mjs` 生成的 Fluent 图标子集。

## 构建步骤

1. [下载并安装 Node.js](https://nodejs.org/zh-cn)（要求 Node 22+，建议使用最新版本）
2. 安装 `pnpm`：`npm install -g pnpm`（版本由 `packageManager` 固定为 pnpm 12.18.0，可用 Corepack 启用）
3. 在项目文件夹下执行 `pnpm install`（`postinstall` 会调用 `tools/install-electron.mjs` 安装 Electron 二进制）
4. `pnpm dev` 启动 electron-vite 的 Vite dev server 与 Electron
5. `pnpm build` 产出到 `out/`；`pnpm start` 预览构建产物
6. `pnpm pack` / `pnpm dist` / `pnpm dist:linux` 分别用 electron-builder 生成免安装目录、Windows NSIS 安装包与 Linux AppImage / deb
7. 提交前可本地跑 `pnpm lint`（oxlint）、`pnpm typecheck`（两个 tsconfig 分别检查）、`pnpm format:check`（Prettier）；CI 把它们拆成 `check.yml` 与 `prettier.yml` 两个互不阻塞的流程

> [!TIP]
> 如果 `npm install` 安装较慢，可先执行 `npm config set registry https://registry.npmmirror.com` 切换至镜像源。

> [!NOTE]
> 部分 IDE / Agent 环境会注入 `ELECTRON_RUN_AS_NODE=1`，会让 Electron 退化成普通 Node 进程；启动前请先取消该变量。

## 样式与图标

- 交互控件优先使用 Fluent UI 组件（`Button` / `Input` / `Select` / `Switch` / `Checkbox` / `ProgressBar` / `Slider` / `Tooltip` / `Dialog*` 等），自定义排版统一写 Griffel `makeStyles`，颜色、圆角、阴影、字号取自 `tokens.*`。
- `src/renderer/styles/global.css` 只保留全局重置、首帧底色与 `.drag` / `.no-drag` 的 `-webkit-app-region`，不承担组件样式。
- 主色调色板只重建 Fluent 品牌强调色令牌（单个 hex 生成 16 阶 `BrandVariants`，再走 `createLightTheme` / `createDarkTheme`），中性色与状态色保持不变；亮色强调色会自动选深色前景字。
- 滚动条不使用自定义图片或 `::-webkit-scrollbar` 伪元素，由主进程按解析出的深浅注入 `scrollbar-color`，换主题或系统深浅变化时刷新。
- 图标使用 `@iconify-json/fluent` 本地子集：`UiIcon` 直接同步渲染 SVG（名字形如 `fluent:arrow-left-20-regular`），不依赖 Iconify 运行时与在线 API，避免首帧空占位再补图标的闪动；新增图标需先加进 `tools/extract-fluent.mjs` 的名单再执行 `pnpm icons:fluent`。

## 交互与动效

- 页面切换、菜单面板、收藏弹窗与链接地址气泡的入场动效均在 `prefers-reduced-motion: reduce` 下缩短或关闭。
- 链接地址气泡显隐只做卡片 opacity 淡入淡出，淡出结束后再隐藏窗口；键盘焦点与鼠标悬停同时存在时焦点优先。
- 菜单面板首次打开完成两帧光栅化后再显示；收藏弹窗与菜单面板每次打开都重建内容，避免残留上一次状态。
- 外壳与内部页的首帧主题由 URL 参数 / 启动前预取带入，深色模式下不出现白闪。

## 关于 SkyStarLight Browser

SkyStarLight Browser 是一个面向 Windows 与 Linux 的桌面浏览器外壳项目：在 Electron 提供的窗口与 `WebContentsView` 之上，用 React 与 Fluent UI v9 重写标签栏、工具栏、菜单与全部内部页，复刻 Fluent 设计语言下的浏览器体验。功能范围与交互实现以祖先项目 [egge-browswer](https://github.com/zsxydh/egge-browswer) 为基准，但不沿用其原生 JS / HTML / CSS 实现，而是以 React + TypeScript + Griffel 重新实现；内核仍由 Electron 内置的 Chromium 提供，项目只维护壳层与交互。

项目的祖先是 [egge-browswer](https://github.com/zsxydh/egge-browswer)（Eggy 浏览器）。两者同为基于 Electron 的桌面浏览器外壳，都不改 Chromium 内核，区别在渲染层与工程化：原版为蛋仔风外观，主进程与界面都用原生 JS / HTML / CSS 手写，没有前端框架与打包构建链，多个静态 HTML 页面共享一份手写样式与脚本，界面状态靠直接操作 DOM 维护。SkyStarLight Browser 在其功能与交互的基础上，保留 Electron 底座，引入 electron-vite + Vite + React + TypeScript + Fluent UI + Griffel 重新实现：组件、设计令牌与路由统一管理，类型检查与 lint 覆盖全部代码，外观改为更克制、更简化的 Fluent 设计语言；相比原版分散的页面与命令式 DOM 操作，模块边界更清晰，也更易维护与扩展。

## 打包与分发

使用 **electron-builder 26** 打包：`electron-builder.yml` 固定应用 ID（`com.skystarlight.browser`）、产物名 `SkyStarLight Browser-<version>-<arch>`、打包内容（`out/`、`assets/`、`theme/`、`package.json`）与 Windows NSIS / Linux AppImage + deb 目标；`pnpm dist` 与 `pnpm dist:linux` 会先执行 `pnpm build`。应用数据保存在 `%APPDATA%\SkyStarLight Browser\`。仓库当前没有发布流水线，`.github/workflows/check.yml` 只做 oxlint 与 typecheck，`prettier.yml` 单独做格式校验，两者互不阻塞。

## 许可证

本项目采用 **MIT** 许可证，详见 [LICENSE](LICENSE)。
