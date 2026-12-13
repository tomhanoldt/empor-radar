// Small typed fetch helpers (Bun/Node have a global fetch).

/** Shared GET: sets the User-Agent, throws on non-2xx. */
async function request(url: string, ua: string, headers: Record<string, string> = {}): Promise<Response> {
  const res = await fetch(url, { headers: { "User-Agent": ua, ...headers } });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return res;
}

export async function getJson<T>(url: string, ua: string): Promise<T> {
  return (await request(url, ua).then((r) => r.json())) as T;
}

export function getText(url: string, ua: string, headers: Record<string, string> = {}): Promise<string> {
  return request(url, ua, headers).then((r) => r.text());
}

export async function getBytes(url: string, ua: string): Promise<Uint8Array> {
  const res = await request(url, ua);
  return new Uint8Array(await res.arrayBuffer());
}

export const sleep = (seconds: number): Promise<void> =>
  new Promise((r) => setTimeout(r, seconds * 1000));
