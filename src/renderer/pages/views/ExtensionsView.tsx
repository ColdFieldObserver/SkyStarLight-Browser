import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Input,
  Spinner,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components';
import { UiIcon } from '@/icons/UiIcon';
import { apiGet, apiPost } from '@/api';
import {
  Card,
  Empty,
  FooterHint,
  Grow,
  IconTile,
  Meta,
  Name,
  PageHead,
  PageRoot,
  Row,
  Section,
  Wrap,
} from '@/components/Page';
import type { ExtensionInfo } from '@shared/types';

// ==== 扩展程序：列表、商店入口、ID 安装、拖入 crx/zip ====

interface InstallResult {
  ok?: boolean;
  name?: string;
  version?: string;
  from?: string;
  canceled?: boolean;
  error?: string;
}

type StatusKind = '' | 'ok' | 'err';

const useStyles = makeStyles({
  storeRow: { display: 'flex', gap: '10px', padding: '12px 16px 0', flexWrap: 'wrap' },
  idRow: { display: 'flex', gap: '8px', padding: '10px 16px 16px' },
  idInput: { flex: '1 1 auto', minWidth: 0 },
  drop: {
    margin: '0 16px 10px',
    padding: '18px',
    border: `2px dashed ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusXLarge,
    textAlign: 'center',
    fontSize: '13px',
    color: tokens.colorNeutralForeground3,
    transitionProperty: 'border-color, background-color, color',
    transitionDuration: '150ms',
  },
  dropOver: {
    border: `2px dashed ${tokens.colorBrandStroke1}`,
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorNeutralForeground1,
  },
  status: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    margin: '0 16px 14px',
    minHeight: '18px',
    fontSize: '13px',
    lineHeight: '18px',
    color: tokens.colorNeutralForeground3,
    whiteSpace: 'pre-wrap',
  },
  statusOk: { color: tokens.colorPaletteGreenForeground1 },
  statusErr: { color: tokens.colorPaletteRedForeground1 },
  statusIcon: { display: 'inline-flex', alignItems: 'center' },
  footer: { marginTop: '14px' },
});

export default function ExtensionsView() {
  const s = useStyles();
  const [items, setItems] = useState<ExtensionInfo[]>([]);
  const [dir, setDir] = useState('-');
  const [storeInput, setStoreInput] = useState('');
  const [statusText, setStatusText] = useState('');
  const [statusKind, setStatusKind] = useState<StatusKind>('');
  const [dropOver, setDropOver] = useState(false);
  const [stores, setStores] = useState({
    chrome: 'https://chromewebstore.google.com/',
    edge: 'https://microsoftedge.microsoft.com/addons/Microsoft-Extensions-Home',
  });

  const say = useCallback((text: string, kind: StatusKind = '') => {
    setStatusText(text || '');
    setStatusKind(kind);
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await apiGet<{ items: ExtensionInfo[]; dir: string }>('extensions');
      setItems(data.items || []);
      setDir(data.dir || '-');
    } catch {
      /* 读不到就保留旧列表 */
    }
  }, []);

  const report = useCallback(
    async (res: InstallResult, who: string) => {
      if (res && res.ok) {
        say(
          '装好了：' +
            (res.name || '') +
            ' v' +
            (res.version || '') +
            (res.from ? '（来自 ' + res.from + '）' : ''),
          'ok',
        );
        await load();
      } else if (res && res.canceled) {
        say('');
      } else {
        say('没装上：' + ((res && res.error) || who || '未知原因'), 'err');
      }
    },
    [load, say],
  );

  const uninstall = async (id: string) => {
    await apiPost('extensions/remove', { id });
    await load();
  };

  const installFile = async () => {
    const res = await apiPost<InstallResult>('extensions/installFile', {});
    await report(res, '安装失败');
  };

  const installId = async () => {
    const input = storeInput.trim();
    if (!input) {
      say('先贴个链接或者 ID', 'err');
      return;
    }
    say('正在从商店拉取…');
    const res = await apiPost<InstallResult>('extensions/installId', { input });
    await report(res, '拉取失败');
  };

  useEffect(() => {
    void load();
    apiGet<{ chrome?: string; edge?: string }>('extensions/stores')
      .then((res) => {
        if (res && (res.chrome || res.edge)) {
          setStores((cur) => ({
            chrome: res.chrome || cur.chrome,
            edge: res.edge || cur.edge,
          }));
        }
      })
      .catch(() => undefined);
  }, [load]);

  // 整页都是拖放区：把 .crx / .zip 拖进来直接装
  useEffect(() => {
    const okExt = /\.(crx|zip)$/i;
    const stop = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const onDragEnter = (e: Event) => {
      stop(e);
      setDropOver(true);
    };
    const onDragOver = (e: Event) => {
      stop(e);
      setDropOver(true);
    };
    const onDragLeave = (e: Event) => {
      stop(e);
      setDropOver(false);
    };
    const onDrop = (e: Event) => {
      stop(e);
      setDropOver(false);
      const de = e as DragEvent;
      const f = de.dataTransfer && de.dataTransfer.files && de.dataTransfer.files[0];
      if (!f) return;
      if (!okExt.test(f.name)) {
        say('只认 .crx 和 .zip，这个是 ' + f.name, 'err');
        return;
      }
      say('正在解析 ' + f.name + ' …');
      const reader = new FileReader();
      reader.onload = async () => {
        const res = await apiPost<InstallResult>('extensions/installData', {
          name: f.name,
          data: String(reader.result),
        });
        await report(res, '安装失败');
      };
      reader.onerror = () => say('读文件失败', 'err');
      reader.readAsDataURL(f);
    };
    document.addEventListener('dragenter', onDragEnter);
    document.addEventListener('dragover', onDragOver);
    document.addEventListener('dragleave', onDragLeave);
    document.addEventListener('drop', onDrop);
    return () => {
      document.removeEventListener('dragenter', onDragEnter);
      document.removeEventListener('dragover', onDragOver);
      document.removeEventListener('dragleave', onDragLeave);
      document.removeEventListener('drop', onDrop);
    };
  }, [report, say]);

  return (
    <PageRoot>
      <Wrap>
        <PageHead title="扩展程序" hint="支持 crx / zip / 已解压目录，也能按商店链接直接装">
          <Button appearance="primary" onClick={() => void installFile()}>
            选择安装包
          </Button>
        </PageHead>

        {!items.length ? (
          <Card>
            <Empty>还没有装扩展</Empty>
          </Card>
        ) : (
          <Card>
            {items.map((e) => (
              <Row key={e.id}>
                <IconTile icon="fluent:puzzle-cube-16-regular" neutral />
                <Grow>
                  <Name>{e.name}</Name>
                  <Meta>
                    v{e.version} · {e.id}
                  </Meta>
                </Grow>
                <Button appearance="subtle" size="small" onClick={() => void uninstall(e.id)}>
                  卸载
                </Button>
              </Row>
            ))}
          </Card>
        )}

        <Section title="扩展商店">
          <Card>
            <div className={s.storeRow}>
              <Button
                appearance="secondary"
                icon={<UiIcon icon="fluent:apps-20-regular" width={18} height={18} />}
                onClick={() => (location.href = stores.chrome)}
              >
                Chrome 应用商店
              </Button>
              <Button
                appearance="secondary"
                icon={<UiIcon icon="fluent:puzzle-cube-20-regular" width={18} height={18} />}
                onClick={() => (location.href = stores.edge)}
              >
                Edge 加载项
              </Button>
            </div>
            <div className={s.idRow}>
              <Input
                className={s.idInput}
                size="small"
                placeholder="粘贴商店详情页链接或 32 位扩展 ID"
                spellCheck={false}
                value={storeInput}
                onChange={(_e, d) => setStoreInput(d.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void installId();
                }}
              />
              <Button appearance="secondary" size="small" onClick={() => void installId()}>
                安装
              </Button>
            </div>
            <div className={mergeClasses(s.drop, dropOver ? s.dropOver : undefined)}>
              把 .crx / .zip 拖到这里安装
            </div>
            <div
              className={mergeClasses(
                s.status,
                statusKind === 'ok' ? s.statusOk : statusKind === 'err' ? s.statusErr : undefined,
              )}
            >
              {statusText ? (
                statusKind === '' ? (
                  <Spinner size="extra-tiny" />
                ) : (
                  <span className={s.statusIcon}>
                    <UiIcon
                      icon={
                        statusKind === 'ok'
                          ? 'fluent:checkmark-circle-16-regular'
                          : 'fluent:error-circle-16-regular'
                      }
                      width={14}
                      height={14}
                    />
                  </span>
                )
              ) : null}
              {statusText ? <span>{statusText}</span> : null}
            </div>
          </Card>
        </Section>

        <Section title="扩展目录">
          <Card>
            <Row>
              <Grow>
                <Name>{dir}</Name>
                <Meta>解压好的扩展文件夹放进这里，重启后自动加载</Meta>
              </Grow>
              <Button
                appearance="secondary"
                onClick={() => void apiPost('window/openFolder', { path: dir })}
              >
                打开
              </Button>
            </Row>
          </Card>
        </Section>

        <FooterHint>
          商店自带的「添加至 Chrome / 获取」按钮依赖 Chromium
          的安装通道，套壳浏览器里点不动，所以用上面的 ID / 拖包方式装。MV2 扩展基本可用，MV3
          部分可用。
        </FooterHint>
      </Wrap>
    </PageRoot>
  );
}
