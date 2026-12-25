(function exposeStorage(root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CastDeckStorage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createStorage(root) {
  'use strict';

  const STATE_KEY = 'castdeck_state_v1';
  const BLOB_PREFIX = 'castdeck_blob_';
  const memoryStore = new Map();

  function defaultSettings() {
    return {
      lang: 'auto',
      chatgptEnglish: true,
      chatgptLibrary: false,
      keepLongPaste: true,
      creative: {
        outfit: true,
        pose: true,
        scene: true
      },
      ai: {
        enabled: false,
        provider: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        apiKey: '',
        model: 'gpt-4o-mini',
        timeoutMs: 10000
      }
    };
  }

  function defaultState() {
    return {
      version: 1,
      settings: defaultSettings(),
      characters: []
    };
  }

  function normalizeLocalized(value) {
    if (typeof value === 'string') {
      const s = value.trim();
      return { en: s, zh: s, ja: s, ko: s };
    }
    if (!value || typeof value !== 'object') return { en: '', zh: '', ja: '', ko: '' };
    const en = String(value.en || '').trim();
    const zh = String(value.zh || '').trim();
    const ja = String(value.ja || '').trim();
    const ko = String(value.ko || '').trim();
    const fallback = en || zh || ja || ko;
    return {
      en: en || fallback,
      zh: zh || fallback,
      ja: ja || fallback,
      ko: ko || fallback
    };
  }

  function normalizeKeywords(input) {
    const raw = Array.isArray(input) ? input : String(input || '').split(/[,，;\n]/);
    const seen = new Set();
    const out = [];
    for (const item of raw) {
      const clean = String(item || '').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
    }
    return out;
  }

  function normalizeAsset(raw, idx = 0) {
    const slot = ['face', 'profile', 'body', 'combo', 'extra'].includes(raw?.slot) ? raw.slot : 'face';
    const defaultRule = ['always', 'on_framing', 'on_keyword', 'manual'].includes(raw?.defaultRule)
      ? raw.defaultRule
      : (slot === 'face' ? 'always' : (slot === 'extra' ? 'on_keyword' : 'on_framing'));
    const id = String(raw?.id || `asset_${Date.now()}_${idx}`).trim();
    return {
      id,
      slot,
      label: String(raw?.label || slot).trim(),
      variantTag: String(raw?.variantTag || 'default').trim(),
      triggerKeywords: normalizeKeywords(raw?.triggerKeywords),
      defaultRule,
      role: normalizeLocalized(raw?.role),
      scope: normalizeLocalized(raw?.scope),
      filename: String(raw?.filename || `${id}.png`).trim(),
      mimeType: String(raw?.mimeType || 'image/png').trim(),
      sha256Prefix: String(raw?.sha256Prefix || '000000').trim().slice(0, 12)
    };
  }

  function normalizeTrait(raw, idx = 0) {
    const id = String(raw?.id || `trait_${Date.now()}_${idx}`).trim();
    return {
      id,
      label: normalizeLocalized(raw?.label),
      defaultText: normalizeLocalized(raw?.defaultText),
      conflictKeywords: normalizeKeywords(raw?.conflictKeywords)
    };
  }

  function normalizeCharacter(raw, idx = 0) {
    const id = String(raw?.id || `char_${Date.now()}_${idx}`).trim();
    const name = String(raw?.name || `Character ${idx + 1}`).trim();
    const aliases = normalizeKeywords([name, ...(Array.isArray(raw?.aliases) ? raw.aliases : String(raw?.aliases || '').split(/[,，;\n]/))]);
    return {
      id,
      name,
      aliases,
      isDefault: Boolean(raw?.isDefault),
      identityBrief: normalizeLocalized(raw?.identityBrief),
      traits: Array.isArray(raw?.traits) ? raw.traits.map((t, i) => normalizeTrait(t, i)) : [],
      assets: Array.isArray(raw?.assets) ? raw.assets.map((a, i) => normalizeAsset(a, i)) : []
    };
  }

  function normalizeSettings(raw) {
    const d = defaultSettings();
    const src = raw && typeof raw === 'object' ? raw : {};
    const cr = src.creative && typeof src.creative === 'object' ? src.creative : {};
    const ai = src.ai && typeof src.ai === 'object' ? src.ai : {};
    const timeoutRaw = Number(ai.timeoutMs);
    return {
      lang: ['auto', 'en', 'zh', 'ja', 'ko'].includes(src.lang) ? src.lang : d.lang,
      chatgptEnglish: src.chatgptEnglish !== false,
      chatgptLibrary: Boolean(src.chatgptLibrary),
      keepLongPaste: src.keepLongPaste !== false,
      creative: {
        outfit: cr.outfit !== false,
        pose: cr.pose !== false,
        scene: cr.scene !== false
      },
      ai: {
        enabled: Boolean(ai.enabled),
        provider: ai.provider === 'gemini' ? 'gemini' : 'openai',
        baseUrl: String(ai.baseUrl || (ai.provider === 'gemini'
          ? 'https://generativelanguage.googleapis.com/v1beta'
          : d.ai.baseUrl)).trim().replace(/\/+$/, ''),
        apiKey: String(ai.apiKey || '').trim(),
        model: String(ai.model || (ai.provider === 'gemini' ? 'gemini-2.0-flash' : d.ai.model)).trim(),
        timeoutMs: Number.isFinite(timeoutRaw) && timeoutRaw >= 1000 && timeoutRaw <= 60000 ? Math.round(timeoutRaw) : d.ai.timeoutMs
      }
    };
  }

  function normalizeState(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      version: 1,
      settings: normalizeSettings(src.settings),
      characters: Array.isArray(src.characters) ? src.characters.map((c, i) => normalizeCharacter(c, i)) : []
    };
  }

  function chromeLocal(customStore) {
    if (customStore) return customStore;
    const store = root && root.chrome && root.chrome.storage && root.chrome.storage.local;
    return store || null;
  }

  async function rawGet(key, customStore) {
    const store = chromeLocal(customStore);
    if (store && typeof store.get === 'function') {
      const got = await store.get(key);
      return got ? got[key] : undefined;
    }
    return memoryStore.get(key);
  }

  async function rawSet(obj, customStore) {
    const store = chromeLocal(customStore);
    if (store && typeof store.set === 'function') {
      await store.set(obj);
      return;
    }
    for (const [k, v] of Object.entries(obj)) memoryStore.set(k, v);
  }

  async function rawRemove(keys, customStore) {
    const list = Array.isArray(keys) ? keys : [keys];
    const store = chromeLocal(customStore);
    if (store && typeof store.remove === 'function') {
      await store.remove(list);
      return;
    }
    for (const k of list) memoryStore.delete(k);
  }

  async function loadState(customStore) {
    const raw = await rawGet(STATE_KEY, customStore);
    return normalizeState(raw);
  }

  async function saveState(state, customStore) {
    const normalized = normalizeState(state);
    await rawSet({ [STATE_KEY]: normalized }, customStore);
    return normalized;
  }

  async function saveAssetBlob(assetId, dataUrl, customStore) {
    if (!assetId || !dataUrl) return;
    await rawSet({ [BLOB_PREFIX + assetId]: String(dataUrl) }, customStore);
  }

  async function getAssetBlob(assetId, customStore) {
    if (!assetId) return '';
    const value = await rawGet(BLOB_PREFIX + assetId, customStore);
    if (typeof value !== 'string') return '';
    if (value.startsWith('data:image/svg+xml')) {
      try {
        const commaIdx = value.indexOf(',');
        const decoded = commaIdx >= 0 ? decodeURIComponent(value.slice(commaIdx + 1)) : value;
        if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(decoded)) {
          const demo = createDemoCast();
          const fixed = demo.blobs[assetId];
          if (fixed) {
            const dims = {
              asset_aria_face: [512, 640],
              asset_aria_body: [640, 640],
              asset_kael_face: [512, 640],
              asset_kael_profile: [512, 640]
            };
            const [w, h] = dims[assetId] || [512, 640];
            const repaired = await svgDataUrlToPngDataUrl(fixed, w, h);
            await saveAssetBlob(assetId, repaired, customStore);
            return repaired;
          }
          const sanitized = decoded.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');
          const repaired = svgToDataUrl(sanitized);
          await saveAssetBlob(assetId, repaired, customStore);
          return repaired;
        }
      } catch {
        // leave existing value untouched if malformed percent-encoding
      }
    }
    return value;
  }

  async function deleteAssetBlob(assetId, customStore) {
    if (!assetId) return;
    await rawRemove(BLOB_PREFIX + assetId, customStore);
  }

  async function sha256Prefix(input) {
    const subtle = root && root.crypto && root.crypto.subtle;
    const text = String(input || '');
    if (subtle && typeof TextEncoder === 'function') {
      const bytes = new TextEncoder().encode(text);
      const buf = await subtle.digest('SHA-256', bytes);
      return [...new Uint8Array(buf)].slice(0, 3).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    // Lightweight deterministic fallback hash for environments without WebCrypto
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0').slice(0, 6);
  }

  function escapeXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function svgToDataUrl(svg) {
    const encoded = encodeURIComponent(svg.trim())
      .replace(/'/g, '%27')
      .replace(/"/g, '%22');
    return `data:image/svg+xml;charset=utf-8,${encoded}`;
  }

  async function svgDataUrlToPngDataUrl(svgDataUrl, width = 512, height = 640) {
    if (!String(svgDataUrl || '').startsWith('data:image/svg+xml')) return svgDataUrl;
    if (typeof root?.document?.createElement !== 'function' || typeof root?.Image !== 'function') {
      return svgDataUrl;
    }
    try {
      return await new Promise((resolve) => {
        const img = new root.Image();
        img.onload = () => {
          try {
            const canvas = root.document.createElement('canvas');
            canvas.width = width || img.naturalWidth || 512;
            canvas.height = height || img.naturalHeight || 640;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(svgDataUrl);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/png'));
          } catch {
            resolve(svgDataUrl);
          }
        };
        img.onerror = () => resolve(svgDataUrl);
        img.src = svgDataUrl;
      });
    } catch {
      return svgDataUrl;
    }
  }

  function makePaletteStrip(swatches, x = 446, y = 136) {
    return swatches.map((color, idx) => (
      `<rect x="${x}" y="${y + idx * 42}" width="32" height="32" rx="8" fill="${color}" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/>`
    )).join('');
  }

  function makeCardSvg({ title, subtitle, bg1, bg2, accent, hair, hairHighlight, eyeColor, glasses, pinColor, badge, swatches }) {
    const glassesSvg = glasses
      ? `<g fill="none" stroke="#e2e8f0" stroke-width="3">
          <circle cx="228" cy="252" r="20"/>
          <circle cx="284" cy="252" r="20"/>
          <line x1="248" y1="252" x2="264" y2="252"/>
          <line x1="194" y1="246" x2="208" y2="250"/>
          <line x1="304" y1="250" x2="318" y2="246"/>
        </g>`
      : '';
    const pinSvg = pinColor
      ? `<g transform="translate(256 410)">
          <circle r="11" fill="${pinColor}" stroke="#fff" stroke-width="1.5"/>
          <path d="M0 -6 L2.2 -1.5 L7 0 L2.2 1.5 L0 6 L-2.2 1.5 L-7 0 L-2.2 -1.5 Z" fill="#fff"/>
        </g>`
      : '';
    const stripSvg = Array.isArray(swatches) && swatches.length ? makePaletteStrip(swatches, 448, 152) : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="640" viewBox="0 0 512 640">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="38%" r="42%">
      <stop offset="0%" stop-color="rgba(255,255,255,0.28)"/>
      <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
    </radialGradient>
  </defs>
  <rect width="512" height="640" rx="28" fill="url(#bg)"/>
  <g stroke="rgba(255,255,255,0.08)" stroke-width="1">
    <line x1="28" y1="100" x2="484" y2="100"/>
    <line x1="28" y1="252" x2="484" y2="252" stroke-dasharray="5 5"/>
    <line x1="28" y1="490" x2="484" y2="490"/>
  </g>
  <circle cx="256" cy="242" r="185" fill="url(#halo)"/>
  <circle cx="256" cy="242" r="136" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>
  <!-- Hair back and side braids -->
  <path d="M162 246 C158 140, 354 140, 350 246 C362 340, 344 410, 318 446 L194 446 C168 410, 150 340, 162 246 Z" fill="${hair}"/>
  <path d="M180 286 Q168 350 184 418" stroke="${hairHighlight || '#ffffff'}" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.28"/>
  <path d="M332 286 Q344 350 328 418" stroke="${hairHighlight || '#ffffff'}" stroke-width="6" stroke-linecap="round" fill="none" opacity="0.28"/>
  <!-- Shoulders and collar -->
  <path d="M122 508 C134 398, 212 368, 256 368 C300 368, 378 398, 390 508 Z" fill="${accent}"/>
  <path d="M222 368 L256 416 L290 368" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="4" stroke-linejoin="round"/>
  ${pinSvg}
  <!-- Neck and face -->
  <rect x="235" y="314" width="42" height="58" rx="18" fill="#efd9cb"/>
  <path d="M188 242 C188 188, 324 188, 324 242 C324 300, 290 336, 256 336 C222 336, 188 300, 188 242 Z" fill="#f8e8dd"/>
  <!-- Soft blush -->
  <ellipse cx="212" cy="278" rx="13" ry="6" fill="#e9a49c" opacity="0.32"/>
  <ellipse cx="300" cy="278" rx="13" ry="6" fill="#e9a49c" opacity="0.32"/>
  <!-- Front bangs with highlight -->
  <path d="M174 240 C190 156, 322 156, 338 240 C318 206, 286 198, 260 226 C236 198, 200 206, 174 240 Z" fill="${hair}"/>
  <path d="M206 192 Q256 172 306 192" stroke="${hairHighlight || '#ffffff'}" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.36"/>
  <!-- Eyes -->
  <path d="M214 241 Q228 234 242 241" stroke="#3b3242" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M270 241 Q284 234 298 241" stroke="#3b3242" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="228" cy="254" rx="8.5" ry="10.5" fill="${eyeColor || '#2d2638'}"/>
  <ellipse cx="284" cy="254" rx="8.5" ry="10.5" fill="${eyeColor || '#2d2638'}"/>
  <circle cx="228" cy="255" r="4" fill="#1e1b2e"/>
  <circle cx="284" cy="255" r="4" fill="#1e1b2e"/>
  <circle cx="231" cy="250" r="2.6" fill="#ffffff"/>
  <circle cx="287" cy="250" r="2.6" fill="#ffffff"/>
  ${glassesSvg}
  <!-- Mouth -->
  <path d="M244 294 Q256 303 268 294" stroke="#9e6d65" stroke-width="3.4" fill="none" stroke-linecap="round"/>
  ${stripSvg}
  <!-- Badge and labels -->
  <rect x="30" y="30" width="144" height="36" rx="18" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
  <text x="102" y="53" font-family="system-ui,sans-serif" font-size="13" font-weight="700" letter-spacing="0.06em" fill="#ffffff" text-anchor="middle">${escapeXml(badge)}</text>
  <text x="480" y="53" font-family="system-ui,sans-serif" font-size="11" font-weight="600" fill="rgba(255,255,255,0.68)" text-anchor="end">CASTDECK REF</text>
  <text x="256" y="558" font-family="system-ui,sans-serif" font-size="38" font-weight="800" fill="#ffffff" text-anchor="middle">${escapeXml(title)}</text>
  <text x="256" y="594" font-family="system-ui,sans-serif" font-size="17" font-weight="500" fill="rgba(255,255,255,0.86)" text-anchor="middle">${escapeXml(subtitle)}</text>
</svg>`;
  }

  function makeProfileSvg({ title, subtitle, bg1, bg2, accent, hair, hairHighlight, eyeColor, badge, swatches }) {
    const stripSvg = Array.isArray(swatches) && swatches.length ? makePaletteStrip(swatches, 448, 152) : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="640" viewBox="0 0 512 640">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect width="512" height="640" rx="28" fill="url(#bg)"/>
  <g stroke="rgba(255,255,255,0.12)" stroke-width="1" stroke-dasharray="5 5">
    <line x1="28" y1="192" x2="484" y2="192"/>
    <line x1="28" y1="252" x2="484" y2="252"/>
    <line x1="28" y1="322" x2="484" y2="322"/>
    <line x1="312" y1="112" x2="312" y2="412"/>
  </g>
  <!-- Shoulders -->
  <path d="M132 508 C142 406, 200 374, 246 374 C290 374, 344 404, 360 508 Z" fill="${accent}"/>
  <circle cx="292" cy="432" r="10" fill="#fbbf24" stroke="#fff" stroke-width="1.5"/>
  <!-- Neck -->
  <path d="M206 320 L262 320 L268 386 L202 386 Z" fill="#ebd2c2"/>
  <!-- Side-profile head silhouette facing right -->
  <path d="M196 322 C172 288, 170 212, 214 182 C258 152, 312 178, 318 228 L334 260 C338 267, 332 272, 322 272 L322 284 C326 289, 324 294, 318 296 C322 303, 318 310, 310 314 C308 326, 294 334, 266 330 L226 324 Z" fill="#f5e3d6"/>
  <!-- Hair volume -->
  <path d="M180 288 C156 244, 172 162, 246 156 C294 152, 330 182, 330 226 C308 202, 276 200, 250 220 C236 232, 228 258, 228 286 L204 306 Z" fill="${hair}"/>
  <path d="M202 184 Q260 158 308 188" stroke="${hairHighlight || '#fcd34d'}" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.28"/>
  <!-- Ear -->
  <ellipse cx="236" cy="264" rx="10" ry="18" fill="#ebd2c2"/>
  <!-- Profile eye and brow -->
  <path d="M286 240 L314 244" stroke="#302421" stroke-width="3.2" stroke-linecap="round"/>
  <ellipse cx="302" cy="256" rx="5.5" ry="7.5" fill="${eyeColor || '#64748b'}"/>
  <circle cx="304" cy="255" r="2.2" fill="#fff"/>
  ${stripSvg}
  <rect x="30" y="30" width="154" height="36" rx="18" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
  <text x="107" y="53" font-family="system-ui,sans-serif" font-size="13" font-weight="700" letter-spacing="0.06em" fill="#ffffff" text-anchor="middle">${escapeXml(badge)}</text>
  <text x="480" y="53" font-family="system-ui,sans-serif" font-size="11" font-weight="600" fill="rgba(255,255,255,0.68)" text-anchor="end">90° PROFILE</text>
  <text x="256" y="558" font-family="system-ui,sans-serif" font-size="38" font-weight="800" fill="#ffffff" text-anchor="middle">${escapeXml(title)}</text>
  <text x="256" y="594" font-family="system-ui,sans-serif" font-size="17" font-weight="500" fill="rgba(255,255,255,0.86)" text-anchor="middle">${escapeXml(subtitle)}</text>
</svg>`;
  }

  function makeBodySvg({ title, subtitle, bg1, bg2, accent, swatches }) {
    const stripSvg = Array.isArray(swatches) && swatches.length ? makePaletteStrip(swatches, 586, 152) : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect width="640" height="640" rx="28" fill="url(#bg)"/>
  <g stroke="rgba(255,255,255,0.16)" stroke-width="1">
    <line x1="56" y1="114" x2="564" y2="114"/>
    <line x1="56" y1="184" x2="564" y2="184" stroke-dasharray="4 4"/>
    <line x1="56" y1="254" x2="564" y2="254" stroke-dasharray="4 4"/>
    <line x1="56" y1="324" x2="564" y2="324" stroke-dasharray="4 4"/>
    <line x1="56" y1="394" x2="564" y2="394" stroke-dasharray="4 4"/>
    <line x1="56" y1="472" x2="564" y2="472"/>
  </g>
  <g fill="rgba(255,255,255,0.52)" font-family="system-ui,sans-serif" font-size="10">
    <text x="48" y="118" text-anchor="end">168</text>
    <text x="48" y="258" text-anchor="end">108</text>
    <text x="48" y="398" text-anchor="end">48</text>
    <text x="48" y="476" text-anchor="end">0</text>
  </g>
  <g fill="${accent}" opacity="0.92">
    <!-- Front -->
    <circle cx="152" cy="144" r="28"/>
    <rect x="142" y="170" width="20" height="16" rx="6"/>
    <path d="M120 190 Q152 182 184 190 L176 258 L168 310 L136 310 L128 258 Z"/>
    <rect x="108" y="194" width="14" height="114" rx="7"/>
    <rect x="182" y="194" width="14" height="114" rx="7"/>
    <rect x="128" y="308" width="22" height="162" rx="11"/>
    <rect x="154" y="308" width="22" height="162" rx="11"/>
    <!-- Side -->
    <circle cx="308" cy="144" r="27"/>
    <rect x="299" y="170" width="18" height="16" rx="6"/>
    <path d="M286 190 C316 184, 330 220, 326 260 L330 310 L286 310 L290 258 Z"/>
    <rect x="294" y="308" width="26" height="162" rx="13"/>
    <!-- Back -->
    <circle cx="464" cy="144" r="28"/>
    <rect x="454" y="170" width="20" height="16" rx="6"/>
    <path d="M432 190 Q464 182 496 190 L488 258 L480 310 L448 310 L440 258 Z"/>
    <rect x="420" y="194" width="14" height="114" rx="7"/>
    <rect x="494" y="194" width="14" height="114" rx="7"/>
    <rect x="440" y="308" width="22" height="162" rx="11"/>
    <rect x="466" y="308" width="22" height="162" rx="11"/>
  </g>
  ${stripSvg}
  <rect x="30" y="28" width="152" height="34" rx="17" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
  <text x="106" y="50" font-family="system-ui,sans-serif" font-size="13" font-weight="700" letter-spacing="0.06em" fill="#ffffff" text-anchor="middle">BODY SHEET</text>
  <text x="152" y="506" font-family="system-ui,sans-serif" font-size="13" font-weight="700" fill="rgba(255,255,255,0.84)" text-anchor="middle">FRONT</text>
  <text x="308" y="506" font-family="system-ui,sans-serif" font-size="13" font-weight="700" fill="rgba(255,255,255,0.84)" text-anchor="middle">SIDE</text>
  <text x="464" y="506" font-family="system-ui,sans-serif" font-size="13" font-weight="700" fill="rgba(255,255,255,0.84)" text-anchor="middle">BACK</text>
  <text x="320" y="564" font-family="system-ui,sans-serif" font-size="30" font-weight="800" fill="#ffffff" text-anchor="middle">${escapeXml(title)}</text>
  <text x="320" y="596" font-family="system-ui,sans-serif" font-size="16" font-weight="500" fill="rgba(255,255,255,0.85)" text-anchor="middle">${escapeXml(subtitle)}</text>
</svg>`;
  }

  function createDemoCast() {
    const blobs = {
      asset_aria_face: svgToDataUrl(makeCardSvg({
        title: 'Aria',
        subtitle: 'Default Face · Silver Hair & Glasses',
        bg1: '#312e81',
        bg2: '#0f766e',
        accent: '#4f46e5',
        hair: '#dce6f2',
        hairHighlight: '#ffffff',
        eyeColor: '#d97706',
        glasses: true,
        pinColor: '#10b981',
        badge: 'FACE REF',
        swatches: ['#dce6f2', '#d97706', '#4f46e5', '#10b981']
      })),
      asset_aria_body: svgToDataUrl(makeBodySvg({
        title: 'Aria — Body Sheet',
        subtitle: '168 cm · Front / Side / Back',
        bg1: '#1e1b4b',
        bg2: '#115e59',
        accent: '#c7d2fe',
        swatches: ['#c7d2fe', '#dce6f2', '#4f46e5', '#10b981']
      })),
      asset_kael_face: svgToDataUrl(makeCardSvg({
        title: 'Kael',
        subtitle: 'Default Face · Espresso Hair',
        bg1: '#7c2d12',
        bg2: '#1e293b',
        accent: '#b45309',
        hair: '#3a2b27',
        hairHighlight: '#f59e0b',
        eyeColor: '#64748b',
        glasses: false,
        pinColor: '#fbbf24',
        badge: 'FACE REF',
        swatches: ['#3a2b27', '#64748b', '#b45309', '#fbbf24']
      })),
      asset_kael_profile: svgToDataUrl(makeProfileSvg({
        title: 'Kael',
        subtitle: 'Side Profile Reference',
        bg1: '#431407',
        bg2: '#0f172a',
        accent: '#d97706',
        hair: '#3a2b27',
        hairHighlight: '#f59e0b',
        eyeColor: '#64748b',
        badge: 'PROFILE REF',
        swatches: ['#3a2b27', '#64748b', '#d97706', '#fbbf24']
      }))
    };

    const characters = [
      normalizeCharacter({
        id: 'char_aria',
        name: 'Aria',
        aliases: ['Aria', '艾莉亚', 'アリア', '아리아', 'Starlight Archivist'],
        isDefault: true,
        identityBrief: {
          en: 'Young woman in her early 20s, 168 cm tall, slender-athletic build, long silver-white braided hair, amber eyes, calm scholarly presence.',
          zh: '20出头的年轻女性，身高 168 cm，修长匀称体态，银白色长编发，琥珀色眼瞳，沉静学者气质。',
          ja: '20代前半の若い女性、身長168cm、すらりとした均整の取れた体型、銀白の長い三つ編み、琥珀色の瞳、落ち着いた知的な佇まい。',
          ko: '20대 초반의 젊은 여성, 키 168cm, 늘씬하고 균형 잡힌 체형, 은백색 긴 땋은 머리, 호박색 눈동자, 차분하고 지적인 분위기.'
        },
        traits: [
          {
            id: 'trait_aria_hair',
            label: { en: 'Hair Color', zh: '发色', ja: '髪色', ko: '머리색' },
            defaultText: { en: 'silver-white hair', zh: '银白发色', ja: '銀白の髪', ko: '은백색 머리' },
            conflictKeywords: [
              'blonde', 'golden hair', 'black hair', 'red hair', 'brunette', 'pink hair',
              '金发', '黑发', '红发', '棕发', '粉发',
              '金髪', '黒髪', '赤髪', '茶髪', 'ピンク髪',
              '금발', '흑발', '적발', '갈색 머리', '핑크 머리'
            ]
          },
          {
            id: 'trait_aria_glasses',
            label: { en: 'Eyewear', zh: '眼镜', ja: '眼鏡', ko: '안경' },
            defaultText: { en: 'thin round silver-rimmed glasses', zh: '细银框圆眼镜', ja: '細い銀縁の丸眼鏡', ko: '얇은 은테 둥근 안경' },
            conflictKeywords: [
              'no glasses', 'without glasses', 'bare face', 'sunglasses',
              '不戴眼镜', '摘下眼镜', '无眼镜', '墨镜',
              'メガネなし', '眼鏡なし', '眼鏡を外す', 'サングラス',
              '안경 없음', '안경 벗고', '선글라스'
            ]
          }
        ],
        assets: [
          {
            id: 'asset_aria_face',
            slot: 'face',
            label: 'Aria Default Face',
            variantTag: 'default',
            triggerKeywords: [],
            defaultRule: 'always',
            role: { en: 'Aria primary face reference', zh: 'Aria 主正脸参考图', ja: 'Aria 正面顔リファレンス', ko: 'Aria 기본 정면 얼굴 참조' },
            scope: {
              en: 'Locks facial proportions and features only; do not copy clothing, pose, or plain card background.',
              zh: '仅锁定面部比例与五官特征；不照抄参考卡背景、服装或姿势。',
              ja: '顔立ちと比率のみ固定します。背景・衣装・ポーズはコピーしません。',
              ko: '얼굴 비율과 이목구비만 고정합니다. 배경, 의상, 포즈는 복사하지 않습니다.'
            },
            filename: 'aria-face-default.png',
            mimeType: 'image/png',
            sha256Prefix: 'aa1021'
          },
          {
            id: 'asset_aria_body',
            slot: 'body',
            label: 'Aria Body Sheet',
            variantTag: 'default',
            triggerKeywords: [],
            defaultRule: 'on_framing',
            role: { en: 'Aria 168 cm body proportion sheet', zh: 'Aria 168 cm 体型比例三视图', ja: 'Aria 168cm 体型三面図', ko: 'Aria 168cm 체형 삼면도' },
            scope: {
              en: 'Locks silhouette and height proportions only; design outfit and pose according to the scene.',
              zh: '仅锁定身高与轮廓比例；服装与姿势随本次场景设计。',
              ja: '身長とシルエット比率のみ固定し、衣装とポーズはシーンに合わせて設計します。',
              ko: '키와 실루엣 비율만 고정하며, 의상과 포즈는 장면에 맞게 구성합니다.'
            },
            filename: 'aria-body-sheet.png',
            mimeType: 'image/png',
            sha256Prefix: 'aa2042'
          }
        ]
      }),
      normalizeCharacter({
        id: 'char_kael',
        name: 'Kael',
        aliases: ['Kael', '凯尔', 'カエル', '카엘', 'Clockwork Navigator'],
        isDefault: false,
        identityBrief: {
          en: 'Man in his mid-20s, 182 cm tall, tousled dark espresso hair, steel-grey eyes, warm confident grin, brass compass lapel pin.',
          zh: '25岁左右的年轻男性，身高 182 cm，略带凌乱的深咖啡色短发，钢灰色眼瞳，自信松弛的气质。',
          ja: '20代半ばの若い男性、身長182cm、無造作なダークエスプレッソの短髪、スチールグレーの瞳、余裕ある笑み、真鍮の羅針盤ピン。',
          ko: '20대 중반의 젊은 남성, 키 182cm, 살짝 헝클어진 짙은 에스프레소 숏컷, 스틸 그레이 눈동자, 여유롭고 자신감 있는 미소, 황동 나침반 핀.'
        },
        traits: [
          {
            id: 'trait_kael_hair',
            label: { en: 'Hair Color', zh: '发色', ja: '髪色', ko: '머리색' },
            defaultText: { en: 'dark espresso hair', zh: '深咖啡色短发', ja: 'ダークエスプレッソの短髪', ko: '짙은 에스프레소 머리' },
            conflictKeywords: [
              'blonde', 'white hair', 'silver hair', 'blue hair',
              '金发', '白发', '银发', '蓝发',
              '金髪', '白髪', '銀髪', '青髪',
              '금발', '백발', '은발', '파란 머리'
            ]
          }
        ],
        assets: [
          {
            id: 'asset_kael_face',
            slot: 'face',
            label: 'Kael Default Face',
            variantTag: 'default',
            triggerKeywords: [],
            defaultRule: 'always',
            role: { en: 'Kael primary face reference', zh: 'Kael 主正脸参考图', ja: 'Kael 正面顔リファレンス', ko: 'Kael 기본 정면 얼굴 참조' },
            scope: {
              en: 'Locks facial bone structure and features only; do not copy clothing or card background.',
              zh: '仅锁定面部骨相与五官特征；不照抄服装或背景。',
              ja: '骨格と顔立ちのみ固定します。衣装やカード背景はコピーしません。',
              ko: '얼굴 골격과 이목구비만 고정합니다. 의상이나 카드 배경은 복사하지 않습니다.'
            },
            filename: 'kael-face-default.png',
            mimeType: 'image/png',
            sha256Prefix: 'bb3011'
          },
          {
            id: 'asset_kael_profile',
            slot: 'profile',
            label: 'Kael Side Profile',
            variantTag: 'default',
            triggerKeywords: ['side profile', 'profile', '侧脸', '侧面', '横顔', '側面', '옆모습', '옆얼굴', '측면'],
            defaultRule: 'on_framing',
            role: { en: 'Kael side profile reference', zh: 'Kael 侧脸轮廓参考图', ja: 'Kael 横顔リファレンス', ko: 'Kael 옆모습 윤곽 참조' },
            scope: {
              en: 'Guides jawline, nose bridge, and profile silhouette only.',
              zh: '仅用于锚定鼻梁、下颌线与侧脸轮廓。',
              ja: '鼻筋・顎のライン・横顔のシルエットのみ参照します。',
              ko: '콧날, 턱선, 옆모습 실루엣을 맞추는 데만 사용합니다.'
            },
            filename: 'kael-profile-default.png',
            mimeType: 'image/png',
            sha256Prefix: 'bb4022'
          }
        ]
      })
    ];

    return { characters, blobs };
  }

  async function installDemoCast(customStore) {
    const state = await loadState(customStore);
    const demo = createDemoCast();
    const byId = new Map(state.characters.map((c) => [c.id, c]));
    const demoAssetDims = {
      asset_aria_face: [512, 640],
      asset_aria_body: [640, 640],
      asset_kael_face: [512, 640],
      asset_kael_profile: [512, 640]
    };
    let added = 0;
    for (const demoChar of demo.characters) {
      const existing = byId.get(demoChar.id);
      if (!existing) {
        state.characters.push(demoChar);
        added += 1;
      } else if (Array.isArray(existing.assets)) {
        // Upgrade stale .svg demo asset metadata in place to .png
        const demoAssets = new Map(demoChar.assets.map((a) => [a.id, a]));
        for (const asset of existing.assets) {
          const fresh = demoAssets.get(asset.id);
          if (fresh && (/\.svg$/i.test(asset.filename || '') || asset.mimeType === 'image/svg+xml')) {
            asset.filename = fresh.filename;
            asset.mimeType = fresh.mimeType;
          }
        }
      }
    }
    for (const [assetId, svgDataUrl] of Object.entries(demo.blobs)) {
      const [w, h] = demoAssetDims[assetId] || [512, 640];
      const rasterUrl = await svgDataUrlToPngDataUrl(svgDataUrl, w, h);
      await saveAssetBlob(assetId, rasterUrl, customStore);
    }
    await saveState(state, customStore);
    return { state, added };
  }

  async function exportBackup(customStore) {
    const state = await loadState(customStore);
    const blobs = {};
    for (const char of state.characters) {
      for (const asset of char.assets) {
        const dataUrl = await getAssetBlob(asset.id, customStore);
        if (dataUrl) blobs[asset.id] = dataUrl;
      }
    }
    return {
      format: 'castdeck-backup-v1',
      exportedAt: new Date().toISOString(),
      state,
      blobs
    };
  }

  async function importBackup(payload, customStore) {
    if (!payload || typeof payload !== 'object' || !payload.state) {
      throw new Error('Invalid CastDeck backup file.');
    }
    const state = normalizeState(payload.state);
    const blobs = payload.blobs && typeof payload.blobs === 'object' ? payload.blobs : {};
    for (const [assetId, dataUrl] of Object.entries(blobs)) {
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) {
        await saveAssetBlob(assetId, dataUrl, customStore);
      }
    }
    await saveState(state, customStore);
    return state;
  }

  return {
    STATE_KEY,
    BLOB_PREFIX,
    defaultSettings,
    defaultState,
    normalizeSettings,
    normalizeState,
    normalizeCharacter,
    normalizeTrait,
    normalizeAsset,
    normalizeKeywords,
    loadState,
    saveState,
    saveAssetBlob,
    getAssetBlob,
    deleteAssetBlob,
    sha256Prefix,
    createDemoCast,
    installDemoCast,
    exportBackup,
    importBackup
  };
});
