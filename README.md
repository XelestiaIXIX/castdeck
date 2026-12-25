# CastDeck

**Local-first character reference sheet manager and prompt director for ChatGPT, Google Gemini, and PixAI.**

[![CI](https://github.com/XelestiaIXIX/castdeck/actions/workflows/ci.yml/badge.svg)](https://github.com/XelestiaIXIX/castdeck/actions/workflows/ci.yml)
[![Manifest V3](https://img.shields.io/badge/Chrome%20Extension-MV3-4f46e5.svg)](#installation)
[![Zero Backend](https://img.shields.io/badge/Backend-Zero%20%2F%20Local--First-059669.svg)](#privacy--architecture)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

English | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md)

<p align="center">
  <img src="docs/demo-workflow.svg" alt="CastDeck Workflow Demo" width="100%">
</p>

---

## Why CastDeck?

Anyone generating consistent characters (OCs, comic panels, storyboards, concept art) across web AI tools hits the same daily friction:

1. **Manual file juggling**: Re-uploading face, profile, and body sheets on every new chat.
2. **Negative-prompt summoning**: Writing `"no glasses"` often causes image models to *draw* glasses because the token carries strong visual weight.
3. **Hostile web editors**: Rich-text composers (ProseMirror, Lexical, Quill) collapse long prompts into attachments, drop blank lines, or hide lazy-loaded file inputs.
4. **Multi-character bleed**: Conflicting hair/accessory descriptions get applied to the wrong person when two characters share a frame.

**CastDeck** solves all four purely inside your browser—**no server, no CLI, no account required**.

---

## Features

<p align="center">
  <img src="docs/ui-overview.svg" alt="CastDeck Popup and Studio Overview" width="100%">
</p>

- **Cross-Site Injection Engine (`ChatGPT`, `Gemini`, `PixAI`)**
  - **ChatGPT**: SPA-safe visible composer/input targeting, Markdown-preserving readback, optional Library reuse with perceptual `dHash` thumbnail guard, and long-paste protection (keeps ≥ 1,000-character prompts inline as text).
  - **Google Gemini**: Synthetic pointer sequence to mount the lazy `<uploader>` menu, two-round connected file-input stability verification, Lexical paste adapter, Quill single-child `<p><br></p>` empty-line preservation, and body-first reference ordering.
  - **PixAI**: Automatic dialog upload, slot limit planner (max 6 slots), same-draft reuse, credit estimate delta toast, and automatic `@ImageN` mention chip conversion.
- **Visual Cast Manager (`Options Studio`)**
  - Drag & drop PNG, JPG, WebP, or SVG reference sheets (`Face`, `Profile`, `Body`, `Combo`, `Extra`).
  - Client-side resize (max 2048 px) + SHA-256 fingerprint stored locally via `chrome.storage.local` with `unlimitedStorage`.
  - One-click **Load Demo Cast (Aria & Kael)** using synthetic code-generated cards so anyone can test immediately.
  - Full JSON backup export and restore.
- **Bilingual Prompt Director (`EN` / `简体中文`)**
  - Orthogonal **Medium × Mood** style recipes (using explicit replacement wording instead of weak negative exclusions).
  - Lens, Camera Preset, Composition, Pose, Expression, Scene Space, Aspect Ratio, Batch Count (`n=N`), and Creative Freedom toggles.
  - **`🎲 Random`** (rolled deterministically once per click) and **`🤖 Model Choice`** (instructs the model to replace flat studio defaults with a scene-fitting choice, distinct across batches).
- **Anti-Summoning Conflict Resolution**
  - Interactive floating confirmation card when your prompt clashes with a character's trait locks.
  - Choosing **Keep prompt wording** completely *omits* the conflicting default trait from the director block instead of injecting `"no X"`.
  - Choosing **Use character default** cleanly strips the conflicting phrase from your prompt.
  - **All Default**, **Continue**, and **Cancel** actions.
- **Optional BYOK AI Semantic Check**
  - Disabled by default (zero-config local keyword rules run silently with no warnings).
  - Optionally enable your own **OpenAI-compatible** (`/chat/completions`) or **Google Gemini API** key to isolate subjects in multi-character prompts, with automatic local fallback on timeout or error.

---

## Installation

1. Download the latest `castdeck-v0.1.0.zip` from Releases (or clone this repo).
2. Open `chrome://extensions/` (or `brave://extensions/` / `edge://extensions/`).
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the `castdeck` folder (or extracted zip folder).
5. Open **CastDeck → Manage Cast** and click **Load Demo Cast (Aria & Kael)**—or upload your own character sheets.
6. Refresh your ChatGPT, Gemini, or PixAI tab and click **Director + Refs**, **Refs Only**, or **Director Only** beside the `+` button.

---

## Development & Verification

Zero npm runtime dependencies. Requires Node.js ≥ 18.

```bash
# Run syntax checks and unit tests
npm test

# Validate manifest.json, icons, and repository hygiene
npm run check:hygiene

# Regenerate PNG icons (pure Node zlib encoder)
npm run generate-icons

# Build release archive at dist/castdeck-v0.1.0.zip
npm run package
```

---

## Privacy & Architecture

- **100% Local-First**: Character metadata and compressed reference images live solely inside your browser (`chrome.storage.local` under `unlimitedStorage`). Storing blobs in `chrome.storage.local` (rather than extension-origin IndexedDB) allows popup, options, and cross-origin content scripts to read selected images seamlessly without message-size bottlenecks.
- **Minimal Permissions**: `host_permissions` only cover `chatgpt.com`, `chat.openai.com`, `gemini.google.com`, and `pixai.art`. External API access for optional BYOK AI checking uses `optional_host_permissions` requested only when you enable it.
- **Zero Telemetry**: No analytics, no CastDeck servers, no automatic sending—CastDeck only prepares the draft; you always review and click Send yourself.

See [CONTRIBUTING.md](CONTRIBUTING.md) if you'd like to help keep DOM selectors fresh when AI websites update their UI.

---

## License

[MIT](LICENSE)
