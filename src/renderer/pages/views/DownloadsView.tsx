import { useEffect, useRef, useState } from 'react';
import { Button, ProgressBar, makeStyles, tokens } from '@fluentui/react-components';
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
import { fmtSize } from '@/format';
import type { DownloadRecord } from '@shared/types';

// ==== 下载内容：每秒轮询一次进度 ====

const useStyles = makeStyles({
  bar: { marginTop: '6px' },
  state: {
    color: tokens.colorNeutralForeground3,
  },
});

function label(state: string): string {
  if (state === 'completed') return '已完成';
  if (state === 'cancelled') return '已取消';
  if (state === 'interrupted') return '已中断';
  return '下载中';
}

function pct(d: DownloadRecord): number {
  return d.total ? Math.min(100, Math.round((d.received / d.total) * 100)) : 0;
}

export default function DownloadsView() {
  const s = useStyles();
  const [items, setItems] = useState<DownloadRecord[]>([]);
  const timer = useRef<number | null>(null);

  const load = async () => {
    try {
      setItems((await apiGet<DownloadRecord[]>('downloads')) || []);
    } catch {
      /* 轮询失败先保留旧列表 */
    }
  };

  useEffect(() => {
    void load();
    timer.current = window.setInterval(() => void load(), 1000);
    return () => {
      if (timer.current !== null) window.clearInterval(timer.current);
    };
  }, []);

  const open = (id: string) => void apiPost('downloads/open', { id });
  const show = (id: string) => void apiPost('downloads/show', { id });
  const del = async (id: string) => {
    await apiPost('downloads/remove', { id });
    await load();
  };
  const clearFinished = async () => {
    await apiPost('downloads/clear', {});
    await load();
  };

  return (
    <PageRoot>
      <Wrap>
        <PageHead title="下载内容" hint={'共 ' + items.length + ' 项'}>
          <Button appearance="secondary" onClick={() => void clearFinished()}>
            清掉已完成
          </Button>
        </PageHead>

        {!items.length ? (
          <Card>
            <Empty>还没有下载过东西</Empty>
          </Card>
        ) : (
          <Card>
            {items.map((d) => (
              <Row key={d.id}>
                <IconTile icon="fluent:arrow-download-16-regular" neutral />
                <Grow>
                  <Name>{d.filename}</Name>
                  <Meta>
                    <span className={s.state}>{label(d.state)}</span> · {fmtSize(d.received)}
                    {d.total ? ' / ' + fmtSize(d.total) : ''}
                    {d.savePath ? ' · ' + d.savePath : ''}
                  </Meta>
                  {d.state === 'progressing' ? (
                    <ProgressBar className={s.bar} value={pct(d) / 100} thickness="medium" />
                  ) : null}
                </Grow>
                {d.state === 'completed' ? (
                  <>
                    <Button appearance="secondary" size="small" onClick={() => open(d.id)}>
                      打开
                    </Button>
                    <Button appearance="subtle" size="small" onClick={() => show(d.id)}>
                      定位
                    </Button>
                  </>
                ) : null}
                <Button appearance="subtle" size="small" onClick={() => void del(d.id)}>
                  移除
                </Button>
              </Row>
            ))}
          </Card>
        )}
      </Wrap>
    </PageRoot>
  );
}
