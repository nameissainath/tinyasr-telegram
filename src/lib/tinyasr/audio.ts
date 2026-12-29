import { publicBase } from "./assets";
import type { AsrWord } from "./types";

export type MicHandle = {
  stream: MediaStream;
  ctx: AudioContext;
};

export async function openMic(
  raw: boolean,
  onChunk: (pcm: Float32Array) => void,
): Promise<MicHandle> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: raw
      ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      : true,
  });
  const ctx = new AudioContext();
  await ctx.audioWorklet.addModule(`${publicBase()}/worklet.js`);
  const src = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, "tinyasr-resample");
  node.port.onmessage = (ev: MessageEvent<Float32Array>) => onChunk(ev.data);
  src.connect(node);
  if (ctx.state === "suspended") await ctx.resume();
  return { stream, ctx };
}

export function closeMic(mic: MicHandle) {
  mic.stream.getTracks().forEach((t) => t.stop());
  void mic.ctx.close();
}

export function wavBlob(chunks: Float32Array[]) {
  const n = chunks.reduce((a, c) => a + c.length, 0);
  const b = new DataView(new ArrayBuffer(44 + 2 * n));
  const str = (o: number, t: string) =>
    [...t].forEach((ch, i) => b.setUint8(o + i, ch.charCodeAt(0)));
  str(0, "RIFF");
  b.setUint32(4, 36 + 2 * n, true);
  str(8, "WAVEfmt ");
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true);
  b.setUint16(22, 1, true);
  b.setUint32(24, 16000, true);
  b.setUint32(28, 32000, true);
  b.setUint16(32, 2, true);
  b.setUint16(34, 16, true);
  str(36, "data");
  b.setUint32(40, 2 * n, true);
  let o = 44;
  for (const c of chunks) {
    for (const v of c) {
      b.setInt16(o, Math.max(-1, Math.min(1, v)) * 32767, true);
      o += 2;
    }
  }
  return new Blob([b], { type: "audio/wav" });
}

export async function decodeTo16k(file: File) {
  const tmp = new AudioContext();
  const dec = await tmp.decodeAudioData(await file.arrayBuffer());
  await tmp.close();
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(dec.duration * 16000)), 16000);
  const s = off.createBufferSource();
  s.buffer = dec;
  s.connect(off.destination);
  s.start();
  const rendered = await off.startRendering();
  return rendered.getChannelData(0).slice();
}

/** Keep frames louder than the mic noise floor, plus 200 ms padding — same idea as TinyLID's demo. */
export function speechOnly(a: Float32Array) {
  const hop = 480;
  const nf = Math.floor(a.length / hop);
  if (!nf) return a.subarray(0, 0);
  const db = new Float32Array(nf);
  for (let f = 0; f < nf; f++) {
    let e = 0;
    for (let i = f * hop; i < (f + 1) * hop; i++) e += a[i] * a[i];
    db[f] = 10 * Math.log10(e / hop + 1e-12);
  }
  const sorted = Array.from(db).sort((x, y) => x - y);
  const floor = sorted[Math.floor(nf * 0.1)] ?? -80;
  const thr = Math.max(floor + 12, -55);
  const pad = Math.round(0.2 / 0.03);
  const keep = new Uint8Array(nf);
  for (let f = 0; f < nf; f++) {
    if (db[f] > thr) {
      for (let g = Math.max(0, f - pad); g <= Math.min(nf - 1, f + pad); g++) keep[g] = 1;
    }
  }
  const out = new Float32Array(keep.reduce((s, k) => s + k, 0) * hop);
  let o = 0;
  for (let f = 0; f < nf; f++) {
    if (keep[f]) {
      out.set(a.subarray(f * hop, (f + 1) * hop), o);
      o += hop;
    }
  }
  return out;
}

export function concatChunks(chunks: Float32Array[]) {
  const n = chunks.reduce((a, c) => a + c.length, 0);
  const x = new Float32Array(n);
  let k = 0;
  for (const c of chunks) {
    x.set(c, k);
    k += c.length;
  }
  return x;
}

export function wordsToText(words: AsrWord[]) {
  let out = "";
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w.text === "\n" || w.text === "\n\n") {
      out += w.text;
      continue;
    }
    out += (i && !w.join ? " " : "") + w.text;
  }
  return out.trim();
}

export function wordsToSrt(words: AsrWord[]) {
  const lines: AsrWord[][] = [];
  let cur: AsrWord[] = [];
  for (const w of words) {
    if (w.text === "\n" || w.text === "\n\n") {
      if (cur.length) lines.push(cur);
      cur = [];
      continue;
    }
    cur.push(w);
    const last = cur[cur.length - 1];
    const first = cur[0];
    if (
      cur.length >= 12 ||
      last.end - first.start >= 4 ||
      /[.!?…。？！]$/.test(w.text)
    ) {
      lines.push(cur);
      cur = [];
    }
  }
  if (cur.length) lines.push(cur);
  const stamp = (s: number) => {
    const ms = Math.max(0, Math.round(s * 1000));
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const sec = Math.floor((ms % 60000) / 1000);
    const milli = ms % 1000;
    const pad = (n: number, w = 2) => String(n).padStart(w, "0");
    return `${pad(h)}:${pad(m)}:${pad(sec)},${pad(milli, 3)}`;
  };
  return lines
    .map((group, i) => {
      const start = group[0].start;
      const end = group[group.length - 1].end;
      return `${i + 1}\n${stamp(start)} --> ${stamp(end)}\n${wordsToText(group)}\n`;
    })
    .join("\n");
}

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
