// 注册本地 Fluent UI System Icons 子集；CSP 不允许访问 Iconify 在线 API
import { addCollection } from '@iconify/react';
import fluent from './fluent.json';

addCollection(fluent);
