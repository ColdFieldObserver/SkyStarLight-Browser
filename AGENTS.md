# AGENTS.md — StarField Browser 开发约定

本文件面向在本仓库工作的 AI / 协作者。改代码前先读这里，再读相关源码；功能实现以祖先项目 `egge-browswer` 为基准（原生 JS / HTML / CSS，见下文项目沿革），但不要照搬其原生 JS / DOM 操作写法，本项目是 React + Fluent UI v9。

## 项目定位

- 项目沿革：祖先是 [egge-browswer](https://github.com/zsxydh/egge-browswer)（Eggy 浏览器，同样是 Electron 项目：蛋仔风外观、主进程与渲染层均为原生 JS / HTML / CSS 无框架实现）；本仓库保留 Electron 底座，在其上套框架重新实现（electron-vite + Vite + React + TypeScript + Fluent UI），采用简化设计语言，组件、状态与类型约束统一，更易维护。改交互或窗口行为时可对照原版，但不要沿用其原生 JS / DOM 操作写法。
- Electron 桌面浏览器外壳：不改 Chromium 内核，所有功能在应用层。
- 技术栈固定：**Electron 45.8.2 + Vite 8.4.1 + React 19.2.9 + TypeScript 7.1.2 + Griffel（`@griffel/react` 1.7.8）+ react-router-dom 7**，构建用 `electron-vite 6.0.0`；组件与设计令牌来自 **`@fluentui/react-components` v9**，图标使用 **`@iconify-json/fluent` 本地子集**（`UiIcon` 直接读 JSON 同步渲染 SVG，不用 `@iconify/react` 的异步状态机）。
- 包管理器：`pnpm@12.18.0`。包名 `starfield-browser`，产品名 `StarField Browser`，协议 `starfield://`，数据目录 `%APPDATA%\StarField Browser\`。preload 桥为 `window.starfield` / `window.starfieldPanel` / `window.starfieldPage`。
- 分支 `feat/stage-one` 上分阶段开发；不直接推主分支，合并走 PR。

## 目录结构

```text
src/
  shared/            主进程与渲染层共用：类型、应用身份常量、深浅模式 / 强调色 / 标签栏布局规范化
  main/              主进程：窗口、标签、协议、菜单、面板、IPC、存储、扩展、密码库、更新
  preload/           shell / panel / page 三个隔离桥
  renderer/
    shell/           外壳（横向标签栏 / 纵向侧栏、工具栏、地址栏、建议、查找栏、书签栏）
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
theme/theme.json     默认主题（深浅模式偏好、强调色与搜索引擎表）
tools/               Electron 安装、Fluent 图标子集抽取、应用图标生成
assets/ build/       品牌图与打包图标
```

## 常用命令

```bash
pnpm install        # postinstall 调 tools/install-electron.mjs 安装 Electron 二进制
pnpm dev            # electron-vite dev（Vite dev server + Electron）
pnpm build          # electron-vite build → out/
pnpm start          # electron-vite preview（跑 out/ 产物）
pnpm lint           # oxlint .
pnpm typecheck      # tsc --noEmit -p tsconfig.node.json && tsc --noEmit -p tsconfig.web.json
pnpm format         # prettier --write .
pnpm format:check   # prettier --check .
pnpm pack / dist / dist:linux
pnpm icons:fluent   # 按 tools/extract-fluent.mjs 的名单从 @iconify-json/fluent 抽取子集
```

- 终端若带 `ELECTRON_RUN_AS_NODE=1`，Electron 会退化成 Node，启动前必须 `unset ELECTRON_RUN_AS_NODE`（或用 `env -u ELECTRON_RUN_AS_NODE ...`）。
- 截图调试（需 `STARFIELD_DEBUG=1` 才会真正写文件，进程在截图流程结束后自动退出）：
  - `STARFIELD_SHOW=1` 窗口显示在屏幕内、`STARFIELD_WAIT=<ms>` 执行后等待；
  - `STARFIELD_SHOT=<shell.png>` 截外壳窗口、`STARFIELD_SHOT_PAGE=<page.png>` 截当前标签页、`STARFIELD_SHOT_MENU=<menu.png>` 打开应用菜单并截面板；
  - `STARFIELD_EXEC=<js>` 在标签页里执行脚本后再截 `STARFIELD_SHOT_PAGE`；`STARFIELD_EXEC_SHELL=<js>` 在外壳里执行，并以 `STARFIELD_SHOT_EXTRA=<png>` 截第一个可见的额外交互窗口（书签弹窗 / 菜单面板）；
  - 命令行参数可带起始地址：`electron . starfield://settings/theme`。
  - 注意：只有设置了 `STARFIELD_SHOT` 或 `STARFIELD_SHOT_PAGE` 才会进入自动截图并退出，否则进程会一直开着。
- 原生模块 / 工具脚本在 `tools/`；`assets/`、`build/`、`theme/` 与生成的 `src/renderer/icons/fluent.json` 在 `.prettierignore` 里。

## 架构速览

- `src/main/index.ts`：入口。注册 `starfield` scheme → `app.whenReady()` → 载入 store、session、协议、IPC、面板、滚动条、快捷键、主窗口。
- `src/main/protocol.ts`：`starfield://` 协议。开发期（存在 `ELECTRON_RENDERER_URL`）除 `/api/*`、`/icon/*`、`/asset/*` 外代理到 Vite（`/pages/<name>.html`、`/pages/main.tsx`、`/shell/index.html`、`/panel/index.html`、`/bookmark/index.html`、`/bookmark/main.tsx`，保留 HMR 与 `starfield://` 源）；生产期从 `out/renderer` 读文件。`PAGES` 集合列出所有内部页 host；`starfield://settings/<section>` 这类设置页子路由在两种模式下都回落到 `pages/settings.html`，由前端 Router 渲染。
- `src/shared/constants.ts`：应用身份常量（`APP_NAME` / `APP_SHORT_NAME` / `APP_SLUG` / `APP_ID` / `APP_VERSION` / `APP_REPO` / `APP_REPO_URL`），版本号读取 `package.json`，不要在别处硬编码；设置页子路由真值 `SETTINGS_SECTIONS` / `isSettingsSection` / `settingsSectionUrl` 也在这里。
- `src/shared/appearance.ts`：`normalizeAppearanceMode`、`resolveScheme`、`BACKGROUND_COLORS`，以及强调色工具 `DEFAULT_ACCENT`（`#0f6cbd`）/ `ACCENT_PRESETS`（调色板 9 色）/ `normalizeAccent` / `isHexColor`；主进程与渲染层共用同一套深浅判定与强调色规范化。
- `src/shared/layout.ts`：标签栏布局工具 `SIDEBAR_MIN=150` / `SIDEBAR_MAX=320` / `SIDEBAR_DEFAULT=216`、`normalizeTabLayout`（horizontal / vertical）、`normalizeSidebarWidth`。
- `src/main/appearance.ts` + `src/shared/appearance.ts`：主进程把 `theme.appearance.mode` 写入 `nativeTheme.themeSource`；`appearance.apply()` 后通知窗口重绘与滚动条刷新。
- `src/main/window.ts`：多窗口记录、内容区布局（外壳一次上报 `chromeHeight(h, side)`：`chromeHeight` 为顶部外壳高度、`sideWidth` 为纵向标签栏宽度；`layout()` 把 WebContentsView 放到 `x=side`、`y=chromeHeight`、宽 `w-side`、高 `h-chromeHeight`）、窗口按钮、`scheduleAll` / `broadcastTheme`（向所有 `starfield://` 页面发 `page:theme`）；状态快照带 `settings.tabLayout` / `sidebarWidth`，`setChromeHeight` 变化时同步 `status.setSideOffset`。启动显示：`ready-to-show` 时不走「先 show 再 maximize」，保存了最大化的窗口直接在隐藏状态 `maximize()` 一步最大化显示（避免 Windows 展开动画期间 WebContentsView 未合成导致黑闪）；`saveBounds` 用 `getNormalBounds()` 存普通还原尺寸，旧数据里超过工作区的最大化外框会在创建时回落到适配工作区的默认尺寸并居中。
- `src/main/tabs.ts`：`TabManager`、`WebContentsView` 标签、导航、错误页、休眠唤醒；`viewSourceUrl` / `looksLikeUrl` / `toUrl`。
- `src/main/ipc.ts`：`ui:action` 动作表；`src/main/menu.ts`：自绘菜单项（图标仍写 `/icon/<用途>`）；`src/main/panel.ts`：菜单面板窗口（尺寸约定 `ROW_H=30`、`SEP_H=11`、`PAD_V=12`、`BORDER=2`、`PAD=8`）；`src/main/status.ts`：链接地址气泡窗口（480×42 透明小窗，固定尺寸贴主窗**网页内容区**左下角 `GAP=8`，`setSideOffset` 让气泡避开纵向侧栏右移到内容区左缘；显隐只走卡片 opacity 淡入淡出，淡出 `140ms` 后再隐藏窗口；`setLink` 合并鼠标悬停 `hover` 与键盘焦点 `focus`，焦点优先；`clearLinks` 在切标签 / 主导航开始 / 窗口失焦最小化时清空，`warmup` 在主窗 ready-to-show 预创建加载，`syncStatus` 随主窗移动缩放或布局变化重定位）。
- `src/main/api.ts`：内部页 `/api/*` 路由（theme / settings / history / bookmarks / downloads / extensions / sync / vault / privacy / about / shortcuts / update 等）。
- `src/main/store/*`：JSON 存储（settings / theme、history、bookmarks、downloads）。
- `src/main/extensions.ts` + `crx.ts`、`vault.ts`、`session.ts`、`update.ts`、`scrollbars.ts`、`icons.ts`、`shortcuts.ts`。
- `src/preload/shell.ts` 暴露 `window.starfield`（`action` / `chromeHeight(h, side?)` / `ready` / `onState` / `onCommand` / `onTheme` / `onDialogShown` / `platform`，书签弹窗复用 `onTheme` 与 `onDialogShown`）；`panel.ts` 暴露 `window.starfieldPanel`（`onItems` / `onClear` / `pick` / `close` / `rendered`）；`page.ts` 只在 `starfield://` 页面暴露 `window.starfieldPage`（`onTheme` / `onLinkUrl`，订阅 `onLinkUrl` 会发 `status:ready` 让主进程补发当前地址），在 webContents 标签视图与状态窗里监听 `focusin` / `focusout` 把键盘焦点链接（`a[href]` / `area[href]`，过滤 `javascript:`）经 `page:link-focus` 上报（鼠标悬停走主进程 `update-target-url`），并接管源码页「自动换行」复选框 change 事件。
- `src/renderer/shell/ShellApp.tsx`：外壳全部交互——React 重写：标签栏支持横向顶部（默认）与纵向左侧全高侧栏（按 `state.tabLayout` 切换：纵向时 `.shell` 内联 `paddingLeft=sidebarWidth`、左侧 `aside` 固定铺满整高，顶部拖动条内放新建按钮/无痕标记，标签竖排列表隐藏滚动条；选中项为浅底卡片 + 左侧 3px 竖向强调色条，与设置侧栏一致；标题栏只留拖动留白和窗口按钮；拖拽排序按 Y 轴判中点，激活标签滚入用 `scrollTop`，左右翻页按钮与横向滚轮只在横向模式生效），拖拽排序、中键关闭、右键菜单、休眠样式、无痕标记；每个标签的关闭按钮常态可见，不按激活态隐藏以免出现看不见却能点的幽灵按钮；横向过多标签时左右翻页按钮 + 滚轮；标题栏拖动留白（`.titlebar` 为 `drag`，`.tabsArea` / 侧栏列表与交互控件为 `no-drag`，`.dragFill` 始终保留至少 16px 可拖区）、窗口按钮、工具栏（地址栏 flex 铺满中间区域，右侧依次为下载 / 收藏 / 菜单）、建议下拉、查找栏、书签栏、加载文案轮换与进度条；`band` 高度与侧栏宽度一起经 `chromeHeight(h, side)` 上报。外层由 `AppThemeProvider` 提供 Fluent 主题。
- `src/renderer/panel/PanelApp.tsx`：自绘菜单面板。模块级订阅 `onItems` / `onClear` 并用 `useSyncExternalStore` 读快照（早于 React 挂载，不漏 IPC）；`closePanel` 会发 `panel:clear` 卸载旧卡片并作废未完成打开，因此每次打开都是全新 `<PanelInner key={payload.seq}>`，`active` 初值即 `-1`，`PanelInner` 保持 `backgroundThrottling: false`（`main/panel.ts`）以便隐藏时处理清空。渲染完在 `useLayoutEffect` 里量卡片 `offsetHeight` 并调 `window.starfieldPanel.rendered(h, seq)`，主进程据此一次性定好宽高，先在所有显示器左侧之外的屏外点 `setBounds` + `showInactive()` 跑完两帧完成光栅化，再 `setPosition` 纯平移到目标位置（屏外 x 与目标 x 按物理像素网格相位对齐，避免高 DPR 下平移带来尺寸舍入漂移）；行高 30px、分隔线 1px + 上下各 5px 外边距、卡片上下 padding 6px、边框 1px，必须与 `main/panel.ts` 常量保持一致。
- `src/renderer/bookmark/BookmarkApp.tsx`：收藏弹窗（420×258 透明小窗，四周 8px 真透明边，卡片圆角在卡片上裁，无阴影与黑色渐变；主题随 URL 首帧带入，窗口 show 后由 `dialog:shown` 触发一次进入动画，避免重复闪动；文件夹用 Fluent `Select`，新建文件夹选项为 `__new__`；保存后播放飞走动画再 `dialog.close`）。
- `src/renderer/status/StatusApp.tsx`：链接地址气泡（480×42 透明小窗，四周 8px 透明边，Fluent 卡片按文字收缩、单行省略；显隐只切互斥的 opacity 原子类，过渡 120ms、`prefers-reduced-motion` 时缩短；隐藏时保留文本等主进程淡出后再隐藏窗口；主题随 `?theme=` 首帧带入并订阅 `onTheme`）。
- `src/renderer/pages/main.tsx`：按 `document.body.dataset.page` 选 7 个顶层视图（Newtab / Settings / History / Bookmarks / Downloads / Extensions / Error），挂 `AppThemeProvider` 与 `DialogHost`；启动时先 `apiGet('theme')` 再渲染，避免首帧深浅色闪烁。
- `src/renderer/pages/views/SettingsView.tsx`：设置体系总入口。左侧侧边栏 + `BrowserRouter`，默认 `/` 为常规设置，其余分区由 `Routes` 切到 `ThemeView` / `EnginesView` / `PasswordsView` / `PrivacyView` / `ShortcutsView` / `AboutView`；侧边栏导航项与路由表必须同步维护，宽屏侧栏 232px、≤720px 收成顶部横向滚动条（Griffel 的 `@media` 必须写在每条样式规则内部，不能放 `makeStyles` 顶层）。
- `src/renderer/pages/views/*.tsx`：7 个顶层视图 + 6 个设置分区视图（Theme / Engines / Passwords / Privacy / Shortcuts / About，由 `SettingsView` 的 Router 加载，不再有独立 HTML 入口）。
- `src/renderer/components/Page.tsx`：内部页共用骨架（`PageRoot` / `Wrap` / `PageHead` / `Section` / `Card` / `Row` / `Grow` / `Name` / `Meta` / `Empty` / `Note` / `Code` / `Tag` / `LetterIco` / `IconTile` / `Kbd` / `FooterHint` / `FormGrid` / `Actions` / `Grid3`）。
- `src/renderer/dialog.tsx`：基于 Fluent `Dialog` 的 `alertDialog` / `confirmDialog` / `promptDialog` 与 `DialogHost`。
- `src/renderer/theme/index.tsx`：`AppThemeProvider`、`useAppTheme`（`theme` / `scheme` / `fluentTheme`）、`useSystemDark`、`useResolvedScheme`；`theme/accent.ts` 的 `accentTheme(scheme, accent)` 负责按强调色生成 Fluent 主题：由单个 hex 生成 16 阶 `BrandVariants`（80 为基准色），浅色用 `createLightTheme(ramp)`、深色用 `createDarkTheme(ramp)`，只替换品牌令牌（中性色 / 状态色 / palette 与 web 主题一致），默认 `#0f6cbd` 直接返回 `webLightTheme` / `webDarkTheme`；同时校正过亮强调色的 `colorNeutralForegroundOnBrand`（自动选白 / 深色字）以及品牌前景 / 描边令牌的对比度，结果按 `scheme:accent` 缓存。
- `src/renderer/icons/`：`index.ts` 注册 `fluent.json`；`UiIcon.tsx` 是唯一图标入口，接收 `fluent:*` 图标名；`fluent.json` 由 `tools/extract-fluent.mjs` 生成。

## 必须遵守的约定

1. **分号**：语句结束必须有分号（Prettier `semi: true`）。提交前跑 `pnpm format`，保证 `pnpm format:check` 通过。
2. **Lint**：`pnpm lint` 必须 0 error / 0 warning。oxlint 把 `unicorn(no-useless-spread)`、`unicorn(no-useless-fallback-in-spread)` 当错误：不要写 `[...arr]`（用 `arr.slice()`），也不要在对象展开里写 `...(x || {})`（直接展开或 `Object.assign`）。
3. **TypeScript**：TS 7 已移除 `baseUrl`，路径别名写在 `paths` 里（`@/*` → `src/renderer/*`，`@shared/*` → `src/shared/*`）。主进程 / preload 用 `tsconfig.node.json`，渲染层用 `tsconfig.web.json`（`jsx: react-jsx`）。`window.starfield` 等类型声明在 `src/renderer/env.d.ts`。
4. **样式只用 Fluent UI v9 + Griffel**：
   - 交互控件优先用 Fluent 组件（`Button` / `Input` / `Select` / `Switch` / `Checkbox` / `ProgressBar` / `Spinner` / `Tooltip` / `Dialog*` 等），不要自己重写弹层、开关、下拉。
   - 自定义排版用 `makeStyles` + `tokens.*`，颜色、圆角、阴影、字号一律取 Fluent 令牌，不要写死浅色 / 深色字面量（`#fff` 只允许出现在品牌色块上的文字）。
   - **不要从 `@fluentui/react-components` 或 `@griffel/react` 导入 `keyframes`**（当前 Griffel 1.7.8 没有该导出）；动画直接给 `animationName` 传对象，如 `animationName: { from: {...}, to: {...} }`。
   - Griffel 类型不允许在同一条样式里把 `border` 简写与 `borderColor` / `borderWidth` 这类长写混用（包括 `:hover` / 子选择器里）；要改边框色就把整条 `border` 重写完整。
   - 带 `animationName` 的样式必须补 `'@media (prefers-reduced-motion: reduce)': { animationName: 'none' }`（或等价的极短时长）。
   - `global.css` 只保留全局重置、首帧底色与 `.drag` / `.no-drag` 的 `-webkit-app-region`；禁止在 `public/` 放 JS / CSS 再注入做功能增强。透明小窗（panel / bookmark / status）在入口 `main.tsx` 里把 `html` / `body` 内联背景设为 `transparent`。
5. **图标**：统一走 `@/icons/UiIcon`，图标名是本地子集里的 Fluent 名称（如 `fluent:arrow-left-20-regular`、`fluent:star-16-filled`）。新增图标要先加进 `tools/extract-fluent.mjs` 的名单再跑 `pnpm icons:fluent`；不要直接导入整套 `@iconify-json/fluent`，不要引入 `@iconify/react` 在线加载（CSP 会拦且二次挂载会闪空占位）。主进程菜单里的 `/icon/<用途>` 由 `PanelApp.tsx` 的 `MENU_ICONS` 映射到 Fluent 图标，新增菜单图标要同步补映射。内部页无 favicon 时的标签图标由 `ShellApp.tsx` 的 `INTERNAL_TAB_ICONS` 映射（设置页各分区共用 `settings` 键）。
6. **内部页链接与资源**：非设置内部页之间用规范绝对地址 `starfield://<page>/`（如 `starfield://newtab/`、`starfield://history/`）；设置页各分区用 `starfield://settings/[page]`（如 `starfield://settings/theme`，无尾斜杠，由 `SETTINGS_SECTIONS` 登记），在设置页内部用 react-router 的 `<Link to>` / `useNavigate()` 切换，不要写 `location.href` 造成整页刷新。主进程 `openInternal` 会把已删除的旧设置分区名映射到对应设置路由，且已开着设置页时复用同一标签做前端路由切换。访问网页或同标签跳转才用 `location.href = url`。`/icon/*`、`/asset/*` 是运行时由 `starfield://` 协议提供的路径，不要改成 `import` 静态资源。
7. **主题与深浅模式**（重要）：
   - 主题只有 `name`、`appearance.mode`（`system` / `light` / `dark`）、`appearance.accent`（强调色 `#rrggbb`，默认 `#0f6cbd`，统一走 `normalizeAccent`）、`search`（`engine` / `engines` / `homepage?`）。标签栏布局存 `settings`（`tabLayout` / `sidebarWidth`），不要塞进主题文件；不要恢复主色以外的颜色字段、图标风格、圆角、动效、蛋仔等旧字段。
   - 默认主题在 `theme/theme.json`，用户覆盖写 `userData/theme.json`（`ThemePatch`，`appearance` 下 `mode` 与 `accent` 分别按字段合并，写前规范化）；`theme/set` / `theme/reset` 后主进程必须调用 `appearance.apply()`、`scrollbars.refresh()`、`scheduleAll()`、`broadcastTheme()`；`theme/reset` 会删除 `userData/theme.json` 覆盖文件并一并复位深浅模式与强调色。
   - 主进程 `appearance.ts` 是 `nativeTheme.themeSource` 的唯一写入方。渲染层通过 `AppThemeProvider` 与 `useAppTheme()` 取当前主题；`theme/accent.ts` 的 `accentTheme(scheme, accent)` 只重建 Fluent 品牌令牌（单个 hex → 16 阶 `BrandVariants` → `createLightTheme` / `createDarkTheme`，默认色直接复用 `webLightTheme` / `webDarkTheme`），亮色强调色会自动调整 `colorNeutralForegroundOnBrand`（深色字）与品牌前景/描边令牌对比度，**不要**用强调色去改中性色或状态色令牌。内部页在 `pages/main.tsx` 启动时先取主题再挂载。
   - 主题分区（`views/ThemeView.tsx`，路由 `starfield://settings/theme`）包含三块：深浅模式三选一、主色调色板（`ACCENT_PRESETS` + 自定义取色器 + HEX 输入，点选立即 `POST theme/set`，失败回滚草稿）、标签栏布局（方向选项 + 纵向侧栏宽度滑块，写入 `settings/set`，滑块按 120ms 防抖并在卸载时补写）。侧栏宽度滑块的 Fluent `Slider` **不要传 `step`**：带 `step` 时 Fluent 会在轨道上叠重复渐变刻度，看起来像梳齿 / 滚动条轨道，去掉后是干净实线。恢复默认按钮同时调 `theme/reset` 与 `settings/set`（`DEFAULT_TAB_LAYOUT` 横向 + `SIDEBAR_DEFAULT` 216），并先取消待落盘的宽度防抖、清理本地状态。
8. **新页面 / 新入口**：
   - 新增独立内部页要同时补 `src/renderer/pages/<name>.html`（`<body data-page="<name>">`）、`views/<Name>View.tsx`、`pages/main.tsx` 的 `registry`、`electron.vite.config.ts` 的 `pageEntries`、`src/main/protocol.ts` 的 `PAGES`。新增 Vite 入口 key 不要重名（书签弹窗入口 key 为 `bookmark-dialog`，独立目录 `src/renderer/bookmark`；链接地址气泡入口 key 为 `status`，独立目录 `src/renderer/status`）。
   - 新增设置分区不要新建 HTML 入口：在 `src/shared/constants.ts` 的 `SETTINGS_SECTIONS` 登记路由名，在 `SettingsView.tsx` 的 `NAV` 与 `<Routes>` 补对应视图；`src/main/protocol.ts` 与 `ShellApp.tsx` 的 `prettyUrl` 会自动识别该子路由。
9. **窗口与协议**：不要随便改 `starfield` scheme 名、`persist:starfield` / `incognito-starfield` 分区名、`appId`、`productName`、`main` 字段、preload 输出文件名（`out/preload/{shell,panel,page}.js`）。`contextIsolation: true`、`sandbox: true`、`nodeIntegration: false` 不要放宽；CSP 由协议响应头注入，不要在 HTML 里加冲突的 meta CSP。
10. **素材与产物**：`out/`、`dist/`、`dist-*/`、`node_modules/`、`*.log`、`.debug/` 不入库；`assets/`、`build/`、`theme/`、生成的 `fluent.json` 不跑 Prettier。新增动画 / 视觉改动要附浅色 + 深色截图验证（1440 / 1024 / 375 宽度至少各过一遍，用 `STARFIELD_SHOT*` 环境变量截图）。
11. **滚动条**：不使用自定义图片或 `::-webkit-scrollbar` 伪元素；`src/main/scrollbars.ts` 按解析出的深浅注入 `scrollbar-color`（浅色 `#c8c8c8` / `#f3f3f3`，深色 `#616161` / `#202020`），换主题或系统深浅变化时 `scrollbars.refresh()`。
12. **标签栏布局（settings）**：`settings.tabLayout`（`horizontal` / `vertical`）与 `settings.sidebarWidth`（150–320，默认 216）由 `@shared/layout` 规范化。外壳按 `state.tabLayout` 渲染：纵向时左侧 `aside` 全高侧栏、`.shell` 内联 `paddingLeft=sidebarWidth`、标题栏只留拖动留白与窗口按钮；标签拖拽判 Y 轴中点、激活标签用 `scrollTop` 滚入可见区、横向翻页按钮与滚轮逻辑仅在横向生效。外壳必须用 `chromeHeight(h, vertical ? sidebarWidth : 0)` 一次上报，主进程 `layout()` 把 WebContentsView 放到 `x=sideWidth` 且宽为 `w-sideWidth`，同时经 `status.setSideOffset` 让链接地址气泡贴到网页内容区左缘。

## 提交与协作

- 分支：在 `feat/stage-one` 上开发；不直接推 `main` / `master`，合并走 PR。
- 提交信息用中文并带 `feat:` / `fix:` / `style:` / `refactor:` / `chore:` / `docs:` 前缀；正文说明为什么与影响面，不要用反引号包代码片段。
- **分阶段提交**：按「工程配置 → 主进程 / preload → 渲染层 → 文档 → 素材」拆分提交，每次 `git add` 用具体路径，不要把图片和无关改动混进同一个提交。
- 提交前确认 `pnpm format:check`、`pnpm lint`、`pnpm typecheck`、`pnpm build` 全部通过（构建零错误零警告）。
