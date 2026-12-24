import type { CSSProperties, MouseEventHandler, ReactNode } from 'react';
import { makeStyles, tokens, mergeClasses } from '@fluentui/react-components';
import { UiIcon } from '@/icons/UiIcon';

// ==== 内部页共用骨架：Fluent 中性底 + 白色卡片 + 标题/列表行 ====

const useStyles = makeStyles({
  page: {
    height: '100%',
    overflowY: 'auto',
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground1,
  },
  wrap: {
    maxWidth: '920px',
    margin: '0 auto',
    padding: '26px 28px 64px',
  },
  crumb: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '14px',
    fontSize: '12px',
    color: tokens.colorNeutralForeground3,
    '> span': { color: tokens.colorNeutralForeground2 },
  },
  crumbLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '3px 8px 3px 4px',
    borderRadius: tokens.borderRadiusMedium,
    color: tokens.colorNeutralForeground2,
    textDecoration: 'none',
    fontSize: '12px',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1Hover,
      color: tokens.colorNeutralForeground1,
    },
  },
  head: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: '16px',
    marginBottom: '4px',
  },
  headText: { minWidth: 0 },
  title: {
    margin: 0,
    fontSize: '24px',
    lineHeight: '32px',
    fontWeight: 600,
    letterSpacing: '-0.2px',
    color: tokens.colorNeutralForeground1,
  },
  hint: {
    margin: '4px 0 0',
    fontSize: '13px',
    lineHeight: '18px',
    color: tokens.colorNeutralForeground3,
  },
  headActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    flexShrink: 0,
    paddingTop: '4px',
  },
  section: { marginTop: '22px' },
  sectionHead: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    margin: '0 0 8px 2px',
  },
  sectionTitle: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    fontWeight: 600,
    color: tokens.colorNeutralForeground1,
  },
  card: {
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow2,
    overflow: 'hidden',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 16px',
    boxShadow: `inset 0 -1px 0 ${tokens.colorNeutralStroke3}`,
  },
  rowClickable: {
    cursor: 'pointer',
    ':hover': { backgroundColor: tokens.colorNeutralBackground1Hover },
  },
  grow: { flex: '1 1 auto', minWidth: 0 },
  name: {
    fontSize: '14px',
    lineHeight: '20px',
    fontWeight: 500,
    color: tokens.colorNeutralForeground1,
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    minWidth: 0,
  },
  meta: {
    marginTop: '2px',
    fontSize: '12px',
    lineHeight: '16px',
    color: tokens.colorNeutralForeground3,
    wordBreak: 'break-word',
  },
  mono: { fontFamily: "'Cascadia Mono', Consolas, monospace" },
  empty: {
    padding: '30px 16px',
    textAlign: 'center',
    fontSize: '13px',
    color: tokens.colorNeutralForeground3,
  },
  note: {
    marginBottom: '10px',
    padding: '10px 14px',
    backgroundColor: tokens.colorNeutralBackground2,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusLarge,
    fontSize: '12.5px',
    lineHeight: '19px',
    color: tokens.colorNeutralForeground2,
  },
  noteSpaced: { marginTop: '12px' },
  code: {
    padding: '1px 5px',
    borderRadius: tokens.borderRadiusSmall,
    backgroundColor: tokens.colorNeutralBackground3,
    fontFamily: "'Cascadia Mono', Consolas, monospace",
    fontSize: '11.5px',
    color: tokens.colorNeutralForeground1,
  },
  tag: {
    display: 'inline-flex',
    alignItems: 'center',
    flexShrink: 0,
    padding: '1px 8px',
    borderRadius: tokens.borderRadiusCircular,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground3,
    fontSize: '11px',
    lineHeight: '16px',
    color: tokens.colorNeutralForeground2,
    whiteSpace: 'nowrap',
  },
  tagOk: {
    border: '1px solid transparent',
    backgroundColor: tokens.colorPaletteGreenBackground1,
    color: tokens.colorPaletteGreenForeground1,
  },
  tagNo: {
    border: '1px solid transparent',
    backgroundColor: tokens.colorPaletteRedBackground1,
    color: tokens.colorPaletteRedForeground1,
  },
  tagBrand: {
    border: '1px solid transparent',
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground1,
  },
  ico: {
    flex: '0 0 32px',
    width: '32px',
    height: '32px',
    borderRadius: tokens.borderRadiusMedium,
    display: 'grid',
    placeItems: 'center',
    color: '#fff',
    fontSize: '13px',
    fontWeight: 600,
    userSelect: 'none',
  },
  iconTile: {
    flex: '0 0 32px',
    width: '32px',
    height: '32px',
    borderRadius: tokens.borderRadiusMedium,
    display: 'grid',
    placeItems: 'center',
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground1,
  },
  iconTileNeutral: {
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground2,
  },
  kbd: {
    display: 'inline-block',
    minWidth: '22px',
    padding: '1px 7px',
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderBottomWidth: '2px',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground2,
    color: tokens.colorNeutralForeground1,
    fontFamily: "'Cascadia Mono', Consolas, monospace",
    fontSize: '11.5px',
    textAlign: 'center',
  },
  sep: { margin: '0 2px', color: tokens.colorNeutralForeground4 },
  footer: {
    marginTop: '14px',
    fontSize: '12px',
    lineHeight: '18px',
    color: tokens.colorNeutralForeground3,
  },
  actions: { display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px' },
  grid3: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: '86px 1fr',
    alignItems: 'center',
    gap: '10px 10px',
    padding: '14px 16px',
    '> label': { fontSize: '12.5px', color: tokens.colorNeutralForeground2 },
  },
});

export interface PageThemeProps {
  theme: import('@shared/types').Theme | null;
  onTheme?: (theme: import('@shared/types').Theme) => void;
}

export function PageRoot({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <div className={s.page}>{children}</div>;
}

export function Wrap({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <div className={s.wrap}>{children}</div>;
}

export function Crumb({ label }: { label: string }) {
  const s = useStyles();
  return (
    <div className={s.crumb}>
      <a className={s.crumbLink} href="skystar://settings/">
        <UiIcon icon="fluent:chevron-left-16-regular" width={12} height={12} />
        设置
      </a>
      <span>{label}</span>
    </div>
  );
}

export function PageHead({
  title,
  hint,
  children,
}: {
  title: ReactNode;
  hint?: ReactNode;
  children?: ReactNode;
}) {
  const s = useStyles();
  return (
    <div className={s.head}>
      <div className={s.headText}>
        <h1 className={s.title}>{title}</h1>
        {hint ? <p className={s.hint}>{hint}</p> : null}
      </div>
      {children ? <div className={s.headActions}>{children}</div> : null}
    </div>
  );
}

export function Section({
  title,
  count,
  children,
  className,
}: {
  title?: ReactNode;
  count?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const s = useStyles();
  return (
    <div className={mergeClasses(s.section, className)}>
      {title ? (
        <div className={s.sectionHead}>
          <h2 className={s.sectionTitle}>{title}</h2>
          {count !== undefined ? <Tag tone="brand">{count}</Tag> : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export function Card({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const s = useStyles();
  return (
    <div className={mergeClasses(s.card, className)} style={style}>
      {children}
    </div>
  );
}

export function Row({
  children,
  onClick,
  className,
  style,
}: {
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLDivElement>;
  className?: string;
  style?: CSSProperties;
}) {
  const s = useStyles();
  return (
    <div
      className={mergeClasses(s.row, onClick ? s.rowClickable : undefined, className)}
      onClick={onClick}
      style={style}
    >
      {children}
    </div>
  );
}

export function Grow({ children, className }: { children?: ReactNode; className?: string }) {
  const s = useStyles();
  return <div className={mergeClasses(s.grow, className)}>{children}</div>;
}

export function Name({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <div className={s.name}>{children}</div>;
}

export function Meta({
  children,
  className,
  mono,
}: {
  children: ReactNode;
  className?: string;
  mono?: boolean;
}) {
  const s = useStyles();
  return (
    <div className={mergeClasses(s.meta, mono ? s.mono : undefined, className)}>{children}</div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <div className={s.empty}>{children}</div>;
}

export function Note({ children, spaced }: { children: ReactNode; spaced?: boolean }) {
  const s = useStyles();
  return <div className={mergeClasses(s.note, spaced ? s.noteSpaced : undefined)}>{children}</div>;
}

export function Code({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <code className={s.code}>{children}</code>;
}

export function Tag({ children, tone }: { children: ReactNode; tone?: 'ok' | 'no' | 'brand' }) {
  const s = useStyles();
  return (
    <span
      className={mergeClasses(
        s.tag,
        tone === 'ok'
          ? s.tagOk
          : tone === 'no'
            ? s.tagNo
            : tone === 'brand'
              ? s.tagBrand
              : undefined,
      )}
    >
      {children}
    </span>
  );
}

export function LetterIco({ text, color }: { text: string; color?: string }) {
  const s = useStyles();
  return (
    <div className={s.ico} style={{ background: color || tokens.colorBrandBackground }}>
      {text}
    </div>
  );
}

export function IconTile({ icon, neutral }: { icon: string; neutral?: boolean }) {
  const s = useStyles();
  return (
    <div className={mergeClasses(s.iconTile, neutral ? s.iconTileNeutral : undefined)}>
      <UiIcon icon={icon} width={18} height={18} />
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <span className={s.kbd}>{children}</span>;
}

export function FooterHint({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <p className={mergeClasses(s.hint, s.footer)}>{children}</p>;
}

export function FormGrid({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <div className={s.formGrid}>{children}</div>;
}

export function Actions({ children, flush }: { children: ReactNode; flush?: boolean }) {
  const s = useStyles();
  return (
    <div className={s.actions} style={flush ? { padding: 0 } : undefined}>
      {children}
    </div>
  );
}

export function Grid3({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <div className={s.grid3}>{children}</div>;
}
