import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import type { PanelPayload } from '@shared/types';

contextBridge.exposeInMainWorld('starfieldPanel', {
  onItems: (fn: (payload: PanelPayload) => void) => {
    const listener = (_event: IpcRendererEvent, payload: PanelPayload) => fn(payload);
    ipcRenderer.on('panel:items', listener);
    return () => ipcRenderer.removeListener('panel:items', listener);
  },
  // 窗口隐藏时主进程同步清空内容，避免隐藏窗口里残留上一张菜单画面
  onClear: (fn: () => void) => {
    const listener = () => fn();
    ipcRenderer.on('panel:clear', listener);
    return () => ipcRenderer.removeListener('panel:clear', listener);
  },
  pick: (index: number) => ipcRenderer.send('panel:pick', { index }),
  close: () => ipcRenderer.send('panel:close'),
  // 渲染并量完高度后回调主进程，主进程据此把窗口一次性摆到最终尺寸再显示
  rendered: (height: number, seq?: number) => ipcRenderer.send('panel:rendered', { height, seq }),
});
