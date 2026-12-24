import { useEffect, useState } from 'react';
import { makeStyles, tokens } from '@fluentui/react-components';
import { apiGet } from '@/api';
import {
  Card,
  Crumb,
  Empty,
  Grow,
  Kbd,
  PageHead,
  PageRoot,
  Row,
  Section,
  Wrap,
} from '@/components/Page';
import type { ShortcutGroup } from '@shared/types';

// ==== 快捷键一览：只读展示 ====

const useStyles = makeStyles({
  keys: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '4px',
  },
  sep: { opacity: 0.4, fontSize: '12px', color: tokens.colorNeutralForeground3 },
});

function kbdGroups(keys: string): string[][] {
  // 一个格子里可能写了两个备选键位，用 / 隔开，分别渲染
  return String(keys || '')
    .split(/\s+\/\s+/)
    .map((alt) =>
      alt
        .split('+')
        .map((k) => k.trim())
        .filter(Boolean),
    );
}

export default function ShortcutsView() {
  const s = useStyles();
  const [items, setItems] = useState<ShortcutGroup[]>([]);

  useEffect(() => {
    apiGet<{ items: ShortcutGroup[] }>('shortcuts')
      .then((res) => setItems(res.items || []))
      .catch(() => setItems([]));
  }, []);

  return (
    <PageRoot>
      <Wrap>
        <Crumb label="快捷键" />
        <PageHead title="快捷键" hint="目前是固定的，改键位要改 src/main/shortcuts.ts" />

        {!items.length ? (
          <Card>
            <Empty>没有读到快捷键表</Empty>
          </Card>
        ) : null}

        {items.map((group) => (
          <Section key={group.group} title={group.group}>
            <Card>
              {group.items.map((it) => (
                <Row key={it[0] + it[1]}>
                  <Grow>{it[1]}</Grow>
                  <span className={s.keys}>
                    {kbdGroups(it[0]).map((alt, ai) => (
                      <span key={ai} className={s.keys}>
                        {ai > 0 ? <span className={s.sep}>/</span> : null}
                        {alt.map((k, ki) => (
                          <span key={ki} className={s.keys}>
                            {ki > 0 ? <span className={s.sep}>+</span> : null}
                            <Kbd>{k}</Kbd>
                          </span>
                        ))}
                      </span>
                    ))}
                  </span>
                </Row>
              ))}
            </Card>
          </Section>
        ))}
      </Wrap>
    </PageRoot>
  );
}
