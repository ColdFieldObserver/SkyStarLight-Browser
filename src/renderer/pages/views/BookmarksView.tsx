import { useEffect, useState } from 'react';
import { Button, makeStyles, tokens } from '@fluentui/react-components';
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
import type { Bookmark } from '@shared/types';

// ==== 书签管理：列表 + 删除 ====

const useStyles = makeStyles({
  favicon: {
    flex: '0 0 32px',
    width: '32px',
    height: '32px',
    padding: '6px',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground3,
    objectFit: 'contain',
  },
});

export default function BookmarksView() {
  const s = useStyles();
  const [items, setItems] = useState<Bookmark[]>([]);

  const load = async () => {
    try {
      setItems((await apiGet<Bookmark[]>('bookmarks')) || []);
    } catch {
      setItems([]);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const del = async (id: string) => {
    await apiPost('bookmarks/remove', { id });
    await load();
  };

  return (
    <PageRoot>
      <Wrap>
        <PageHead title="书签" hint={'共 ' + items.length + ' 个'}>
          <Button appearance="primary" onClick={() => (location.href = 'starfield://newtab/')}>
            打开新标签页
          </Button>
        </PageHead>

        {!items.length ? (
          <Card>
            <Empty>书签还空着，按 Ctrl+D 收一个</Empty>
          </Card>
        ) : (
          <Card>
            {items.map((b) => (
              <Row key={b.id} onClick={() => (location.href = b.url)}>
                {b.favicon ? (
                  <img className={s.favicon} src={b.favicon} alt="" />
                ) : (
                  <IconTile icon="fluent:bookmark-16-regular" neutral />
                )}
                <Grow>
                  <Name>{b.title || b.url}</Name>
                  <Meta>{b.url}</Meta>
                </Grow>
                <Button
                  appearance="subtle"
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    void del(b.id);
                  }}
                >
                  删除
                </Button>
              </Row>
            ))}
          </Card>
        )}
      </Wrap>
    </PageRoot>
  );
}
