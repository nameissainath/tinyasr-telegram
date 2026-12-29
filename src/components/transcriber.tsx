"use client";

import { useMemo, useRef, useState } from "react";
import {
  Copy,
  Download,
  Languages,
  Loader2,
  Mic,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useTinyAsr } from "@/hooks/use-tinyasr";
import {
  downloadBlob,
  wordsToSrt,
  wordsToText,
} from "@/lib/tinyasr/audio";
import {
  MODELS,
  langName,
} from "@/lib/tinyasr/models";
import type { AsrWord } from "@/lib/tinyasr/types";
import { cn } from "@/lib/utils";

function stamp(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toFixed(1).padStart(4, "0")}`;
}

function WordRun({
  words,
  live,
  active,
  onSeek,
}: {
  words: AsrWord[];
  live?: boolean;
  active?: number | null;
  onSeek?: (t: number) => void;
}) {
  return (
    <>
      {words.map((w, i) => {
        if (w.text === "\n" || w.text === "\n\n") {
          return <span key={`${w.start}-${i}`}>{w.text}</span>;
        }
        const hot = active != null && Math.abs(w.start - active) < 0.12;
        return (
          <span key={`${w.start}-${i}`}>
            {i && !w.join ? " " : ""}
            <button
              type="button"
              title={stamp(w.start)}
              onClick={() => onSeek?.(w.start)}
              className={cn(
                "rounded-sm px-0.5 transition-colors",
                live ? "text-muted-foreground" : "text-foreground",
                onSeek && "cursor-pointer hover:bg-primary/15",
                hot && "bg-primary/25",
              )}
            >
              {w.text}
            </button>
          </span>
        );
      })}
    </>
  );
}

export function Transcriber() {
  const asr = useTinyAsr();
  const fileRef = useRef<HTMLInputElement>(null);
  const playerRef = useRef<HTMLAudioElement>(null);
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  const busy =
    asr.status === "booting" ||
    asr.status === "downloading" ||
    asr.status === "loading-model" ||
    asr.status === "transcribing";

  const text = wordsToText(asr.transcriptWords);
  const empty = !asr.transcriptWords.length;

  const langs = useMemo(() => {
    if (asr.autoDetect) return [];
    return MODELS[asr.modelIndex]?.langs ?? [];
  }, [asr.autoDetect, asr.modelIndex]);

  function seek(t: number) {
    const el = playerRef.current;
    if (!el) return;
    el.currentTime = t;
    void el.play();
  }

  function exportName(ext: string) {
    const d = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
    return `booth-${d}.${ext}`;
  }

  async function copyText() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div
      className={cn(
        "relative mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 lg:py-12",
        dragging && "ring-2 ring-primary/40 ring-inset",
      )}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer.files[0];
        if (f) void asr.transcribeFile(f);
      }}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-4 z-20 grid place-items-center rounded-3xl border border-dashed border-primary/50 bg-background/70 backdrop-blur-sm">
          <p className="font-heading text-2xl">Drop audio or video to transcribe</p>
        </div>
      )}

      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <p className="mb-2 inline-flex items-center gap-2 text-xs font-medium tracking-[0.18em] text-primary uppercase">
            <ShieldCheck className="size-3.5" />
            On-device · 75 languages
          </p>
          <h1 className="font-heading text-4xl leading-[1.1] tracking-tight text-balance sm:text-5xl">
            Speech stays on this device.
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground sm:text-base">
            Booth runs Telegram’s TinyASR in WebAssembly. Your microphone audio
            is never uploaded — the ~32&nbsp;MB model downloads once, then
            recognition happens here.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" className="h-7 rounded-full px-3">
            75 languages
          </Badge>
          <Badge variant="outline" className="h-7 rounded-full px-3">
            {asr.threads > 1 ? `${asr.threads} WASM threads` : "single-thread WASM"}
          </Badge>
          <Badge variant="outline" className="h-7 rounded-full px-3">
            Apache-2.0
          </Badge>
        </div>
      </header>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="rounded-3xl border border-border/80 bg-card/80 p-4 shadow-[0_24px_80px_-40px_oklch(0.2_0.04_40)] sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
              <Select
                value={asr.autoDetect ? "auto" : String(asr.modelIndex)}
                onValueChange={(v) => {
                  if (!v) return;
                  if (v === "auto") asr.pickAuto();
                  else asr.pickModel(Number(v));
                }}
                disabled={busy || asr.recording}
              >
                <SelectTrigger className="h-10 w-full min-w-0 rounded-xl sm:max-w-[280px]">
                  <SelectValue>
                    {asr.autoDetect
                      ? "Auto-detect language"
                      : MODELS[asr.modelIndex]?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false} className="max-h-80">
                  <SelectItem value="auto">Auto-detect language</SelectItem>
                  {MODELS.map((m, i) => (
                    <SelectItem key={m.file} value={String(i)}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!asr.autoDetect && (
                <Select
                  value={asr.lang}
                  onValueChange={(v) => asr.setLang(v ?? asr.lang)}
                  disabled={busy || asr.recording}
                >
                  <SelectTrigger className="h-10 w-full rounded-xl sm:w-48">
                    <SelectValue>{langName(asr.lang)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {langs.map((l) => (
                      <SelectItem key={l} value={l}>
                        {langName(l)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="audio/*,video/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void asr.transcribeFile(f);
                  e.target.value = "";
                }}
              />
              <Button
                variant="outline"
                className="rounded-xl"
                disabled={!asr.ready || busy || asr.recording}
                onClick={() => fileRef.current?.click()}
              >
                <Upload />
                File
              </Button>
              <Button
                variant="outline"
                className="rounded-xl"
                disabled={empty}
                onClick={asr.clear}
              >
                <Trash2 />
                Clear
              </Button>
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center gap-5">
            <button
              type="button"
              disabled={!asr.ready || busy}
              onClick={asr.toggleMic}
              aria-pressed={asr.recording}
              aria-label={asr.recording ? "Stop recording" : "Start recording"}
              className={cn(
                "relative grid size-28 place-items-center rounded-full transition-transform active:scale-[0.97] disabled:opacity-50",
                asr.recording
                  ? "bg-destructive text-white shadow-[0_0_0_10px_oklch(0.6_0.2_25/0.18)]"
                  : "bg-primary text-primary-foreground shadow-[0_16px_40px_-12px_oklch(0.62_0.18_32/0.8)]",
              )}
            >
              {asr.recording ? <Square className="size-8 fill-current" /> : <Mic className="size-10" />}
              {asr.recording && (
                <span className="absolute inset-0 animate-ping rounded-full bg-destructive/30" />
              )}
            </button>
            <div className="flex h-12 w-full max-w-md items-end justify-center gap-1">
              {asr.levels.map((v, i) => (
                <span
                  key={i}
                  className="w-1.5 rounded-full bg-primary/80 transition-[height] duration-75"
                  style={{ height: `${8 + v * 40}px` }}
                />
              ))}
            </div>
            <p className="min-h-10 max-w-lg text-center text-sm text-muted-foreground">
              {asr.status === "booting" && (
                <Loader2 className="mr-2 inline size-3.5 animate-spin" />
              )}
              {asr.detail}
            </p>
            {asr.progress && (
              <div className="w-full max-w-md">
                <Progress
                  value={Math.min(
                    100,
                    (100 * asr.progress.got) / Math.max(1, asr.progress.total),
                  )}
                />
                <p className="mt-2 text-center text-xs tabular-nums text-muted-foreground">
                  {(asr.progress.got / 1e6).toFixed(1)} /{" "}
                  {(asr.progress.total / 1e6).toFixed(1)} MB · {asr.progress.label}
                </p>
              </div>
            )}
            {asr.lid && (
              <p className="text-xs tabular-nums text-muted-foreground">
                Language ID:{" "}
                {asr.lid.top
                  .map((t) => `${t.lang} ${Math.round(100 * t.p)}%`)
                  .join(" · ")}
              </p>
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-3 rounded-3xl border border-border/80 bg-card/60 p-5">
          <h2 className="flex items-center gap-2 text-sm font-medium">
            <Languages className="size-4 text-primary" />
            Why on-device
          </h2>
          <ul className="space-y-3 text-sm leading-5 text-muted-foreground">
            <li>Audio is resampled to 16 kHz and scored in this tab. Nothing is posted to a speech API.</li>
            <li>Models are ~30–38 MiB each. After the first download they cache in this browser.</li>
            <li>Punctuation, capitalization, and word timestamps come from TinyASR itself.</li>
            <li>
              Engine:{" "}
              <a
                className="underline underline-offset-2 hover:text-foreground"
                href="https://github.com/dkaraush/tinyasr"
                target="_blank"
                rel="noreferrer"
              >
                dkaraush/tinyasr
              </a>
            </li>
          </ul>
          <Separator />
          <p className="text-xs leading-5 text-muted-foreground">
            Fork this repo and enable GitHub Pages to put a live demo on your
            profile. Models stream from Hugging Face on first use.
          </p>
        </aside>
      </section>

      <section className="flex min-h-[280px] flex-1 flex-col rounded-3xl border border-border/80 bg-card/80">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-sm font-medium">Transcript</h2>
            <p className="text-xs text-muted-foreground">
              Click a word to play from that timestamp
              {asr.rtf ? ` · ${(1 / asr.rtf).toFixed(1)}× realtime` : ""}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg"
              disabled={empty}
              onClick={() => void copyText()}
            >
              <Copy />
              {copied ? "Copied" : "Copy"}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button variant="outline" size="sm" className="rounded-lg" disabled={empty && !asr.wavUrl} />
                }
              >
                <Download />
                Export
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                <DropdownMenuItem
                  disabled={empty}
                  onClick={() =>
                    downloadBlob(new Blob([text], { type: "text/plain" }), exportName("txt"))
                  }
                >
                  Plain text
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={empty}
                  onClick={() =>
                    downloadBlob(
                      new Blob([wordsToSrt(asr.transcriptWords)], { type: "text/plain" }),
                      exportName("srt"),
                    )
                  }
                >
                  Subtitles (.srt)
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={empty}
                  onClick={() =>
                    downloadBlob(
                      new Blob(
                        [JSON.stringify(asr.transcriptWords, null, 2)],
                        { type: "application/json" },
                      ),
                      exportName("json"),
                    )
                  }
                >
                  Words + timestamps
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!asr.wavUrl}
                  onClick={() => {
                    if (!asr.wavUrl) return;
                    const a = document.createElement("a");
                    a.href = asr.wavUrl;
                    a.download = exportName("wav");
                    a.click();
                  }}
                >
                  Recording (.wav)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {asr.wavUrl && (
          <audio
            ref={playerRef}
            src={asr.wavUrl}
            controls
            className="mx-4 mt-3 h-10 w-[calc(100%-2rem)]"
            onTimeUpdate={(e) => asr.setActiveWord(e.currentTarget.currentTime)}
          />
        )}

        <ScrollArea className="min-h-[220px] flex-1">
          <div
            className="px-5 py-4 text-[17px] leading-7 whitespace-pre-wrap"
            dir="auto"
          >
            {empty ? (
              <p className="text-muted-foreground">
                Transcript appears here. Record, or drop an audio or video file
                on the page. First run downloads a language pack (~32 MB).
              </p>
            ) : (
              <>
                <WordRun
                  words={asr.frozen}
                  active={asr.activeWord}
                  onSeek={asr.wavUrl ? seek : undefined}
                />
                <WordRun words={asr.openW} live />
                <WordRun words={asr.tail} live />
              </>
            )}
          </div>
        </ScrollArea>
      </section>

      {asr.status === "error" && (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {asr.detail}
        </div>
      )}

      <footer className="pb-8 text-center text-xs text-muted-foreground">
        TinyASR by{" "}
        <a className="underline underline-offset-2" href="https://github.com/dkaraush/tinyasr">
          Dmytro Karaush
        </a>
        {" · "}
        models on{" "}
        <a
          className="underline underline-offset-2"
          href="https://huggingface.co/TelegramMessenger/TinyASR"
        >
          Hugging Face
        </a>
        {" · "}
        official demo{" "}
        <a
          className="underline underline-offset-2"
          href="https://dkaraush.github.io/tinyasr/web/"
        >
          tinyasr/web
        </a>
      </footer>
    </div>
  );
}
