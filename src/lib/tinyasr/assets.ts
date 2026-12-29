import { MODEL_SOURCES } from "./models";

const CACHE = "booth-tinyasr-v1";

export function publicBase() {
  return `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/tinyasr`;
}

export async function gunzip(buf: ArrayBuffer) {
  const b = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (b[0] !== 0x1f || b[1] !== 0x8b) return buf;
  return new Response(
    new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}

async function cacheGet(key: string) {
  try {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(key);
    if (!hit) return null;
    return hit.arrayBuffer();
  } catch {
    return null;
  }
}

async function cachePut(key: string, buf: ArrayBuffer) {
  try {
    const cache = await caches.open(CACHE);
    await cache.put(key, new Response(buf, { headers: { "Content-Type": "application/octet-stream" } }));
  } catch {
    /* private mode */
  }
}

export async function fetchProgress(
  url: string,
  onProgress?: (got: number, total: number) => void,
) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status} ${r.statusText}`);
  const total = Number(r.headers.get("content-length")) || 0;
  if (!r.body || !onProgress) return r.arrayBuffer();
  const reader = r.body.getReader();
  const parts: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    onProgress(got, total || got);
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out.buffer;
}

export async function fetchModelFile(
  name: string,
  onProgress?: (got: number, total: number) => void,
) {
  const cached = await cacheGet(name);
  if (cached) return gunzip(cached);

  const local = `${publicBase()}/models/${name}`;
  try {
    const buf = await fetchProgress(local + ".gz", onProgress).catch(() =>
      fetchProgress(local, onProgress),
    );
    await cachePut(name, buf);
    return gunzip(buf);
  } catch {
    /* bundled support files are optional; language packs come from Hugging Face */
  }

  let last: Error | null = null;
  for (const base of MODEL_SOURCES) {
    for (const suffix of [".gz", ""]) {
      const url = `${base}/${name}${suffix}`;
      try {
        const buf = await fetchProgress(url, onProgress);
        await cachePut(name, buf);
        return gunzip(buf);
      } catch (err) {
        last = err instanceof Error ? err : new Error(String(err));
      }
    }
  }
  throw last || new Error(`Could not download ${name}`);
}

export async function pickWasm(kind: "tinyasr" | "tinyasr-mt") {
  const base = publicBase();
  try {
    const r = await fetch(`${base}/${kind}-relaxed.wasm`);
    if (r.ok) {
      const buf = await r.arrayBuffer();
      if (WebAssembly.validate(buf)) return buf;
    }
  } catch {
    /* fall through */
  }
  const r = await fetch(`${base}/${kind}.wasm`);
  if (!r.ok) throw new Error(`Missing ${kind}.wasm`);
  return r.arrayBuffer();
}
