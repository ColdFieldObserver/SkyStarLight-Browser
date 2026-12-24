import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Input, makeStyles, tokens } from '@fluentui/react-components';
import { UiIcon } from '@/icons/UiIcon';
import { apiGet, apiPost } from '@/api';
import {
  Card,
  Empty,
  Grow,
  IconTile,
  Meta,
  Name,
  PageHead,
  PageRoot,
  Row,
  Wrap,
} from '@/components/Page';
import { fmtDay, fmtTime } from '@/format';
import type { HistoryItem } from '@shared/types';

// ==== 历史记录：按天分组 + 关键词过滤 ====

const useStyles = makeStyles({
  toolbar: { marginBottom: '12px' },
  search: { width: '280px' },
  day: {
    margin: '16px 0 8px 4px',
    fontSize: '12px',
    lineHeight: '16px',
    fontWeight: 600,
    color: tokens.colorNeutralForeground2,
  },
  time: {
    flexShrink: 0,
    fontSize: '12px',
    color: tokens.colorNeutralForeground3,
    fontVariantNumeric: 'tabular-nums',
  },
});

interface DayGroup {
  day: string;
  items: HistoryItem[];
}

export default function HistoryView() {
  const s = useStyles();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [kw, setKw] = useState('');
  const timer = useRef<number | null>(null);

  const load = async (query: string) => {
    const q = query.trim();
    const data = await apiGet<{ items: HistoryItem[]; total: number }>(
      'history?limit=300' + (q ? '&q=' + encodeURIComponent(q) : ''),
    );
    setItems(data.items || []);
    setTotal(data.total || 0);
  };

  useEffect(() => {
    void load('');
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const onKwChange = (value: string) => {
    setKw(value);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void load(value), 180);
  };

  const groups = useMemo<DayGroup[]>(() => {
    const out: DayGroup[] = [];
    for (const it of items) {
      const d = fmtDay(it.time);
      const last = out[out.length - 1];
      if (last && last.day === d) last.items.push(it);
      else out.push({ day: d, items: [it] });
    }
    return out;
  }, [items]);

  const hint =
    '共 ' + total + ' 条' + (items.length !== total ? '（显示 ' + items.length + ' 条）' : '');

  const clearAll = async () => {
    await apiPost('history/clear', {});
    await load(kw);
  };

  return (
    <PageRoot>
      <Wrap>
        <PageHead title="历史记录" hint={hint}>
          <Button appearance="secondary" onClick={() => void clearAll()}>
            清空
          </Button>
        </PageHead>

        <div className={s.toolbar}>
          <Input
            className={s.search}
            size="small"
            placeholder="搜历史记录"
            autoComplete="off"
            value={kw}
            onChange={(_e, d) => onKwChange(d.value)}
            contentBefore={<UiIcon icon="fluent:search-16-regular" width={14} height={14} />}
          />
        </div>

        {!items.length ? (
          <Card>
            <Empty>还没逛过什么地方</Empty>
          </Card>
        ) : null}

        {groups.map((g) => (
          <div key={g.day}>
            <div className={s.day}>{g.day}</div>
            <Card>
              {g.items.map((it) => (
                <Row key={it.id} onClick={() => (location.href = it.url)}>
                  <IconTile icon="fluent:history-16-regular" neutral />
                  <Grow>
                    <Name>{it.title || it.url}</Name>
                    <Meta>{it.url}</Meta>
                  </Grow>
                  <div className={s.time}>{fmtTime(it.time)}</div>
                </Row>
              ))}
            </Card>
          </div>
        ))}
      </Wrap>
    </PageRoot>
  );
}
