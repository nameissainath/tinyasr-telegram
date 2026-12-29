"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  closeMic,
  concatChunks,
  decodeTo16k,
  openMic,
  speechOnly,
  wavBlob,
  type MicHandle,
} from "@/lib/tinyasr/audio";
import { fetchModelFile, pickWasm, publicBase } from "@/lib/tinyasr/assets";
import {
  MODELS,
  SUPPORT_FILES,
  langName,
  modelIndexForLang,
  sessionCode,
} from "@/lib/tinyasr/models";
import type {
  AsrEvent,
  AsrWord,
  DownloadProgress,
  EngineStatus,
  LidGuess,
} from "@/lib/tinyasr/types";

const LID_AT: [number, number][] = [
  [1, 0.85],
  [2, 0.75],
  [5, 0.6],
  [10, 0.6],
  [20, 0.6],
];
const LID_MOVE = 0.4;

function savedLang() {
  try {
    const l = localStorage.getItem("booth.lang");
    if (l && modelIndexForLang(l) !== undefined) return l;
  } catch {
    /* ignore */
  }
  return null;
}

function lastLang() {
  const l = savedLang();
  if (l) return l;
  const ui = (navigator.language || "en").slice(0, 2);
  return modelIndexForLang(ui) !== undefined ? ui : "en";
}

function saveLang(l: string) {
  try {
    localStorage.setItem("booth.lang", l);
  } catch {
    /* ignore */
  }
}

type RecState = {
  lang: string;
  file: string;
  step: number;
  busy: boolean;
  done: boolean;
  confirmed: boolean;
  cleared: boolean;
};

export function useTinyAsr() {
  const [status, setStatus] = useState<EngineStatus>("booting");
  const [detail, setDetail] = useState("Loading the on-device engine…");
  const [threads, setThreads] = useState(1);
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [autoDetect, setAutoDetect] = useState(true);
  const [modelIndex, setModelIndex] = useState(() => {
    if (typeof navigator === "undefined") return 0;
    const ui = (navigator.language || "en").slice(0, 2);
    return modelIndexForLang(ui) ?? 0;
  });
  const [lang, setLang] = useState(() =>
    typeof navigator === "undefined" ? "en" : lastLang(),
  );
  const [paras, setParas] = useState<AsrWord[][]>([[]]);
  const [openW, setOpenW] = useState<AsrWord[]>([]);
  const [tail, setTail] = useState<AsrWord[]>([]);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [lid, setLid] = useState<LidGuess | null>(null);
  const [levels, setLevels] = useState<number[]>(() => Array(24).fill(0.08));
  const [wavUrl, setWavUrl] = useState<string | null>(null);
  const [rtf, setRtf] = useState<number | null>(null);
  const [activeWord, setActiveWord] = useState<number | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const lidRef = useRef<Worker | null>(null);
  const lidLangsRef = useRef<string[] | null>(null);
  const lidWait = useRef<Record<number, (p: Float32Array | null) => void>>({});
  const lidSeq = useRef(0);
  const loadedRef = useRef<Record<string, boolean>>({});
  const loadingRef = useRef<Record<string, Promise<void> | undefined>>({});
  const micRef = useRef<MicHandle | null>(null);
  const recRef = useRef<RecState | null>(null);
  const recAudio = useRef<Float32Array[]>([]);
  const readyRef = useRef(false);
  const autoRef = useRef(true);
  const modelIndexRef = useRef(0);
  const langRef = useRef("en");
  const fileMode = useRef(false);

  useEffect(() => {
    autoRef.current = autoDetect;
    modelIndexRef.current = modelIndex;
    langRef.current = lang;
  }, [autoDetect, modelIndex, lang]);

  const frozen = useMemo(() => paras.flat(), [paras]);
  const transcriptWords = useMemo(
    () => [...frozen, ...openW, ...tail],
    [frozen, openW, tail],
  );

  const applyEvents = useCallback((ev: AsrEvent[], reset?: boolean) => {
    setParas((prev) => {
      const next = reset ? prev.map((p, i) => (i === prev.length - 1 ? [] : p.slice())) : prev.map((p) => p.slice());
      const cur = next[next.length - 1] ?? [];
      if (reset) next[next.length - 1] = cur;
      for (const e of ev) {
        if (e.type === "commit") cur.push(...e.words);
        else if (e.type === "replace") {
          cur.length = 0;
          cur.push(...e.words);
        }
      }
      return next;
    });
    for (const e of ev) {
      if (e.type === "partial") {
        setOpenW(e.open ?? []);
        setTail(e.tail ?? []);
      } else if (e.type === "commit" || e.type === "replace") {
        setOpenW([]);
        setTail([]);
      }
    }
  }, []);

  const detect = useCallback((x: Float32Array) => {
    const w = lidRef.current;
    const langs = lidLangsRef.current;
    if (!w || !langs) return Promise.resolve(null as LidGuess | null);
    const id = ++lidSeq.current;
    return new Promise<LidGuess | null>((res) => {
      lidWait.current[id] = (probs) => {
        if (!probs) return res(null);
        const top = [...probs]
          .map((p, i) => ({ lang: langs[i], p }))
          .sort((a, b) => b.p - a.p)
          .slice(0, 5);
        res({ lang: top[0].lang, p: top[0].p, top });
      };
      w.postMessage({ type: "predict", id, x }, [x.buffer]);
    });
  }, []);

  const verdict = useCallback(
    async (x: Float32Array, sec: number, minP: number) => {
      const sp = speechOnly(x);
      if (sp.length < sec * 16000) return undefined;
      const r = await detect(sp.slice(0, sec * 16000));
      if (r) {
        r.sure = r.p >= minP && r.lang !== "other";
        setLid(r);
      }
      return r;
    },
    [detect],
  );

  const getModel = useCallback(
    async (i: number) => {
      const pack = MODELS[i];
      if (loadedRef.current[pack.file]) return;
      if (loadingRef.current[pack.file]) return loadingRef.current[pack.file];
      const p = (async () => {
        setStatus("downloading");
        setProgress({ label: pack.name, got: 0, total: pack.mb * 1e6 });
        setDetail(`Downloading ${pack.name} (~${pack.mb.toFixed(0)} MB)…`);
        const buf = await fetchModelFile(pack.file, (got, total) => {
          setProgress({ label: pack.name, got, total: total || pack.mb * 1e6 });
        });
        setStatus("loading-model");
        setDetail(`Loading ${pack.name} into WebAssembly…`);
        await new Promise<void>((resolve, reject) => {
          const w = workerRef.current;
          if (!w) return reject(new Error("Engine is not ready"));
          const onMsg = (ev: MessageEvent) => {
            const m = ev.data;
            if (m.type === "loaded" && m.file === pack.file) {
              w.removeEventListener("message", onMsg);
              resolve();
            } else if (m.type === "error") {
              w.removeEventListener("message", onMsg);
              reject(new Error(m.text));
            }
          };
          w.addEventListener("message", onMsg);
          w.postMessage({ type: "model", file: pack.file, buf }, [buf]);
        });
        loadedRef.current[pack.file] = true;
        setProgress(null);
      })();
      loadingRef.current[pack.file] = p;
      try {
        await p;
      } finally {
        delete loadingRef.current[pack.file];
      }
    },
    [],
  );

  const switchTo = useCallback(
    async (rec: RecState, guess: LidGuess, sure = true) => {
      const mi = modelIndexForLang(guess.lang);
      if (mi === undefined) return;
      const live = recRef.current === rec && !rec.done;
      setDetail(
        `${sure ? "Detected" : "Likeliest"} ${langName(guess.lang)} (${Math.round(100 * guess.p)}%)${loadedRef.current[MODELS[mi].file] ? "" : " — downloading its model"}`,
      );
      await getModel(mi);
      if (rec.cleared || (recRef.current && recRef.current !== rec && !rec.done)) return;
      rec.lang = guess.lang;
      rec.file = MODELS[mi].file;
      const w = workerRef.current;
      if (!w) return;
      w.postMessage({
        type: "replay",
        file: rec.file,
        lang: sessionCode(rec.file, guess.lang),
        chunks: recAudio.current.map((c) => c.slice()),
        finish: !live,
      });
      if (live) setDetail(`Listening… ${langName(guess.lang)}`);
    },
    [getModel],
  );

  const autoStep = useCallback(
    (rec: RecState) => {
      if (rec.busy || rec.done || rec.step >= LID_AT.length) return;
      const [sec, minP] = LID_AT[rec.step];
      const n = recAudio.current.reduce((a, c) => a + c.length, 0);
      if (n < sec * 16000) return;
      rec.busy = true;
      const x = concatChunks(recAudio.current);
      void verdict(x, sec, minP).then((r) => {
        rec.busy = false;
        if (r !== undefined) rec.step++;
        if (!r?.sure) return;
        if (modelIndexForLang(r.lang) === undefined) {
          setDetail(
            `This sounds like ${langName(r.lang)}, which this pack cannot transcribe yet. Staying with ${langName(rec.lang)}.`,
          );
          return;
        }
        if (r.lang === rec.lang) {
          rec.confirmed = true;
          saveLang(r.lang);
          setDetail(`Listening… ${langName(r.lang)} (${Math.round(100 * r.p)}%)`);
          return;
        }
        if (rec.confirmed && r.p < 0.8) return;
        saveLang(r.lang);
        rec.confirmed = true;
        void switchTo(rec, r);
      });
    },
    [switchTo, verdict],
  );

  const boot = useCallback(async () => {
    const isolated =
      typeof window !== "undefined" &&
      window.crossOriginIsolated &&
      typeof SharedArrayBuffer === "function";
    const nThreads = isolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
    const [wasm, vad, para, mt, lidModel, helper] = await Promise.all([
      pickWasm("tinyasr"),
      fetchModelFile(SUPPORT_FILES.vad),
      fetchModelFile(SUPPORT_FILES.para).catch(() => null),
      nThreads > 1 ? pickWasm("tinyasr-mt").catch(() => null) : null,
      fetchModelFile(SUPPORT_FILES.lid).catch(() => null),
      fetch(`${publicBase()}/helper.js`).then((r) => r.text()),
    ]);

    const worker = new Worker(`${publicBase()}/worker.js`);
    workerRef.current = worker;
    worker.onmessage = (ev: MessageEvent) => {
      const m = ev.data;
      if (m.type === "ready") {
        readyRef.current = true;
        setReady(true);
        setThreads(m.threads || 1);
        setStatus("ready");
        setDetail(
          `Ready${m.threads > 1 ? ` · ${m.threads} threads` : ""}. The speech model downloads the first time you record (about 32 MB).`,
        );
      } else if (m.type === "error") {
        setStatus("error");
        setDetail(m.text);
      } else if (m.type === "events") {
        applyEvents(m.ev || [], m.reset);
      } else if (m.type === "progress") {
        setDetail(`Transcribing… ${Math.round(100 * m.done)}%`);
      } else if (m.type === "filedone") {
        setRtf(m.rtf);
        setStatus("ready");
        setDetail(
          `Done (${langName(m.lang)}): ${(1 / m.rtf).toFixed(1)}× faster than real time on this device.`,
        );
      }
    };

    const transfer: Transferable[] = [wasm, vad];
    if (para) transfer.push(para);
    if (mt) transfer.push(mt);
    worker.postMessage(
      { type: "init", wasm, vad, para, mt, threads: nThreads, helper },
      transfer,
    );

    if (lidModel) {
      const lid = new Worker(`${publicBase()}/lid-worker.js`);
      lidRef.current = lid;
      lid.onmessage = (ev: MessageEvent) => {
        const m = ev.data;
        if (m.type === "ready") lidLangsRef.current = m.langs;
        else if (m.type === "probs") {
          lidWait.current[m.id]?.(m.probs);
          delete lidWait.current[m.id];
        }
      };
      const lidTransfer: Transferable[] = [lidModel];
      const lidWasm = await pickWasm("tinyasr");
      lidTransfer.unshift(lidWasm);
      let lidMt: ArrayBuffer | null = null;
      if (nThreads > 1) lidMt = await pickWasm("tinyasr-mt").catch(() => null);
      if (lidMt) lidTransfer.push(lidMt);
      lid.postMessage(
        { type: "init", wasm: lidWasm, model: lidModel, mt: lidMt, threads: nThreads, helper },
        lidTransfer,
      );
    }
  }, [applyEvents]);

  useEffect(() => {
    void boot().catch((err: Error) => {
      setStatus("error");
      setDetail(err.message || "Failed to start the engine");
    });
    return () => {
      workerRef.current?.terminate();
      lidRef.current?.terminate();
      if (micRef.current) closeMic(micRef.current);
    };
  }, [boot]);

  const newPara = useCallback(() => {
    setParas((p) => (p[p.length - 1]?.length ? [...p, []] : p));
  }, []);

  const clear = useCallback(() => {
    if (recRef.current) recRef.current.cleared = true;
    setParas([[]]);
    setOpenW([]);
    setTail([]);
    setRtf(null);
    setLid(null);
    setActiveWord(null);
    if (wavUrl) URL.revokeObjectURL(wavUrl);
    setWavUrl(null);
    recAudio.current = [];
  }, [wavUrl]);

  const stopMic = useCallback(() => {
    const rec = recRef.current;
    if (rec) rec.done = true;
    if (micRef.current) {
      closeMic(micRef.current);
      micRef.current = null;
    }
    recRef.current = null;
    setRecording(false);
    workerRef.current?.postMessage({ type: "stop" });
    setStatus("ready");
    setDetail("Stopped. Audio never left this device.");
    if (recAudio.current.length) {
      const url = URL.createObjectURL(wavBlob(recAudio.current));
      setWavUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    }
    setLevels(Array(24).fill(0.08));
  }, []);

  const startMic = useCallback(async () => {
    if (!readyRef.current) return;
    fileMode.current = false;
    const startLang = autoRef.current ? lastLang() : langRef.current;
    const mi = autoRef.current
      ? (modelIndexForLang(startLang) ?? 0)
      : modelIndexRef.current;
    try {
      await getModel(mi);
      recAudio.current = [];
      newPara();
      const rec: RecState = {
        lang: startLang,
        file: MODELS[mi].file,
        step: 0,
        busy: false,
        done: false,
        confirmed: false,
        cleared: false,
      };
      recRef.current = rec;
      let peak = 0,
        heard = 0,
        raw = true;
      const onChunk = (x: Float32Array) => {
        for (const v of x) peak = Math.max(peak, Math.abs(v));
        heard += x.length;
        if (heard >= 2 * 16000 && peak < 0.001 && recRef.current === rec) {
          if (raw) {
            raw = false;
            heard = 0;
            if (micRef.current) closeMic(micRef.current);
            void openMic(false, onChunk).then((m) => {
              if (recRef.current === rec) micRef.current = m;
              else closeMic(m);
            });
          }
        }
        recAudio.current.push(x.slice());
        const bars = Array.from({ length: 24 }, (_, i) => {
          const slice = x.subarray(
            Math.floor((i * x.length) / 24),
            Math.floor(((i + 1) * x.length) / 24),
          );
          let e = 0;
          for (const v of slice) e += v * v;
          return Math.min(1, Math.sqrt(e / Math.max(1, slice.length)) * 8);
        });
        setLevels(bars);
        workerRef.current?.postMessage({ type: "audio", x }, [x.buffer]);
        if (autoRef.current) autoStep(rec);
      };
      const mic = await openMic(true, onChunk);
      micRef.current = mic;
      workerRef.current?.postMessage({
        type: "start",
        file: MODELS[mi].file,
        lang: sessionCode(MODELS[mi].file, startLang),
      });
      setRecording(true);
      setStatus("listening");
      setDetail(
        autoRef.current
          ? `Listening… (${langName(startLang)}, detecting language)`
          : "Listening… audio stays on this device.",
      );
    } catch (err) {
      setStatus("error");
      const msg = err instanceof Error ? err.message : String(err);
      setDetail(
        msg.includes("Permission") || msg.includes("NotAllowed")
          ? "Microphone access was blocked. Allow it in the browser, and use HTTPS or localhost."
          : `Microphone: ${msg}`,
      );
    }
  }, [autoStep, getModel, newPara]);

  const toggleMic = useCallback(() => {
    if (recording) stopMic();
    else void startMic();
  }, [recording, startMic, stopMic]);

  const transcribeFile = useCallback(
    async (file: File) => {
      if (!readyRef.current) return;
      if (micRef.current) stopMic();
      fileMode.current = true;
      setParas([[]]);
      setOpenW([]);
      setTail([]);
      setRtf(null);
      try {
        setStatus("transcribing");
        setDetail(`Decoding ${file.name}…`);
        const x = await decodeTo16k(file);
        const url = URL.createObjectURL(file);
        setWavUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
        let L = autoRef.current ? null : langRef.current;
        let mi = autoRef.current ? 0 : modelIndexRef.current;
        if (autoRef.current) {
          const sp = speechOnly(x).length / 16000;
          let r: LidGuess | null | undefined = null;
          for (const [sec, minP] of [[Math.min(30, sp), 0.6] as [number, number], ...[...LID_AT].reverse()]) {
            if (sec < 0.5) continue;
            r = await verdict(x.slice(), sec, minP);
            if (r?.sure) break;
          }
          if (r?.sure && modelIndexForLang(r.lang) !== undefined) {
            L = r.lang;
            mi = modelIndexForLang(r.lang)!;
            saveLang(L);
            setDetail(`Detected ${langName(L)} (${Math.round(100 * r.p)}%)…`);
          } else {
            const t = r && !r.sure ? r.top.find((x) => modelIndexForLang(x.lang) !== undefined) : null;
            if (t && t.p >= LID_MOVE) {
              L = t.lang;
              mi = modelIndexForLang(L) ?? 0;
              setDetail(`Language not clear; using the likeliest, ${langName(L)} (${Math.round(100 * t.p)}%)…`);
            } else {
              L = lastLang();
              mi = modelIndexForLang(L) ?? 0;
              setDetail(`Language not clear; using ${langName(L)}…`);
            }
          }
        }
        await getModel(mi);
        setDetail("Transcribing on this device…");
        workerRef.current?.postMessage(
          {
            type: "file",
            file: MODELS[mi].file,
            x,
            lang: sessionCode(MODELS[mi].file, L || "en"),
          },
          [x.buffer],
        );
      } catch (err) {
        setStatus("error");
        setDetail(
          `Could not decode the file: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    },
    [getModel, stopMic, verdict],
  );

  const pickModel = useCallback((i: number) => {
    setAutoDetect(false);
    setModelIndex(i);
    const pack = MODELS[i];
    const ui = (navigator.language || "en").slice(0, 2);
    const match = pack.langs.find((l) => l === ui || l.startsWith(ui + "-")) || pack.langs[0];
    setLang(match);
  }, []);

  const pickAuto = useCallback(() => {
    setAutoDetect(true);
    setLang(lastLang());
  }, []);

  return {
    status,
    detail,
    threads,
    ready,
    recording,
    autoDetect,
    modelIndex,
    lang,
    setLang,
    paras,
    openW,
    tail,
    frozen,
    transcriptWords,
    progress,
    lid,
    levels,
    wavUrl,
    rtf,
    activeWord,
    setActiveWord,
    recAudio,
    toggleMic,
    transcribeFile,
    clear,
    pickModel,
    pickAuto,
  };
}
