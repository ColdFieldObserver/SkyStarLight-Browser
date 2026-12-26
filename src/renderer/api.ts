// 渲染层访问内部接口：内部页走 starfield://<page>/api/*，与 preload 无关

export async function apiGet<T = unknown>(path: string): Promise<T> {
  const res = await fetch('/api/' + path);
  return (await res.json()) as T;
}

export async function apiPost<T = unknown>(
  path: string,
  body: Record<string, unknown> = {},
): Promise<T> {
  const res = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  return (await res.json()) as T;
}
