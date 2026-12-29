# Booth

On-device speech-to-text in the browser, powered by [TinyASR](https://github.com/dkaraush/tinyasr).

Audio is captured on this device, resampled to 16 kHz, and recognized in WebAssembly. Nothing is uploaded to a speech API. Language packs (~30–38 MiB) download on first use from [Hugging Face](https://huggingface.co/TelegramMessenger/TinyASR) and then cache in the browser.

- 75 languages and script variants
- Live microphone dictation plus file / drag-and-drop transcription
- Punctuation, capitalization, word timestamps, subtitle export
- Optional spoken language identification (TinyLID)

## Run locally

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:3847](http://127.0.0.1:3847). Use a current Chromium or Firefox browser. The first recording downloads one language pack (~32 MB).

```bash
npm run build
npm start
```

Production mode sends Cross-Origin-Opener-Policy / Cross-Origin-Embedder-Policy headers so multithreaded WASM can run. `next dev` stays single-threaded so hot reload keeps working.

## Showcase on GitHub Pages

Yes — this repo is set up for that.

1. Push the project to a GitHub repository (public, so Pages can serve it).
2. In the repo: **Settings → Pages → Source: GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` builds a static export and publishes it.
4. Share `https://<you>.github.io/<repo>/`.

The first visit registers a service worker so GitHub Pages can emulate the isolation headers it cannot set itself. Speech models still stream from Hugging Face on first use; they are too large to keep in git.

Microphone access requires HTTPS (GitHub Pages provides that) or localhost.

## License

Apache-2.0, matching TinyASR. The WASM engine, Silero VAD, TinyLID, TinyPar, and language packs are from [dkaraush/tinyasr](https://github.com/dkaraush/tinyasr) and [TelegramMessenger/TinyASR](https://huggingface.co/TelegramMessenger/TinyASR).
