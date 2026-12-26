import { useMemo } from 'react';
import { Button, makeStyles, tokens } from '@fluentui/react-components';
import { UiIcon } from '@/icons/UiIcon';

// ==== 错误页：Chromium 加载失败时落在 starfield://error/?url=...&code=...&desc=... ====

const useStyles = makeStyles({
  root: {
    height: '100%',
    overflowY: 'auto',
    display: 'grid',
    placeItems: 'center',
    padding: '32px 24px',
    backgroundColor: tokens.colorNeutralBackground2,
    backgroundImage: `radial-gradient(620px 320px at 50% 0%, ${tokens.colorBrandBackground2} 0%, transparent 70%)`,
  },
  inner: {
    width: 'min(520px, 86vw)',
    textAlign: 'center',
  },
  icon: {
    width: '56px',
    height: '56px',
    margin: '0 auto 14px',
    display: 'grid',
    placeItems: 'center',
    borderRadius: tokens.borderRadiusXLarge,
    backgroundColor: tokens.colorPaletteRedBackground1,
    color: tokens.colorPaletteRedForeground1,
  },
  title: {
    margin: '0 0 10px',
    fontSize: '22px',
    lineHeight: '30px',
    fontWeight: 600,
    color: tokens.colorNeutralForeground1,
  },
  line: {
    margin: '0 0 6px',
    fontSize: '13px',
    lineHeight: '18px',
    color: tokens.colorNeutralForeground3,
    wordBreak: 'break-all',
  },
  actions: {
    display: 'flex',
    justifyContent: 'center',
    gap: '10px',
    marginTop: '22px',
  },
});

export default function ErrorView() {
  const s = useStyles();
  const params = useMemo(() => new URLSearchParams(location.search), []);
  const target = params.get('url') || '';
  const code = params.get('code') || '';
  const desc = params.get('desc') || '';
  const codeText = code ? '错误码 ' + code + (desc ? ' · ' + desc : '') : desc;

  const retry = () => {
    if (target) location.href = target;
    else location.reload();
  };

  return (
    <div className={s.root}>
      <div className={s.inner}>
        <div className={s.icon}>
          <UiIcon icon="fluent:error-circle-24-regular" width={30} height={30} />
        </div>
        <h1 className={s.title}>这个页面打不开</h1>
        <p className={s.line}>检查一下网址，或者换个地方逛逛</p>
        {target ? <p className={s.line}>{target}</p> : null}
        {codeText ? <p className={s.line}>{codeText}</p> : null}
        <div className={s.actions}>
          <Button appearance="primary" onClick={retry}>
            再试一次
          </Button>
          <Button appearance="secondary" onClick={() => (location.href = 'starfield://newtab/')}>
            回新标签页
          </Button>
        </div>
      </div>
    </div>
  );
}
