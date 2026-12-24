import { useCallback, useEffect, useState } from 'react';
import { Button, Input, makeStyles, tokens } from '@fluentui/react-components';
import { UiIcon } from '@/icons/UiIcon';
import { apiGet, apiPost } from '@/api';
import { alertDialog, confirmDialog, promptDialog } from '@/dialog';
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
  Wrap,
} from '@/components/Page';
import type { VaultEntry, VaultStatus } from '@shared/types';

// ==== 密码库：创建 / 解锁 / 条目列表 / 编辑表单 ====

type Mode = 'create' | 'unlock' | 'list';

const useStyles = makeStyles({
  lockBig: {
    flex: '0 0 44px',
    width: '44px',
    height: '44px',
    display: 'grid',
    placeItems: 'center',
    borderRadius: tokens.borderRadiusXLarge,
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground1,
  },
  lockpad: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    padding: '22px 18px',
  },
  masterField: { width: '200px' },
  unlockField: { width: '220px' },
  mask: {
    flexShrink: 0,
    color: tokens.colorNeutralForeground3,
    fontFamily: "'Cascadia Mono', Consolas, monospace",
    letterSpacing: '2px',
  },
  actions: { padding: '4px 0 0' },
});

export default function PasswordsView() {
  const s = useStyles();
  const [mode, setMode] = useState<Mode>('create');
  const [unlockMeta, setUnlockMeta] = useState('');
  const [items, setItems] = useState<VaultEntry[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formVisible, setFormVisible] = useState(false);
  const [newMaster, setNewMaster] = useState('');
  const [newMaster2, setNewMaster2] = useState('');
  const [master, setMaster] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, string | undefined>>({});
  const [form, setForm] = useState({ site: '', url: '', user: '', pass: '', note: '' });

  const renderList = useCallback(async () => {
    const res = await apiGet<{ items: VaultEntry[] }>('vault/list');
    setItems(res.items || []);
  }, []);

  const boot = useCallback(async () => {
    const st = await apiGet<VaultStatus>('vault/status');
    if (!st.exists) {
      setMode('create');
      return;
    }
    if (!st.unlocked) {
      setUnlockMeta(st.encrypted ? '已用系统凭据保护（' + st.count + ' 条）' : '未启用系统加密');
      setMode('unlock');
      return;
    }
    setMode('list');
    await renderList();
  }, [renderList]);

  useEffect(() => {
    void boot();
  }, [boot]);

  const patchForm = (p: Partial<typeof form>) => setForm((cur) => ({ ...cur, ...p }));

  const createVault = async () => {
    if (newMaster !== newMaster2) {
      await alertDialog('两次输入不一致');
      return;
    }
    const res = await apiPost<{ ok: boolean; error?: string }>('vault/create', {
      master: newMaster,
    });
    if (!res.ok) {
      await alertDialog(res.error || '创建失败');
      return;
    }
    await apiPost('vault/unlock', { master: newMaster });
    setNewMaster('');
    setNewMaster2('');
    await boot();
  };

  const unlockVault = async () => {
    const res = await apiPost<{ ok: boolean; error?: string }>('vault/unlock', {
      master,
    });
    if (!res.ok) {
      await alertDialog(res.error || '解锁失败');
      return;
    }
    setMaster('');
    await boot();
  };

  const lockVault = async () => {
    await apiPost('vault/lock', {});
    setFormVisible(false);
    await boot();
  };

  const copyPass = async (it: VaultEntry) => {
    await apiPost('vault/reveal', { id: it.id, copy: true });
    setCopiedId(it.id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === it.id ? null : cur));
    }, 1000);
  };

  const peek = async (it: VaultEntry) => {
    if (revealed[it.id] !== undefined) {
      setRevealed((cur) => ({ ...cur, [it.id]: undefined }));
      return;
    }
    const res = await apiPost<{ pass?: string }>('vault/reveal', { id: it.id });
    setRevealed((cur) => ({ ...cur, [it.id]: res.pass || '(空)' }));
  };

  const openForm = (it?: VaultEntry) => {
    setEditingId(it ? it.id : null);
    setForm({
      site: it ? it.site || '' : '',
      url: it ? it.url || '' : '',
      user: it ? it.user || '' : '',
      pass: '',
      note: it ? it.note || '' : '',
    });
    setFormVisible(true);
  };

  const saveForm = async () => {
    const res = await apiPost<{ ok: boolean; error?: string }>('vault/save', {
      id: editingId,
      site: form.site,
      url: form.url,
      user: form.user,
      pass: form.pass,
      note: form.note,
    });
    if (!res.ok) {
      await alertDialog(res.error || '保存失败');
      return;
    }
    setFormVisible(false);
    await renderList();
  };

  const del = async (it: VaultEntry) => {
    await apiPost('vault/remove', { id: it.id });
    await renderList();
  };

  const changeMaster = async () => {
    const old = await promptDialog('当前主密码', '', '修改主密码');
    if (old === null) return;
    const next = await promptDialog('新主密码（至少 6 位）', '', '修改主密码');
    if (!next) return;
    const res = await apiPost<{ ok: boolean; error?: string }>('vault/master', { old, next });
    if (!res.ok) {
      await alertDialog(res.error || '修改失败');
      return;
    }
    await alertDialog('主密码已经改好了');
  };

  const destroyVault = async () => {
    const ok = await confirmDialog('确定销毁密码库？所有条目都会消失，不可恢复。', '销毁密码库');
    if (!ok) return;
    const st = await apiGet<VaultStatus>('vault/status');
    if (st.unlocked) await apiPost('vault/lock', {});
    await apiPost('privacy/clear', { kinds: ['vault'] });
    await boot();
  };

  return (
    <PageRoot>
      <Wrap>
        <Crumb label="密码库" />
        <PageHead title="密码库" hint="本地加密，主密码不上传，忘了就真的打不开">
          {mode === 'list' ? (
            <>
              <Button appearance="secondary" onClick={() => void lockVault()}>
                锁定
              </Button>
              <Button appearance="primary" onClick={() => openForm()}>
                新增条目
              </Button>
            </>
          ) : null}
        </PageHead>

        <Note>
          主密码经 PBKDF2-SHA256（15 万次）派生出密钥，每条记录用 AES-256-GCM 加密后写进
          <Code>vault.bin</Code>
          ，文件外面再套一层系统凭据加密（Windows 上是 DPAPI），是这台电脑上的这个用户才能解开。
          <b>忘记主密码 = 数据无法恢复</b>，这是零知识方案的代价。
        </Note>

        {mode === 'create' ? (
          <Section title="第一次使用">
            <Card>
              <div className={s.lockpad}>
                <span className={s.lockBig}>
                  <UiIcon icon="fluent:password-24-regular" width={24} height={24} />
                </span>
                <Grow>
                  <Name>给密码库设一个主密码</Name>
                  <Meta>至少 6 位，建议长一点</Meta>
                </Grow>
                <Input
                  className={s.masterField}
                  type="password"
                  placeholder="主密码"
                  value={newMaster}
                  onChange={(_e, d) => setNewMaster(d.value)}
                />
                <Input
                  className={s.masterField}
                  type="password"
                  placeholder="再输一次"
                  value={newMaster2}
                  onChange={(_e, d) => setNewMaster2(d.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void createVault();
                  }}
                />
                <Button appearance="primary" onClick={() => void createVault()}>
                  创建
                </Button>
              </div>
            </Card>
          </Section>
        ) : null}

        {mode === 'unlock' ? (
          <Section title="已上锁">
            <Card>
              <div className={s.lockpad}>
                <span className={s.lockBig}>
                  <UiIcon icon="fluent:lock-closed-24-regular" width={24} height={24} />
                </span>
                <Grow>
                  <Name>输入主密码解锁</Name>
                  <Meta>{unlockMeta}</Meta>
                </Grow>
                <Input
                  className={s.unlockField}
                  type="password"
                  placeholder="主密码"
                  value={master}
                  onChange={(_e, d) => setMaster(d.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void unlockVault();
                  }}
                />
                <Button appearance="primary" onClick={() => void unlockVault()}>
                  解锁
                </Button>
              </div>
            </Card>
          </Section>
        ) : null}

        {mode === 'list' ? (
          <Section title="条目" count={items.length + ' 条'}>
            <Card>
              {!items.length ? <Empty>还没有条目，点右上角「新增条目」</Empty> : null}
              {items.map((it) => (
                <Row key={it.id}>
                  <LetterIco text={letterOf(it.site)} />
                  <Grow>
                    <Name>{it.site}</Name>
                    <Meta>
                      {it.user || '没有账号'}
                      {it.url ? ' · ' + it.url : ''}
                    </Meta>
                  </Grow>
                  <span className={s.mask}>{revealed[it.id] ?? '••••••'}</span>
                  <Button appearance="secondary" size="small" onClick={() => void copyPass(it)}>
                    {copiedId === it.id ? '已复制' : '复制'}
                  </Button>
                  <Button appearance="secondary" size="small" onClick={() => void peek(it)}>
                    查看
                  </Button>
                  <Button appearance="secondary" size="small" onClick={() => openForm(it)}>
                    编辑
                  </Button>
                  <Button appearance="subtle" size="small" onClick={() => void del(it)}>
                    删除
                  </Button>
                </Row>
              ))}
            </Card>
          </Section>
        ) : null}

        {formVisible && mode === 'list' ? (
          <Section title={editingId ? '编辑条目' : '新增条目'}>
            <Card>
              <FormGrid>
                <label htmlFor="pw-site">站点</label>
                <Input
                  id="pw-site"
                  size="small"
                  placeholder="例如 淘宝"
                  value={form.site}
                  onChange={(_e, d) => patchForm({ site: d.value })}
                />
                <label htmlFor="pw-url">网址</label>
                <Input
                  id="pw-url"
                  size="small"
                  placeholder="https://www.taobao.com"
                  value={form.url}
                  onChange={(_e, d) => patchForm({ url: d.value })}
                />
                <label htmlFor="pw-user">账号</label>
                <Input
                  id="pw-user"
                  size="small"
                  placeholder="手机号 / 邮箱 / 用户名"
                  value={form.user}
                  onChange={(_e, d) => patchForm({ user: d.value })}
                />
                <label htmlFor="pw-pass">密码</label>
                <Input
                  id="pw-pass"
                  size="small"
                  type="password"
                  placeholder={editingId ? '留空表示不改' : '密码'}
                  value={form.pass}
                  onChange={(_e, d) => patchForm({ pass: d.value })}
                />
                <label htmlFor="pw-note">备注</label>
                <Input
                  id="pw-note"
                  size="small"
                  placeholder="可选"
                  value={form.note}
                  onChange={(_e, d) => patchForm({ note: d.value })}
                />
              </FormGrid>
              <Actions>
                <Button appearance="subtle" onClick={() => setFormVisible(false)}>
                  取消
                </Button>
                <Button appearance="primary" onClick={() => void saveForm()}>
                  保存
                </Button>
              </Actions>
            </Card>
          </Section>
        ) : null}

        <Section title="维护">
          <Card>
            <Row>
              <Grow>
                <Name>修改主密码</Name>
                <Meta>会用新主密码重新加密整个库</Meta>
              </Grow>
              {mode === 'list' ? (
                <Button appearance="secondary" onClick={() => void changeMaster()}>
                  修改
                </Button>
              ) : null}
            </Row>
            <Row>
              <Grow>
                <Name>销毁密码库</Name>
                <Meta>删掉 vault.bin，不可恢复</Meta>
              </Grow>
              <Button appearance="secondary" onClick={() => void destroyVault()}>
                销毁
              </Button>
            </Row>
          </Card>
        </Section>
      </Wrap>
    </PageRoot>
  );
}
