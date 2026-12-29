# Booth

On-device speech-to-text in the browser, using [TinyASR](https://huggingface.co/TelegramMessenger/TinyASR) models from Hugging Face.

Audio is captured on this device, resampled to 16 kHz, and recognized in WebAssembly bundled with this app. Nothing is uploaded to a speech API. Language packs (~30–38 MiB) download on first use from Hugging Face and then cache in the browser.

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

The workflow in `.github/workflows/pages.yml` builds a static export and pushes it to the `gh-pages` branch.

Then, once, in the repo: **Settings → Pages → Build and deployment**.

1. **Source:** Deploy from a branch
2. **Branch:** `gh-pages` / `/ (root)`
3. Save

Share `https://<you>.github.io/<repo>/`. For this project that is [https://nameissainath.github.io/tinyasr-telegram/](https://nameissainath.github.io/tinyasr-telegram/).

The first visit registers a service worker so GitHub Pages can emulate the isolation headers it cannot set itself. Speech models still stream from Hugging Face on first use; they are too large to keep in git.

Microphone access requires HTTPS (GitHub Pages provides that) or localhost.

## License

Apache-2.0. Language packs and related runtime files are from [TelegramMessenger/TinyASR](https://huggingface.co/TelegramMessenger/TinyASR).
