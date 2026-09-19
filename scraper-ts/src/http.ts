// Kleine typisierte fetch-Helfer (Bun/Node haben global fetch).

export async function getJson<T>(url: string, ua: string): Promise<T> {
  const res = await fetch(url, { headers: { "User-Agent": ua } });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return (await res.json()) as T;
}

export async function getText(
  url: string,
  ua: string,
  headers: Record<string, string> = {},
): Promise<string> {
  const res = await fetch(url, { headers: { "User-Agent": ua, ...headers } });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return res.text();
}

export async function getBytes(url: string, ua: string): Promise<Uint8Array> {
  const res = await fetch(url, { headers: { "User-Agent": ua } });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

export const sleep = (seconds: number): Promise<void> =>
  new Promise((r) => setTimeout(r, seconds * 1000));
