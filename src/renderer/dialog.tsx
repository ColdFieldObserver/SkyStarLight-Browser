import { useEffect, useRef, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Input,
  Text,
} from '@fluentui/react-components';

// 内部页统一走自绘 Fluent 对话框，不用系统原生 alert / confirm / prompt

export interface DialogOptions {
  title?: string;
  text?: string;
  input?: boolean;
  password?: boolean;
  value?: string;
  placeholder?: string;
  okText?: string;
  cancelText?: string;
  cancel?: boolean;
}

interface DialogState extends Required<Omit<DialogOptions, 'resolve'>> {
  resolve: ((value: unknown) => void) | null;
}

let pushState: ((state: DialogState | null) => void) | null = null;

function openDialog(opts: DialogOptions = {}): Promise<unknown> {
  return new Promise((resolve) => {
    pushState?.({
      title: opts.title || '提示',
      text: opts.text || '',
      input: !!opts.input,
      password: !!opts.password,
      value: opts.value || '',
      placeholder: opts.placeholder || '',
      okText: opts.okText || '确定',
      cancelText: opts.cancelText || '取消',
      cancel: opts.cancel !== false,
      resolve,
    });
  });
}

export const alertDialog = (text: string, title = '提示'): Promise<unknown> =>
  openDialog({ text, title, cancel: false });

export const confirmDialog = (text: string, title = '确认一下'): Promise<boolean> =>
  openDialog({ text, title, okText: '确定', cancelText: '取消' }).then((v) => !!v);

export const promptDialog = (text: string, value = '', title = '输入'): Promise<string | null> =>
  openDialog({ text, title, input: true, value, okText: '确定' }).then((v) =>
    v === null || v === undefined ? null : String(v),
  );

export function DialogHost() {
  // 内容与显隐分开：Fluent Dialog 关闭动画期间仍挂载 surface，
  // 此时若清空 state 会把标题回退成默认的「提示」、正文变空
  const [state, setState] = useState<DialogState | null>(null);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    pushState = (next) => {
      setState(next);
      setOpen(!!next);
      setValue(next ? next.value : '');
    };
    return () => {
      pushState = null;
    };
  }, []);

  useEffect(() => {
    if (!open || !state?.input) return;
    const id = window.setTimeout(() => {
      const el = inputRef.current || document.querySelector<HTMLInputElement>('.fui-Input__input');
      el?.focus();
      el?.select();
    }, 30);
    return () => window.clearTimeout(id);
  }, [open, state]);

  const finish = (ok: boolean): void => {
    const current = state;
    if (!current || !current.resolve) return;
    const resolve = current.resolve;
    // 防重复 resolve：Esc / 遮罩点击与按钮回调可能同时触发
    setState({ ...current, resolve: null });
    setOpen(false);
    if (current.input) resolve(ok ? value : null);
    else resolve(ok);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(_e, data) => {
        if (!data.open) finish(false);
      }}
    >
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{state?.title || '提示'}</DialogTitle>
          <DialogContent>
            {state?.text ? <Text block>{state.text}</Text> : null}
            {state?.input ? (
              <Input
                ref={inputRef}
                style={{ marginTop: 10, width: '100%' }}
                type={state.password ? 'password' : 'text'}
                value={value}
                placeholder={state.placeholder}
                onChange={(_e, data) => setValue(data.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    finish(true);
                  }
                }}
              />
            ) : null}
          </DialogContent>
          <DialogActions>
            {state?.cancel !== false ? (
              <Button appearance="secondary" onClick={() => finish(false)}>
                {state?.cancelText || '取消'}
              </Button>
            ) : null}
            <Button appearance="primary" onClick={() => finish(true)}>
              {state?.okText || '确定'}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
