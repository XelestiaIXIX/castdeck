(function exposeConflictCard(root, factory) {
  const i18n = (root && root.CastDeckI18n)
    || (typeof require === 'function' ? require('./i18n.js') : null);
  const api = factory(root, i18n);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CastDeckConflictCard = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function createConflictCard(root, i18n) {
  'use strict';

  const CARD_ID = 'castdeck-conflict-card';
  const NUMBERS = '①②③④⑤⑥⑦⑧⑨⑩';

  function tr(key, vars, lang) {
    return i18n ? i18n.t(key, vars, lang) : key;
  }

  function makeEl(doc, tag, css, text) {
    const node = doc.createElement(tag);
    if (css) node.style.cssText = css;
    if (text != null) node.textContent = text;
    return node;
  }

  function pillCss(active) {
    return [
      'display:block', 'width:100%', 'text-align:left', 'margin-top:5px', 'padding:7px 10px',
      'border-radius:9px', 'cursor:pointer', 'font:12px/1.45 system-ui,-apple-system,sans-serif',
      'color:#f8fafc', 'transition:background .15s,border-color .15s',
      active
        ? 'background:#065f46;border:1px solid #34d399'
        : 'background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.22)'
    ].join(';');
  }

  function open(conflicts, doc, meta = {}) {
    const d = doc || root.document;
    const lang = ['en', 'zh', 'ja', 'ko'].includes(meta.lang) ? meta.lang : 'en';

    return new Promise((resolve) => {
      const existing = d.getElementById(CARD_ID);
      if (existing) existing.remove();

      const choices = {};
      const card = makeEl(d, 'div', [
        'position:fixed', 'right:20px', 'bottom:116px', 'z-index:2147483647',
        'width:min(440px, calc(100vw - 32px))', 'max-height:64vh', 'overflow:auto',
        'padding:14px 16px', 'border-radius:14px',
        'background:#0f172a', 'color:#f8fafc',
        'border:1px solid rgba(148,163,184,.3)',
        'font:13px/1.5 system-ui,-apple-system,sans-serif',
        'box-shadow:0 16px 40px rgba(0,0,0,.42)'
      ].join(';'));
      card.id = CARD_ID;
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-label', tr('conflictTitle', { count: conflicts.length }, lang));

      const header = makeEl(d, 'div', 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px');
      header.appendChild(makeEl(d, 'span', 'font-weight:700;font-size:13.5px', tr('conflictTitle', { count: conflicts.length }, lang)));

      if (meta && meta.source === 'ai') {
        const badge = makeEl(
          d, 'span',
          'padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;background:#064e3b;color:#a7f3d0;border:1px solid #34d399;white-space:nowrap',
          tr('conflictBadgeAi', { model: meta.model || 'AI' }, lang)
        );
        badge.dataset.conflictSource = 'ai';
        header.appendChild(badge);
      } else if (meta && meta.source === 'local' && meta.showFallbackBanner) {
        const badge = makeEl(
          d, 'span',
          'padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;background:#451a03;color:#fde68a;border:1px solid #f59e0b;white-space:nowrap',
          tr('conflictBadgeLocal', {}, lang)
        );
        badge.dataset.conflictSource = 'local';
        header.appendChild(badge);
      }
      card.appendChild(header);

      if (meta && meta.source === 'local' && meta.showFallbackBanner) {
        const banner = makeEl(
          d, 'div',
          'margin-bottom:10px;padding:7px 10px;border-radius:8px;background:rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.42);color:#fde68a;font-size:12px;line-height:1.4',
          tr('conflictAiBanner', { reason: meta.fallbackReason || 'error' }, lang)
        );
        card.appendChild(banner);
      }

      conflicts.forEach((conflict, index) => {
        choices[conflict.id] = 'original';
        const row = makeEl(d, 'div', 'margin-top:10px;padding-top:10px;border-top:1px solid rgba(148,163,184,.18)');
        const num = NUMBERS[index] || `${index + 1}.`;
        const againstPart = conflict.against ? ` ↔ ${conflict.against}` : '';
        row.appendChild(makeEl(d, 'div', 'font-weight:600', `${num} ${conflict.label}: "${conflict.match}"${againstPart}`));

        if (Array.isArray(conflict.others) && conflict.others.length) {
          row.appendChild(makeEl(d, 'div', 'font-size:12px;opacity:.76;margin-top:2px', tr('conflictOthers', { others: conflict.others.join(', ') }, lang)));
        }

        const labels = {
          original: tr('conflictOriginal', { effect: conflict.originalEffect || tr('conflictOriginalEffect', {}, lang) }, lang),
          default: tr('conflictDefault', {
            effect: conflict.defaultEffect || tr('conflictDefaultEffect', {}, lang),
            text: (conflict.removal && conflict.removal.text) || conflict.match
          }, lang)
        };

        const pair = {};
        for (const choice of ['original', 'default']) {
          const btn = makeEl(d, 'button', pillCss(choice === 'original'), labels[choice]);
          btn.type = 'button';
          btn.dataset.conflict = conflict.id;
          btn.dataset.choice = choice;
          btn.setAttribute('aria-pressed', choice === 'original' ? 'true' : 'false');
          btn.addEventListener('click', () => {
            choices[conflict.id] = choice;
            for (const [key, other] of Object.entries(pair)) {
              other.setAttribute('aria-pressed', key === choice ? 'true' : 'false');
              other.style.cssText = pillCss(key === choice);
            }
          });
          pair[choice] = btn;
          row.appendChild(btn);
        }
        card.appendChild(row);
      });

      const bar = makeEl(d, 'div', 'display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-top:14px');
      const finish = (value) => {
        card.remove();
        resolve(value);
      };

      const cancelBtn = makeEl(d, 'button', 'padding:6px 14px;border-radius:999px;border:1px solid rgba(148,163,184,.4);background:transparent;color:#e2e8f0;font-size:12px;cursor:pointer', tr('conflictCancel', {}, lang));
      cancelBtn.type = 'button';
      cancelBtn.dataset.action = 'cancel';
      cancelBtn.addEventListener('click', () => finish(null));

      const allDefaultBtn = makeEl(d, 'button', 'padding:6px 14px;border-radius:999px;border:1px solid #34d399;background:#065f46;color:#ecfdf5;font-size:12px;font-weight:600;cursor:pointer', tr('conflictAllDefault', {}, lang));
      allDefaultBtn.type = 'button';
      allDefaultBtn.dataset.action = 'all-default';
      allDefaultBtn.addEventListener('click', () => {
        const all = {};
        for (const c of conflicts) all[c.id] = 'default';
        finish(all);
      });

      const goBtn = makeEl(d, 'button', 'padding:6px 16px;border-radius:999px;border:0;background:#f8fafc;color:#0f172a;font-size:12px;font-weight:700;cursor:pointer', tr('conflictContinue', {}, lang));
      goBtn.type = 'button';
      goBtn.dataset.action = 'continue';
      goBtn.addEventListener('click', () => finish({ ...choices }));

      bar.appendChild(cancelBtn);
      bar.appendChild(allDefaultBtn);
      bar.appendChild(goBtn);
      card.appendChild(bar);
      (d.body || d.documentElement).appendChild(card);
    });
  }

  return { open, CARD_ID };
});
