// 应用身份常量：主进程、preload 与渲染层共用，避免名称、仓库等在各处硬编码。
// electron-builder.yml 的 appId / productName 由打包配置自己读取，修改这里时需同步。
import pkg from '../../package.json';

export const APP_NAME = 'CES Browser';
export const APP_SHORT_NAME = 'CES';
export const APP_FULL_NAME = 'Century Eggy Studio Browser';
// 安装包文件名、GitHub 请求 User-Agent 用的无空格写法
export const APP_SLUG = 'CES-Browser';
export const APP_ID = 'com.ces.browser';
// 版本号唯一真值在 package.json，升版只改 package.json
export const APP_VERSION = String(pkg.version);
export const APP_REPO = 'ColdFieldObserver/CES-Browser';
export const APP_REPO_URL = `https://github.com/${APP_REPO}`;

// 设置页子路由：所有设置项都在 ces://settings/ 下由前端 Router 切换，不再各占一个内部页 host
export const SETTINGS_URL = 'ces://settings/';
export const SETTINGS_SECTIONS = [
  'theme',
  'engines',
  'passwords',
  'privacy',
  'shortcuts',
  'about',
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export function isSettingsSection(name: string): name is SettingsSection {
  return (SETTINGS_SECTIONS as readonly string[]).includes(name);
}

export function settingsSectionUrl(section: SettingsSection): string {
  return SETTINGS_URL + section;
}
