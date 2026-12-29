export type AsrWord = {
  text: string;
  start: number;
  end: number;
  join?: boolean;
};

export type AsrEvent =
  | { type: "commit"; words: AsrWord[] }
  | { type: "replace"; words: AsrWord[] }
  | { type: "partial"; open: AsrWord[]; tail: AsrWord[] }
  | { type: "eou"; at: number; p: number };

export type EngineStatus =
  | "booting"
  | "ready"
  | "downloading"
  | "loading-model"
  | "listening"
  | "transcribing"
  | "error";

export type LidGuess = {
  lang: string;
  p: number;
  top: { lang: string; p: number }[];
  sure?: boolean;
};

export type DownloadProgress = {
  label: string;
  got: number;
  total: number;
};
