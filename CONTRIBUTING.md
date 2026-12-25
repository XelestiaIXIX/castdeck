# Contributing to CastDeck

Thanks for contributing to CastDeck! The most helpful PRs for a cross-site browser extension are usually **DOM selector updates** when ChatGPT, Google Gemini, or PixAI refresh their web composers.

## Local Setup

1. Clone this repository (no `npm install` needed — zero external dependencies).
2. Run checks before opening a PR:

```bash
npm run check:hygiene
npm test
```

3. Load the unpacked folder in `chrome://extensions/` with Developer Mode enabled to test live on ChatGPT, Gemini, or PixAI.

## Updating Site Selectors

All site-specific DOM hooks live inside `SITES` in `src/content.js`:

- `findComposer()` — must pick the *visible* composer (`isShown` / `pickShown`) so SPA chat switches do not target stale hidden inputs.
- `buttonAnchor()` — anchor element (`+` button) where the 3 CastDeck buttons are mounted.
- `attachmentScope(composer)` — container holding uploaded preview thumbnails.
- `ensureUploadInput()` — handles both persistent `<input type="file">` (ChatGPT) and lazy-mounted menus/dialogs (Gemini, PixAI).

Please add or update a test in `tests/content.test.js` whenever changing editor readback or message handling logic.

## Privacy & Hygiene

- Never commit API keys, personal character reference images, or user backups.
- Keep `src/` free of hardcoded backend URLs or telemetry.
