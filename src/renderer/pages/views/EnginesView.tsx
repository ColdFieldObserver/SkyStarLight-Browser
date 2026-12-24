import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Input, Select, makeStyles } from '@fluentui/react-components';
import { apiGet, apiPost } from '@/api';
import { alertDialog, promptDialog } from '@/dialog';
import { letterOf } from '@/format';
import {
  Actions,
  Card,
  Code,
  Crumb,
  Empty,
  FormGrid,
  Grow,
  LetterIco,
  Meta,
  Name,
  Note,
  PageHead,
  PageRoot,
  Row,
  Section,
  Tag,
  Wrap,
} from '@/components/Page';
import type { Settings, Theme } from '@shared/types';

// ==== 搜索引擎：默认引擎、列表维护、新增 ====

const BASE_CN: Record<string, string> = {
  baidu: '百度',
  bing: 'Bing',
  google: 'Google',
  sogou: '搜狗',
};

const useStyles = makeStyles({
  defaultSelect: { minWidth: '140px' },
});

export default function EnginesView() {
  const s = useStyles();
  const [cn, setCn] = useState<Record<string, string>>(BASE_CN);
  // 删掉的引擎先记空串占位：保存时不会传给主进程，但合并默认表时能把内置项盖掉
  const [engines, setEngines] = useState<Record<string, string>>({});
  const [current, setCurrent] = useState('baidu');
  const [nId, setNId] = useState('');
  const [nName, setNName] = useState('');
  const [nTpl, setNTpl] = useState('');
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef<number | null>(null);

  const ids = useMemo(() => Object.keys(engines).filter((id) => !!engines[id]), [engines]);
  const nameOf = (id: string) => cn[id] || id;

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [theme, st] = await Promise.all([
          apiGet<Theme>('theme'),
          apiGet<Settings>('settings'),
        ]);
        if (!alive) return;
        const list: Record<string, string> = { ...theme.search.engines };
        setEngines(list);
        const cur = st.searchEngine || (theme.search && theme.search.engine) || 'baidu';
        setCurrent(list[cur] ? cur : Object.keys(list).find((k) => list[k]) || 'baidu');
      } catch {
        /* 读不到就用空表 */
      }
    })();
    return () => {
      alive = false;
      if (savedTimer.current !== null) window.clearTimeout(savedTimer.current);
    };
  }, []);

  const edit = async (id: string) => {
    const next = await promptDialog(nameOf(id) + ' 的搜索地址', engines[id], '修改搜索地址');
    if (!next) return;
    setEngines((cur) => ({ ...cur, [id]: String(next).trim() }));
  };

  const del = async (id: string) => {
    if (ids.length <= 1) {
      await alertDialog('至少留一个引擎');
      return;
    }
    setEngines((cur) => ({ ...cur, [id]: '' }));
    if (current === id) {
      const rest = ids.filter((x) => x !== id);
      setCurrent(rest[0] || 'baidu');
    }
  };

  const add = async () => {
    const id = nId
      .trim()
      .replace(/[^a-z0-9_-]/gi, '')
      .toLowerCase();
    const tpl = nTpl.trim();
    if (!id || !tpl) {
      await alertDialog('标识和地址都要填');
      return;
    }
    if (engines[id]) {
      await alertDialog('这个标识已经存在了');
      return;
    }
    setEngines((cur) => ({ ...cur, [id]: tpl }));
    setCn((cur) => ({ ...cur, [id]: nName.trim() || id }));
    setNId('');
    setNName('');
    setNTpl('');
  };

  const save = async () => {
    const clean: Record<string, string> = {};
    for (const k of Object.keys(engines)) if (engines[k]) clean[k] = engines[k];
    await apiPost('engines/set', { engines: clean });
    await apiPost('settings/set', { searchEngine: current });
    setSaved(true);
    if (savedTimer.current !== null) window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSaved(false), 1200);
  };

  return (
    <PageRoot>
      <Wrap>
        <Crumb label="搜索引擎" />
        <PageHead title="搜索引擎" hint="地址栏里输入的不是网址时，用默认引擎去搜">
          <Button appearance="primary" onClick={() => void save()}>
            {saved ? '已保存' : '保存'}
          </Button>
        </PageHead>

        <Section title="默认引擎">
          <Card>
            <Row>
              <Grow>
                <Name>地址栏搜索使用</Name>
                <Meta>也可以点下面列表里的「设为默认」</Meta>
              </Grow>
              <Select
                className={s.defaultSelect}
                size="small"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              >
                {ids.map((id) => (
                  <option key={id} value={id}>
                    {nameOf(id)}
                  </option>
                ))}
              </Select>
            </Row>
          </Card>
        </Section>

        <Section title="引擎列表" count={ids.length + ' 个'}>
          <Card>
            {!ids.length ? <Empty>一个引擎都没有，地址栏只能开网址</Empty> : null}
            {ids.map((id) => (
              <Row key={id}>
                <LetterIco text={letterOf(id)} />
                <Grow>
                  <Name>
                    {nameOf(id)}
                    {id === current ? <Tag tone="ok">默认</Tag> : null}
                  </Name>
                  <Meta>{engines[id]}</Meta>
                </Grow>
                <Button appearance="secondary" size="small" onClick={() => setCurrent(id)}>
                  设为默认
                </Button>
                <Button appearance="secondary" size="small" onClick={() => void edit(id)}>
                  改地址
                </Button>
                <Button appearance="subtle" size="small" onClick={() => void del(id)}>
                  删除
                </Button>
              </Row>
            ))}
          </Card>
          <Note spaced>
            模板里的 <b>%s</b> 会被替换成搜索词。比如 <Code>https://www.bing.com/search?q=%s</Code>
            。支持 <Code>{'{query}'}</Code> 写法但推荐用 %s。
          </Note>
        </Section>

        <Section title="添加引擎">
          <Card>
            <FormGrid>
              <label htmlFor="eng-id">标识</label>
              <Input
                id="eng-id"
                size="small"
                placeholder="英文小写，例如 duckduckgo"
                value={nId}
                onChange={(_e, d) => setNId(d.value)}
              />
              <label htmlFor="eng-name">名称</label>
              <Input
                id="eng-name"
                size="small"
                placeholder="显示名，例如 DuckDuckGo"
                value={nName}
                onChange={(_e, d) => setNName(d.value)}
              />
              <label htmlFor="eng-tpl">搜索地址</label>
              <Input
                id="eng-tpl"
                size="small"
                placeholder="https://duckduckgo.com/?q=%s"
                value={nTpl}
                onChange={(_e, d) => setNTpl(d.value)}
              />
            </FormGrid>
            <Actions>
              <Button appearance="primary" onClick={() => void add()}>
                添加
              </Button>
            </Actions>
          </Card>
        </Section>
      </Wrap>
    </PageRoot>
  );
}
