"use client";

import { useEffect } from "react";

/** GitHub Pages cannot send COOP/COEP; the service worker adds them so WASM threads can run. */
export function IsolationReload() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (self.crossOriginIsolated) return;
    if (!window.isSecureContext || !("serviceWorker" in navigator)) return;
    const sw = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/sw.js`;
    navigator.serviceWorker
      .register(sw)
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        let tried = false;
        try {
          tried = sessionStorage.getItem("booth.coi") === "1";
          sessionStorage.setItem("booth.coi", "1");
        } catch {
          /* ignore */
        }
        if (!tried) location.reload();
      })
      .catch((err) => console.warn("isolation sw:", err));
  }, []);
  return null;
}
