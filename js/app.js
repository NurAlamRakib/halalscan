/* ==========================================================================
   HalalScan app.js — UI, scanner lifecycle, history, guide and routing
   Vanilla JS. No build step, no dependencies beyond the local vendor bundle.
   ========================================================================== */
(function () {
  'use strict';

  const A = window.HalalAnalyzer;
  const Rules = window.HalalRules;
  const Off = window.HalalOff;
  const Demos = window.HalalDemos || { products: {} };

  const APP_URL = 'https://nuralamrakib.github.io/halalscan/';
  const REPO_URL = 'https://github.com/NurAlamRakib/halalscan';
  const OFF_PRODUCT_URL = 'https://world.openfoodfacts.org/product/';
  const OFF_ADD_URL = 'https://world.openfoodfacts.org/cgi/product.pl?type=add&code=';
  const STORAGE_KEY = 'halalscan.history.v1';
  const MAX_HISTORY = 24;
  const VIEWS = ['scan', 'guide', 'recent', 'about'];
  const STATUS_SHORT = { haram: 'Avoid', doubtful: 'Check', likely_halal: 'No flags', unknown: 'Unknown' };
  const STATUS_ICON = { haram: 'x-circle', doubtful: 'alert', likely_halal: 'check-circle', unknown: 'help' };

  const state = {
    view: 'scan',
    currentResult: null,
    currentContext: null,
    scanMode: 'idle', // idle | starting | camera | file | stopping
    scanner: null,
    scanSession: 0,
    scanBusy: false,
    lookupAbort: null,
    lookupSeq: 0,
    deferredInstallPrompt: null,
    guideQuery: '',
    guideLevel: 'all',
    history: [],
    clearArmed: false,
    clearTimer: null,
    lastFocusBeforeDialog: null,
    ocrJob: 0,
    ocrBusy: false,
    ocrWorker: null,
    ocrPreviewUrl: null
  };

  const els = {};

  /* ---------------------------------------------------------------------- *
   * Small utilities
   * ---------------------------------------------------------------------- */
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function icon(name, extraClass) {
    return '<svg class="icon' + (extraClass ? ' ' + extraClass : '') + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function prefersReducedMotion() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function safeImageUrl(raw) {
    if (!raw) return '';
    const value = String(raw).trim();
    // Bundled demo thumbnails are local, trusted assets.
    if (/^\.\/assets\//.test(value)) return value;
    if (/^\/?assets\//.test(value)) return './' + value.replace(/^\/+/, '');
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
      if (!/(^|\.)openfoodfacts\.org$/i.test(url.hostname)) return '';
      return url.href;
    } catch (err) {
      return '';
    }
  }

  function formatLongDate(timestampSeconds) {
    if (!timestampSeconds) return '';
    const d = new Date(Number(timestampSeconds) * 1000);
    if (Number.isNaN(d.getTime())) return '';
    try {
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch (err) {
      return d.toISOString().slice(0, 10);
    }
  }

  function formatRelative(timestamp) {
    const diff = Date.now() - Number(timestamp || 0);
    if (!Number.isFinite(diff) || diff < 0) return '';
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return mins + ' min ago';
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + (hrs === 1 ? ' hr ago' : ' hrs ago');
    if (hrs < 48) return 'Yesterday';
    const d = new Date(Number(timestamp));
    try {
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch (err) {
      return '';
    }
  }

  function truncate(text, max) {
    const s = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if (s.length <= max) return s;
    return s.slice(0, max - 1).trimEnd() + '…';
  }

  function vibrate(ms) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (err) {
      /* vibration is a nice-to-have */
    }
  }

  /* ---------------------------------------------------------------------- *
   * Toast
   * ---------------------------------------------------------------------- */
  let toastTimer = null;
  function showToast(message, type, duration) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.className = 'toast' + (type === 'error' ? ' toast--error' : type === 'success' ? ' toast--success' : '');
    els.toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      els.toast.hidden = true;
    }, duration || 4200);
  }

  /* ---------------------------------------------------------------------- *
   * Navigation / views
   * ---------------------------------------------------------------------- */
  function viewFromHash() {
    const name = window.location.hash.replace(/^#\/?/, '').trim();
    return VIEWS.indexOf(name) !== -1 ? name : 'scan';
  }

  function setActiveNav(view) {
    document.querySelectorAll('[data-nav]').forEach(function (link) {
      const active = link.getAttribute('data-nav') === view;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function showView(view, options) {
    const opts = options || {};
    if (VIEWS.indexOf(view) === -1) view = 'scan';
    state.view = view;
    document.querySelectorAll('.view').forEach(function (section) {
      section.hidden = section.id !== view;
    });
    setActiveNav(view);
    if (state.scanMode !== 'idle' && view !== 'scan') stopCamera(true);
    if (view === 'recent') renderHistory();
    if (!opts.keepScroll) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }

  function handleNavClick(link) {
    // Hash links normally trigger `hashchange`. Clicking the link for the view
    // you are already on does not fire it, so handle that case explicitly.
    const href = link.getAttribute('href') || '';
    if (!/^#(scan|guide|recent|about)$/.test(href)) return;
    const target = href.slice(1);
    if (viewFromHash() === target) showView(target);
  }

  /* ---------------------------------------------------------------------- *
   * Results: shared display helpers
   * ---------------------------------------------------------------------- */
  function displayInfo(result, ctx) {
    const c = ctx || {};
    if (c.kind === 'manual') {
      return {
        name: c.manualName || 'Pasted ingredient label',
        brandLine: 'Checked offline on this device',
        sourceLabel: 'Offline check · pasted label',
        image: '',
        code: '',
        sourceUrl: ''
      };
    }
    const image = safeImageUrl(result.image) || safeImageUrl(c.rawProduct && (c.rawProduct.image_front_url || c.rawProduct.image_url));
    return {
      name: result.productName || ('Product ' + (c.barcode || '')),
      brandLine: [result.brand, result.quantity].filter(Boolean).join(' · ') || (c.demoMeta && c.demoMeta.label) || 'Brand not listed',
      sourceLabel: c.isDemo ? 'Demo snapshot · offline' : (c.fromHistory ? 'Saved check · Open Food Facts' : 'Live product · Open Food Facts'),
      image: image,
      code: c.barcode || result.barcode || '',
      sourceUrl: (c.barcode || result.barcode) ? OFF_PRODUCT_URL + encodeURIComponent(c.barcode || result.barcode) : ''
    };
  }

  function claimHtml(result, ctx) {
    if (ctx.kind === 'manual') return '';
    const claims = result.claims || {};
    let html = '';
    if (claims.hasHalalClaim) {
      html +=
        '<div class="claim-banner">' +
        icon('shield-check') +
        '<div><strong>Halal label claim found in Open Food Facts</strong>' +
        '<p>This is community-entered label data, not a verified certificate. Check the certifier, certificate number and product scope on the pack — and still review any findings below.</p></div></div>';
    }
    const chips = [];
    if (claims.hasVeganClaim) chips.push('<span class="claim-chip">' + icon('leaf') + 'Community label: Vegan</span>');
    else if (claims.hasVegetarianClaim) chips.push('<span class="claim-chip">' + icon('leaf') + 'Community label: Vegetarian</span>');
    if (chips.length) {
      chips.push('<span class="claim-chip claim-chip--note">Community labels are not a halal certificate</span>');
      html += '<div class="claim-chips">' + chips.join('') + '</div>';
    }
    return html;
  }

  function flagCardHtml(flag) {
    const isHaram = flag.level === 'haram';
    const levelLabel = isHaram ? 'Avoid' : 'Check';
    const levelClass = isHaram ? 'haram' : 'check';
    const quote = truncate(flag.clause || flag.matched || '', 190);
    return (
      '<article class="flag-card flag-card--' + levelClass + '">' +
      '<div class="flag-head">' +
      '<span class="flag-level flag-level--' + levelClass + '">' + icon(isHaram ? 'x-circle' : 'alert') + levelLabel + '</span>' +
      '<h4>' + esc(flag.name) + '</h4>' +
      (flag.code ? '<span class="code-pill">' + esc(flag.code) + '</span>' : '') +
      '</div>' +
      '<p class="flag-reason">' + esc(flag.reason) + '</p>' +
      (quote ? '<p class="flag-found"><span class="mini-label">On the label</span><span class="flag-quote">“' + esc(quote) + '”</span></p>' : '') +
      '<p class="flag-advice">' + icon('arrow-right') + '<span>' + esc(flag.advice) + '</span></p>' +
      (flag.codeNote ? '<p class="flag-note">' + esc(flag.codeNote) + '</p>' : '') +
      '</article>'
    );
  }

  function nextSteps(result) {
    if (result.status === 'haram') {
      return [
        'Avoid this product while it lists the flagged ingredient.',
        'Read the quoted clause and the full ingredient list yourself.',
        'If the label or data looks different, report it so we can correct it.'
      ];
    }
    if (result.status === 'doubtful') {
      return [
        'Check the pack for a trusted halal certificate covering the flagged item(s).',
        'Ask the manufacturer about the source, or ask a scholar you trust.',
        'If you need certainty, choose a certified or clearly plant-based alternative.'
      ];
    }
    return [
      'If you need certainty, look for a trusted halal certificate on the pack.',
      'Read the full ingredient list below for anything our rules may have missed.',
      'Report a problem if you spot an ingredient that should be flagged.'
    ];
  }

  function reportUrl(result, ctx) {
    const info = displayInfo(result, ctx);
    const flags = result.flags.map(function (f) {
      return f.name + ' (' + f.level + ')';
    });
    const lines = [
      '### Product',
      '- Name: ' + info.name,
      info.code ? '- Barcode: ' + info.code : '- Barcode: (not applicable)',
      '- Source: ' + (ctx.isDemo ? 'Built-in demo snapshot' : ctx.kind === 'manual' ? 'Pasted ingredient label' : 'Open Food Facts'),
      '- HalalScan status: ' + result.verdict,
      '- Flagged rules: ' + (flags.length ? flags.join(', ') : 'None'),
      '',
      '### What looks wrong?',
      '<!-- Describe what the label actually says and why the result seems wrong. -->',
      '',
      '### Evidence',
      '<!-- Attach a clear photo of the ingredient list if you can. -->'
    ];
    if (ctx.kind === 'manual' && ctx.rawText) {
      lines.push('', '### Pasted ingredients', ctx.rawText.slice(0, 1200));
    }
    return REPO_URL + '/issues/new?title=' + encodeURIComponent('Data correction: ' + info.name + (info.code ? ' (' + info.code + ')' : '')) + '&body=' + encodeURIComponent(lines.join('\n'));
  }

  function productThumbHtml(image, alt) {
    const safe = safeImageUrl(image);
    if (safe) {
      return '<div class="product-thumb"><span class="thumb-fallback" aria-hidden="true">' + icon('file') + '</span><img class="js-product-img" src="' + esc(safe) + '" alt="' + esc(alt || '') + '" loading="lazy" referrerpolicy="no-referrer" data-fallback-icon="file"></div>';
    }
    return '<div class="product-thumb" aria-hidden="true">' + icon('file') + '</div>';
  }

  function renderResult(result, ctx) {
    const context = Object.assign(
      { kind: 'product', isDemo: false, manualName: '', source: 'live', rawProduct: null, rawText: '', barcode: '', demoMeta: null, fromHistory: false },
      ctx || {}
    );
    state.currentResult = result;
    state.currentContext = context;

    if (result.status === 'unknown') {
      renderUnknownState(result, context);
      return;
    }

    const info = displayInfo(result, context);
    const isManual = context.kind === 'manual';
    const isDemo = context.isDemo;
    const countFlags = result.flags.length;
    const countLabel = countFlags + ' finding' + (countFlags === 1 ? '' : 's');
    const demoBlurbRaw = String((context.demoMeta && context.demoMeta.blurb) || 'Built-in example for offline testing.').trim();
    const demoBlurb = /[.!?]$/.test(demoBlurbRaw) ? demoBlurbRaw : demoBlurbRaw + '.';
    const demoNote = isDemo
      ? '<div class="data-note"><svg class="icon" aria-hidden="true"><use href="#i-info"></use></svg><div><strong>Demo snapshot.</strong> ' +
        esc(demoBlurb) +
        ' Captured 26 Dec 2026 from Open Food Facts. Use <em>Check live data</em> for the current record.</div></div>'
      : '';
    const partialNote =
      result.dataQuality === 'partial'
        ? '<div class="data-note data-note--amber">' + icon('alert') + '<div><strong>Partial data.</strong> Open Food Facts has additive tags for this product but no full ingredient list. Only those tags were checked' +
          (result.additiveTags && result.additiveTags.length ? ' (' + esc(result.additiveTags.join(', ')) + ')' : '') +
          '. Treat this result as incomplete.</div></div>'
        : '';

    let findingsHtml;
    if (countFlags > 0) {
      findingsHtml =
        '<section class="result-block" aria-label="Findings">' +
        '<div class="block-heading"><h3>' + (result.haramCount > 0 ? 'Why you should avoid it' : 'Why these need checking') + '</h3><span class="block-meta">' + countLabel + ' · ' + result.rulesChecked + ' rules checked</span></div>' +
        '<div class="flag-list">' + result.flags.map(flagCardHtml).join('') + '</div>' +
        '</section>';
    } else {
      findingsHtml =
        '<section class="result-block" aria-label="Findings">' +
        '<div class="clear-card"><span class="clear-icon" aria-hidden="true">' + icon('check') + '</span>' +
        '<div><h3>Nothing in this ingredient list triggered a rule</h3>' +
        '<p>We checked ' + result.rulesChecked + ' rule groups covering pork, intoxicating drinks, blood, gelatin, emulsifiers, enzymes, flavourings, alcohol carriers and more. No rule matched. That makes it <strong>likely halal</strong> — not certified.</p></div></div>' +
        '</section>';
    }

    const ingredientsHtml = result.ingredientsText
      ? '<details class="ingredients-panel" open>' +
        '<summary><span class="summary-title">' + icon('file') + 'Full ingredient list</span><span class="summary-meta">' + (isManual ? 'Pasted by you' : 'From Open Food Facts') + '</span>' + icon('chevron-down', 'summary-chevron') + '</summary>' +
        '<div class="ingredients-body"><p class="ingredients-text">' + esc(result.ingredientsText) + '</p>' +
        '<p class="ingredient-note">' + (isManual ? 'Offline check of the text you pasted. Spelling, missing lines or translation can change the result.' : 'Community-contributed data can be incomplete or out of date. Compare it with the pack in your hand.') + '</p></div>' +
        '</details>'
      : '';
    const additivesHtml =
      result.dataQuality === 'partial' && result.additiveTags && result.additiveTags.length
        ? '<details class="ingredients-panel"><summary><span class="summary-title">' + icon('file') + 'Additive tags checked</span><span class="summary-meta">Partial data</span>' + icon('chevron-down', 'summary-chevron') + '</summary><div class="ingredients-body"><p class="ingredients-text">' + esc(result.additiveTags.join(', ')) + '</p></div></details>'
        : '';

    const updatedText = isManual
      ? 'No product record was fetched for this check.'
      : isDemo
        ? 'Demo snapshot captured 26 Dec 2026.'
        : result.lastModified
          ? 'Ingredient data last updated on Open Food Facts: ' + esc(formatLongDate(result.lastModified)) + '.'
          : 'Ingredient data from Open Food Facts.';
    const footerLine = isManual
      ? 'You pasted this list. A missing line or a typo can change the result.'
      : 'Product data from Open Food Facts contributors (ODbL). ' + updatedText;

    const steps = nextSteps(result).map(function (step) {
      return '<li>' + icon('check-circle') + '<span>' + esc(step) + '</span></li>';
    }).join('');

    const asideActions = [];
    if (isDemo) {
      asideActions.push('<button class="btn btn-primary" type="button" data-action="check-live" data-code="' + esc(info.code) + '">' + icon('refresh') + 'Check live data</button>');
      asideActions.push('<button class="btn btn-secondary" type="button" data-action="scan-another">' + icon('camera') + 'Scan another</button>');
    } else {
      asideActions.push('<button class="btn btn-primary" type="button" data-action="scan-another">' + icon('camera') + 'Scan another</button>');
    }
    asideActions.push('<button class="btn btn-secondary" type="button" data-action="share">' + icon('share') + 'Share result</button>');
    asideActions.push('<a class="btn btn-ghost" href="' + esc(reportUrl(result, context)) + '" target="_blank" rel="noopener">' + icon('flag') + 'Report a problem</a>');

    const html =
      '<article class="result-card result--' + esc(result.status) + (isDemo ? ' is-demo' : '') + '">' +
      '<header class="result-banner">' +
      '<span class="result-banner-icon" aria-hidden="true">' + icon(STATUS_ICON[result.status] || 'info') + '</span>' +
      '<div class="result-banner-copy">' +
      '<div class="result-banner-tags"><span class="badge badge--' + esc(result.status) + '">' + esc(result.badge) + '</span>' +
      (isDemo ? '<span class="snapshot-chip">Demo snapshot</span>' : '') +
      (context.fromHistory ? '<span class="snapshot-chip">Saved locally</span>' : '') +
      '</div>' +
      '<h2>' + esc(result.verdict) + '</h2>' +
      '<p>' + esc(result.summary) + '</p>' +
      '</div>' +
      '</header>' +
      '<div class="result-grid">' +
      '<div class="result-main">' +
      '<div class="product-row">' +
      productThumbHtml(info.image, info.name) +
      '<div class="product-meta">' +
      '<span class="result-kicker">' + esc(info.sourceLabel) + '</span>' +
      '<h3>' + esc(info.name) + '</h3>' +
      '<p class="product-sub">' + esc(info.brandLine) + '</p>' +
      '<div class="product-tags">' +
      (info.code ? '<span class="tag">' + icon('barcode') + esc(info.code) + '</span>' : '') +
      (info.sourceUrl ? '<a class="tag tag-link" href="' + esc(info.sourceUrl) + '" target="_blank" rel="noopener">Open Food Facts ' + icon('external') + '</a>' : '') +
      '</div>' +
      '</div>' +
      '</div>' +
      claimHtml(result, context) +
      demoNote +
      partialNote +
      findingsHtml +
      ingredientsHtml +
      additivesHtml +
      '<p class="result-disclaimer">' + icon('info') + '<span>' + esc(result.disclaimer) + ' ' + esc(footerLine) + '</span></p>' +
      '</div>' +
      '<aside class="result-aside">' +
      '<div class="aside-card">' +
      '<span class="section-kicker">What to do next</span>' +
      '<ul class="next-steps">' + steps + '</ul>' +
      '<div class="aside-actions">' + asideActions.join('') + '</div>' +
      '</div>' +
      '<div class="aside-note">' + icon('info') + '<p><strong>Remember:</strong> a “no flags” result only means our rulebook didn’t match this ingredient list. It is not a fatwa, certificate or guarantee of halal status.</p></div>' +
      '</aside>' +
      '</div>' +
      '</article>';

    els.resultSection.innerHTML = html;
    els.resultSection.hidden = false;
    bindImageFallbacks(els.resultSection);
    scrollToResult();

    if (!context.fromHistory) {
      if (isManual) addManualHistory(result, context);
      else addProductHistory(result, context);
    }
  }

  function renderUnknownState(result, ctx) {
    const info = displayInfo(result, ctx);
    const tags = result.additiveTags || [];
    const hasTags = tags.length > 0;
    const title = hasTags ? 'No full ingredient list — only additives checked' : 'No ingredient list added yet';
    const message = hasTags
      ? 'Open Food Facts lists additive tags for this product (' + tags.join(', ') + '), but no complete ingredient list. None of those tags triggered a rule — that still is not enough to call it likely halal. Photograph or paste the full ingredient list from the pack to check it.'
      : 'Open Food Facts has this product, but no ingredient list has been added yet. Photograph the ingredient label and HalalScan will read it on-device, or paste the ingredients from the pack in your hand.';
    const productLine = [info.name, info.code].filter(Boolean).join(' · ');
    const html =
      '<article class="result-card result-state result-state--unknown">' +
      '<div class="state-inner">' +
      '<span class="state-icon state-icon--neutral" aria-hidden="true">' + icon('file') + '</span>' +
      '<span class="section-kicker">Product found · incomplete data</span>' +
      '<h2>' + esc(title) + '</h2>' +
      '<p>' + esc(message) + '</p>' +
      (productLine ? '<p class="state-small">' + esc(productLine) + '</p>' : '') +
      '<div class="state-actions">' +
      '<button class="btn btn-primary" type="button" data-action="open-ocr">' + icon('text-scan') + 'Read label photo instead</button>' +
      '<button class="btn btn-secondary" type="button" data-action="paste-manual" data-name="' + esc(result.productName || '') + '">' + icon('file') + 'Paste ingredients</button>' +
      (info.sourceUrl ? '<a class="btn btn-ghost" href="' + esc(info.sourceUrl) + '" target="_blank" rel="noopener">' + icon('external') + 'Open on Open Food Facts</a>' : '') +
      '</div>' +
      (info.code ? '<p class="state-small">Barcode ' + esc(info.code) + ' · Reading a label photo works on-device and offline after first use.</p>' : '') +
      '</div>' +
      '</article>';
    els.resultSection.innerHTML = html;
    els.resultSection.hidden = false;
    scrollToResult();
  }

  function scrollToResult() {
    if (!els.resultSection || els.resultSection.hidden) return;
    window.requestAnimationFrame(function () {
      els.resultSection.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    });
  }

  function bindImageFallbacks(root) {
    if (!root) return;
    root.querySelectorAll('img.js-product-img').forEach(function (img) {
      function fail() {
        const wrap = img.parentElement;
        if (!wrap || wrap.dataset.failed === '1') return;
        wrap.dataset.failed = '1';
        const iconName = img.getAttribute('data-fallback-icon') || 'file';
        img.remove();
        wrap.innerHTML = icon(iconName);
      }
      img.addEventListener('error', fail, { once: true });
      if (img.complete && img.naturalWidth === 0) fail();
    });
  }

  /* ---------------------------------------------------------------------- *
   * Loading & error states for lookups
   * ---------------------------------------------------------------------- */
  function showLoadingState(code) {
    state.currentResult = null;
    state.currentContext = null;
    els.resultSection.innerHTML =
      '<article class="result-card result-state result-state--loading" role="status">' +
      '<div class="state-inner">' +
      '<div class="orbit-spinner" aria-hidden="true"><span></span></div>' +
      '<span class="section-kicker">Looking up product</span>' +
      '<h2>Checking barcode <span class="mono">' + esc(code) + '</span>…</h2>' +
      '<p>Fetching the ingredient list from Open Food Facts.</p>' +
      '<div class="skeleton-lines" aria-hidden="true"><span></span><span></span><span></span></div>' +
      '</div>' +
      '</article>';
    els.resultSection.hidden = false;
    scrollToResult();
  }

  function showLookupError(err, code) {
    state.currentResult = null;
    state.currentContext = null;
    const kind = (err && err.kind) || 'network';
    let kicker = 'Connection problem';
    let title = 'Couldn’t reach Open Food Facts';
    let message = (err && err.message) || 'The lookup failed. Check your connection and try again.';
    let iconName = 'wifi-off';
    let iconClass = 'state-icon--warn';
    let actions = '';
    let small = 'Your scans stay private. Only the barcode number is sent to Open Food Facts.';

    if (kind === 'not_found') {
      kicker = 'Product not found';
      title = 'No match for ' + code + ' yet';
      message = 'Open Food Facts is community-built and doesn’t have every product — coverage is limited for many products sold in China and some other countries. Photograph the ingredient list and HalalScan will read it on-device (Chinese, English, Bengali and more), or paste the text.';
      iconName = 'search';
      iconClass = 'state-icon--neutral';
      actions =
        '<button class="btn btn-primary" type="button" data-action="open-ocr">' + icon('text-scan') + 'Read label photo instead</button>' +
        '<button class="btn btn-secondary" type="button" data-action="paste-manual" data-name="">' + icon('file') + 'Paste ingredients</button>' +
        '<button class="btn btn-ghost" type="button" data-action="retry-barcode" data-code="' + esc(code) + '">' + icon('refresh') + 'Try again</button>' +
        '<a class="btn btn-ghost" href="' + esc(OFF_ADD_URL + encodeURIComponent(code)) + '" target="_blank" rel="noopener">' + icon('external') + 'Add to Open Food Facts</a>';
      small = 'The label photo stays on your phone. For best OCR results choose the label’s language, fill the frame, and review the extracted text before checking.';
    } else if (kind === 'invalid_barcode') {
      kicker = 'Check the number';
      title = 'That barcode doesn’t look right';
      message = (err && err.message) || 'A barcode should contain 8, 12, 13 or 14 digits with a valid check digit.';
      iconName = 'keypad';
      iconClass = 'state-icon--warn';
      actions =
        '<button class="btn btn-primary" type="button" data-action="edit-barcode" data-code="' + esc(code || '') + '">' + icon('keypad') + 'Edit barcode</button>' +
        '<button class="btn btn-secondary" type="button" data-action="paste-manual" data-name="">' + icon('file') + 'Paste ingredients instead</button>';
      small = 'Tip: the barcode is the striped code with digits underneath — not a QR code.';
    } else {
      if (kind === 'busy') {
        kicker = 'Open Food Facts is busy';
        title = 'A short pause, then try again';
      } else if (kind === 'timeout') {
        kicker = 'The lookup timed out';
        title = 'Open Food Facts took too long';
      } else if (kind === 'bad_response' || kind === 'server') {
        kicker = 'Unexpected response';
        title = 'Open Food Facts had a hiccup';
      }
      actions =
        '<button class="btn btn-primary" type="button" data-action="retry-barcode" data-code="' + esc(code) + '">' + icon('refresh') + 'Try again</button>' +
        '<button class="btn btn-secondary" type="button" data-action="paste-manual" data-name="">' + icon('file') + 'Paste ingredients instead</button>' +
        '<button class="btn btn-ghost" type="button" data-action="go-demo">' + icon('sparkles') + 'Try a demo snapshot</button>';
    }

    els.resultSection.innerHTML =
      '<article class="result-card result-state result-state--error" role="alert">' +
      '<div class="state-inner">' +
      '<span class="state-icon ' + iconClass + '" aria-hidden="true">' + icon(iconName) + '</span>' +
      '<span class="section-kicker">' + esc(kicker) + '</span>' +
      '<h2>' + esc(title) + '</h2>' +
      '<p>' + esc(message) + '</p>' +
      '<div class="state-actions">' + actions + '</div>' +
      '<p class="state-small">' + esc(small) + '</p>' +
      '</div>' +
      '</article>';
    els.resultSection.hidden = false;
    scrollToResult();
  }

  /* ---------------------------------------------------------------------- *
   * Lookup + demo snapshots
   * ---------------------------------------------------------------------- */
  function beginLookup(code, source) {
    if (state.lookupAbort) {
      try { state.lookupAbort.abort(); } catch (err) { /* noop */ }
    }
    const controller = new AbortController();
    state.lookupAbort = controller;
    const seq = ++state.lookupSeq;
    showLoadingState(code);

    Off.fetchProduct(code, { signal: controller.signal })
      .then(function (found) {
        if (seq !== state.lookupSeq) return;
        state.lookupAbort = null;
        const product = found.product;
        if (!product.code) product.code = found.matchedCode;
        const result = A.analyzeProduct(product);
        const ctx = {
          kind: 'product',
          isDemo: false,
          source: source || 'live',
          rawProduct: product,
          barcode: found.matchedCode,
          demoMeta: null,
          fromHistory: false
        };
        renderResult(result, ctx);
      })
      .catch(function (err) {
        if (seq !== state.lookupSeq) return;
        if (err && err.kind === 'aborted') return;
        state.lookupAbort = null;
        showLookupError(err, code);
      });
  }

  function loadDemo(code) {
    const product = Demos.products && Demos.products[code];
    if (!product) {
      showToast('That demo snapshot isn’t available in this build.', 'error');
      return;
    }
    const result = A.analyzeProduct(product);
    const ctx = {
      kind: 'product',
      isDemo: true,
      source: 'demo',
      rawProduct: product,
      barcode: code,
      demoMeta: { label: product.demoLabel || 'Demo snapshot', blurb: product.demoBlurb || '' },
      fromHistory: false
    };
    renderResult(result, ctx);
  }

  async function onDemoClick(code) {
    if (state.scanMode !== 'idle') await stopCamera(true);
    loadDemo(code);
  }

  /* ---------------------------------------------------------------------- *
   * History (localStorage)
   * ---------------------------------------------------------------------- */
  const PRODUCT_KEYS = [
    'code', 'product_name', 'product_name_en', 'generic_name', 'brands', 'quantity',
    'ingredients_text', 'ingredients_text_en', 'additives_tags', 'labels_tags', 'labels',
    'categories_tags', 'image_front_small_url', 'image_front_url', 'image_url',
    'last_modified_t', 'lang', 'countries_tags', 'demoLabel', 'demoBlurb'
  ];

  function compactProduct(product) {
    const out = {};
    if (!product) return out;
    PRODUCT_KEYS.forEach(function (key) {
      if (product[key] !== undefined && product[key] !== null && product[key] !== '') out[key] = product[key];
    });
    return JSON.parse(JSON.stringify(out));
  }

  function loadHistory() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (item) {
        return item && (item.kind === 'product' || item.kind === 'manual') && item.status && item.timestamp;
      });
    } catch (err) {
      return [];
    }
  }

  function persistHistory() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.history));
      return true;
    } catch (err) {
      // Storage may be full or blocked (private mode). Try dropping the oldest entries.
      try {
        state.history = state.history.slice(0, 8);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.history));
        return true;
      } catch (err2) {
        return false;
      }
    }
  }

  function addHistory(entry) {
    const item = Object.assign({ id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), timestamp: Date.now() }, entry);
    state.history = state.history.filter(function (existing) {
      if (existing.kind !== item.kind) return true;
      if (item.kind === 'product') return existing.code !== item.code;
      return !(existing.text === item.text && (existing.manualName || '') === (item.manualName || ''));
    });
    state.history.unshift(item);
    state.history = state.history.slice(0, MAX_HISTORY);
    persistHistory();
  }

  function addProductHistory(result, ctx) {
    if (result.status === 'unknown') return;
    const info = displayInfo(result, ctx);
    const raw = compactProduct(ctx.rawProduct);
    if (info.code && !raw.code) raw.code = info.code;
    addHistory({
      kind: 'product',
      code: info.code,
      name: info.name,
      brand: result.brand || (ctx.demoMeta && ctx.demoMeta.label) || '',
      image: result.image || '',
      status: result.status,
      verdict: result.verdict,
      isDemo: !!ctx.isDemo,
      product: raw
    });
  }

  function addManualHistory(result, ctx) {
    if (!ctx.rawText) return;
    addHistory({
      kind: 'manual',
      name: ctx.manualName || 'Pasted ingredient label',
      manualName: ctx.manualName || '',
      text: ctx.rawText,
      status: result.status,
      verdict: result.verdict
    });
  }

  function clearHistory() {
    state.history = [];
    try { window.localStorage.removeItem(STORAGE_KEY); } catch (err) { /* noop */ }
    renderHistory();
    showToast('Recent checks cleared from this browser.', 'success');
  }

  function disarmClear() {
    state.clearArmed = false;
    window.clearTimeout(state.clearTimer);
    if (els.clearHistoryBtn) {
      els.clearHistoryBtn.classList.remove('is-armed');
      els.clearHistoryBtn.innerHTML = icon('trash') + ' Clear history';
    }
  }

  function renderHistory() {
    if (!els.historyList) return;
    state.history = loadHistory();
    const count = state.history.length;
    els.historyCount.textContent = count ? count + (count === 1 ? ' saved check' : ' saved checks') + ' in this browser' : '';
    els.clearHistoryBtn.hidden = count === 0;
    disarmClear();

    if (!count) {
      els.historyList.innerHTML =
        '<div class="empty-state">' +
        '<span class="empty-icon" aria-hidden="true">' + icon('clock') + '</span>' +
        '<h2>No checks yet</h2>' +
        '<p>Scan a barcode, open a demo snapshot, or paste an ingredient label. Your last ' + MAX_HISTORY + ' checks will appear here — on this device only.</p>' +
        '<button class="btn btn-primary" type="button" data-action="goto-scan">' + icon('camera') + 'Start scanning</button>' +
        '</div>';
      return;
    }

    els.historyList.innerHTML = state.history.map(function (item) {
      const isManual = item.kind === 'manual';
      const name = item.name || (isManual ? 'Pasted ingredient label' : 'Product ' + (item.code || ''));
      const sub = isManual
        ? 'Pasted label · ' + truncate(item.text || '', 54)
        : [item.brand, item.code].filter(Boolean).join(' · ') || 'Open Food Facts product';
      const thumb = isManual
        ? '<div class="history-thumb" aria-hidden="true">' + icon('file') + '</div>'
        : (safeImageUrl(item.image) ? '<div class="history-thumb"><span class="thumb-fallback" aria-hidden="true">' + icon('file') + '</span><img class="js-product-img" src="' + esc(safeImageUrl(item.image)) + '" alt="" loading="lazy" referrerpolicy="no-referrer" data-fallback-icon="file"></div>' : '<div class="history-thumb" aria-hidden="true">' + icon('file') + '</div>');
      return (
        '<button class="history-item" type="button" data-history-id="' + esc(item.id) + '">' +
        thumb +
        '<span class="history-info"><h3>' + esc(name) + '</h3><p>' + esc(sub) + '</p></span>' +
        '<span class="history-meta"><span class="status-text status-text--' + esc(item.status) + '"><span class="status-dot"></span>' + esc(STATUS_SHORT[item.status] || item.status) + '</span><span class="history-date">' + esc(formatRelative(item.timestamp)) + (item.isDemo ? ' · demo' : '') + '</span></span>' +
        icon('chevron', 'history-chevron') +
        '</button>'
      );
    }).join('');
    bindImageFallbacks(els.historyList);
  }

  function openHistoryItem(id) {
    const item = state.history.find(function (x) { return x.id === id; });
    if (!item) return;
    // Results live in the Scan view; switch there before rendering.
    if (state.view !== 'scan') {
      try { window.history.replaceState(null, '', '#scan'); } catch (err) { /* file:// in some browsers */ }
      showView('scan', { keepScroll: true });
    }
    if (item.kind === 'manual') {
      const result = A.analyzeIngredients(item.text || '');
      renderResult(result, { kind: 'manual', manualName: item.manualName || '', rawText: item.text || '', source: 'history', fromHistory: true });
      return;
    }
    let raw = item.product;
    if (!raw && item.isDemo && Demos.products[item.code]) raw = Demos.products[item.code];
    if (!raw) {
      showToast('That saved item has no stored product data. Check it live instead.', 'info');
      beginLookup(item.code, 'live');
      return;
    }
    const result = A.analyzeProduct(raw);
    renderResult(result, {
      kind: 'product',
      isDemo: !!item.isDemo,
      rawProduct: raw,
      barcode: item.code,
      source: 'history',
      demoMeta: item.isDemo ? { label: raw.demoLabel || 'Demo snapshot', blurb: raw.demoBlurb || '' } : null,
      fromHistory: true
    });
  }

  /* ---------------------------------------------------------------------- *
   * Dialogs
   * ---------------------------------------------------------------------- */
  function syncBodyScrollLock() {
    const open = document.querySelector('dialog[open]');
    document.body.classList.toggle('no-scroll', !!open);
  }

  function openSheet(dialog, focusEl) {
    if (!dialog) return;
    state.lastFocusBeforeDialog = document.activeElement;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    syncBodyScrollLock();
    if (focusEl) {
      window.setTimeout(function () {
        try { focusEl.focus(); if (focusEl.select) focusEl.select(); } catch (err) { /* noop */ }
      }, 40);
    }
  }

  function closeSheet(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
    syncBodyScrollLock();
  }

  function setFieldError(input, errorEl, message) {
    if (message) {
      errorEl.textContent = message;
      errorEl.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      try { input.focus(); } catch (err) { /* noop */ }
    } else {
      errorEl.hidden = true;
      errorEl.textContent = '';
      input.removeAttribute('aria-invalid');
    }
  }

  async function openBarcodeDialog(prefill) {
    if (state.scanMode !== 'idle') await stopCamera(true);
    els.barcodeInput.value = prefill || '';
    setFieldError(els.barcodeInput, els.barcodeError, '');
    openSheet(els.barcodeDialog, els.barcodeInput);
  }

  async function openIngredientsDialog(prefillText, prefillName, options) {
    const opts = options || {};
    if (state.scanMode !== 'idle') await stopCamera(true);
    if (typeof prefillText === 'string') els.ingredientsInput.value = prefillText;
    if (typeof prefillName === 'string') els.manualNameInput.value = prefillName;
    if (els.ingredientsHint) {
      if (opts.fromOcr) {
        els.ingredientsHint.textContent = 'Text read from your label photo on this device. Correct any OCR mistakes — especially E-numbers — before analysing.';
        els.ingredientsHint.classList.add('field-hint--ocr');
      } else {
        els.ingredientsHint.textContent = 'Include everything inside the ingredients box, including additives in brackets. E-numbers like E471 are recognised.';
        els.ingredientsHint.classList.remove('field-hint--ocr');
      }
    }
    setFieldError(els.ingredientsInput, els.ingredientsError, '');
    openSheet(els.ingredientsDialog, els.ingredientsInput.value ? els.ingredientsInput : (prefillName !== undefined ? els.manualNameInput : els.ingredientsInput));
  }

  /* ---------------------------------------------------------------------- *
   * On-device label OCR (Tesseract.js; worker/core/lang lazy-loaded once)
   * ---------------------------------------------------------------------- */
  function setOcrProgress(label, pct) {
    const value = Math.max(0, Math.min(100, Number(pct) || 0));
    if (els.ocrProgressText) els.ocrProgressText.textContent = label;
    if (els.ocrProgressPct) els.ocrProgressPct.textContent = Math.round(value) + '%';
    if (els.ocrBarFill) els.ocrBarFill.style.width = value + '%';
    if (els.ocrBar) els.ocrBar.setAttribute('aria-valuenow', String(Math.round(value)));
  }

  function showOcrError(message) {
    if (!els.ocrError) return;
    els.ocrError.textContent = message || '';
    els.ocrError.hidden = !message;
  }

  function resetOcrUi() {
    if (state.ocrPreviewUrl) {
      try { URL.revokeObjectURL(state.ocrPreviewUrl); } catch (err) { /* noop */ }
      state.ocrPreviewUrl = null;
    }
    if (els.ocrPreview) els.ocrPreview.hidden = true;
    if (els.ocrPreviewImg) els.ocrPreviewImg.removeAttribute('src');
    if (els.ocrProgress) els.ocrProgress.hidden = true;
    showOcrError('');
    if (els.ocrChooseBtn) els.ocrChooseBtn.disabled = false;
    if (els.ocrChooseLabel) els.ocrChooseLabel.textContent = 'Choose or take a label photo';
    if (els.ocrLang) els.ocrLang.disabled = false;
    if (els.ocrFileInput) els.ocrFileInput.value = '';
    setOcrProgress('Preparing text reader…', 0);
  }

  function onOcrDialogClosed() {
    state.ocrJob++;
    state.ocrBusy = false;
    const worker = state.ocrWorker;
    state.ocrWorker = null;
    if (worker) {
      try {
        const t = worker.terminate();
        if (t && typeof t.catch === 'function') t.catch(function () {});
      } catch (err) { /* noop */ }
    }
    resetOcrUi();
  }

  async function openOcrDialog() {
    if (state.scanMode !== 'idle') await stopCamera(true);
    resetOcrUi();
    openSheet(els.ocrDialog, els.ocrChooseBtn);
  }

  function prepareOcrImage(file) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        try {
          const MAX_DIM = 2200;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (!w || !h) throw new Error('IMAGE_DECODE');
          const scale = Math.min(1, MAX_DIM / Math.max(w, h));
          const cw = Math.max(1, Math.round(w * scale));
          const ch = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('IMAGE_DECODE');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          URL.revokeObjectURL(url);
          canvas.toBlob(function (blob) {
            if (blob) resolve(blob);
            else reject(new Error('IMAGE_DECODE'));
          }, 'image/png');
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(new Error('IMAGE_DECODE'));
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('IMAGE_DECODE'));
      };
      img.src = url;
    });
  }

  // OCR sometimes reads a leading "E" as "6" (especially with the Bengali model).
  // Repair only parenthesised codes that match a known additive code.
  const OCR_E_CODES = new Set([
    'e120', 'e322', 'e422', 'e428', 'e441', 'e470', 'e470a', 'e470b', 'e470c', 'e471',
    'e472', 'e472a', 'e472b', 'e472c', 'e472d', 'e472e', 'e472f', 'e473', 'e474', 'e475',
    'e476', 'e477', 'e481', 'e482', 'e491', 'e492', 'e493', 'e494', 'e495', 'e542',
    'e570', 'e572', 'e627', 'e631', 'e635', 'e904', 'e920', 'e921',
    'e432', 'e433', 'e434', 'e435', 'e436'
  ]);

  const OCR_LANG_LABELS = {
    eng: 'English', chi_sim: 'Chinese (Simplified)', chi_tra: 'Chinese (Traditional)',
    ben: 'Bengali', ara: 'Arabic', fra: 'French', deu: 'German', spa: 'Spanish',
    ita: 'Italian', por: 'Portuguese', nld: 'Dutch', pol: 'Polish', rus: 'Russian',
    tur: 'Turkish', ind: 'Indonesian', jpn: 'Japanese', kor: 'Korean'
  };

  // CJK scripts get spaces inserted between characters by some OCR models; collapse
  // them so "猪 肉" becomes "猪肉" while normal Latin word spacing is preserved.
  const OCR_CJK = '\\u3400-\\u4DBF\\u4E00-\\u9FFF\\uF900-\\uFAFF\\u3040-\\u30FF\\uAC00-\\uD7AF';
  const OCR_CJK_PUNCT = ',;:!?()。、';
  const OCR_CJK_SPACE_RE = new RegExp('([' + OCR_CJK + OCR_CJK_PUNCT + '])\\s+(?=[' + OCR_CJK + OCR_CJK_PUNCT + '])', 'g');

  function cleanOcrText(text) {
    // Convert full-width ASCII forms (common in Chinese/Japanese OCR) to ASCII.
    let s = String(text || '').replace(/[\uFF01-\uFF5E]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
    });
    s = s.replace(/\s+/g, ' ').trim();
    // Repair known parenthesised additive codes, e.g. (6471) -> (E471).
    s = s.replace(/\(\s*[6G€£]\s*(\d{3}[a-fA-F]?)\s*\)/g, function (match, digits) {
      const code = 'e' + digits.toLowerCase();
      return OCR_E_CODES.has(code) ? '(E' + digits.toLowerCase() + ')' : match;
    });
    // Collapse OCR-inserted spaces between CJK characters/punctuation.
    let previous;
    do {
      previous = s;
      s = s.replace(OCR_CJK_SPACE_RE, '$1');
    } while (s !== previous);
    return s.replace(/\s+/g, ' ').trim();
  }

  async function handleOcrFile(file) {
    if (state.ocrBusy || !file) return;
    showOcrError('');
    if (!/^image\//i.test(file.type || '')) {
      showOcrError('Choose an image file (JPG, PNG, WebP or a screenshot).');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      showOcrError('That photo is larger than 25 MB. Choose a smaller or compressed image.');
      return;
    }
    if (state.ocrPreviewUrl) {
      try { URL.revokeObjectURL(state.ocrPreviewUrl); } catch (err) { /* noop */ }
    }
    state.ocrPreviewUrl = URL.createObjectURL(file);
    els.ocrPreviewImg.src = state.ocrPreviewUrl;
    els.ocrPreview.hidden = false;
    await runOcrJob(file);
  }

  async function runOcrJob(file) {
    const lang = els.ocrLang && OCR_LANG_LABELS[els.ocrLang.value] ? els.ocrLang.value : 'eng';
    const langLabel = OCR_LANG_LABELS[lang];
    // Non-English labels usually also carry E-numbers and Latin terms; load
    // English alongside the chosen language so both are recognised.
    const modelLangs = lang === 'eng' ? 'eng' : [lang, 'eng'];
    const job = ++state.ocrJob;
    state.ocrBusy = true;
    els.ocrChooseBtn.disabled = true;
    els.ocrLang.disabled = true;
    els.ocrChooseLabel.textContent = 'Reading label…';
    els.ocrProgress.hidden = false;
    showOcrError('');
    setOcrProgress('Preparing your photo…', 3);
    let worker = null;

    try {
      if (!window.Tesseract || typeof window.Tesseract.createWorker !== 'function') {
        throw new Error('OCR_LIB');
      }
      const prepared = await prepareOcrImage(file);
      if (job !== state.ocrJob) return;
      const base = new URL('./vendor/tesseract/', document.baseURI).href;
      worker = await window.Tesseract.createWorker(modelLangs, 1, {
        workerPath: base + 'worker.min.js',
        corePath: base + 'core',
        langPath: base + 'lang',
        workerBlobURL: false,
        gzip: true,
        logger: function (m) {
          if (job !== state.ocrJob) return;
          const status = String((m && m.status) || '');
          const p = Math.max(0, Math.min(1, Number(m && m.progress) || 0));
          if (status.indexOf('loading tesseract core') !== -1) setOcrProgress('Loading text reader…', 8 + p * 17);
          else if (status.indexOf('initializing tesseract') !== -1) setOcrProgress('Starting text reader…', 25 + p * 7);
          else if (status.indexOf('loading language') !== -1) setOcrProgress('Loading ' + langLabel + ' text data…', 32 + p * 16);
          else if (status.indexOf('initializing api') !== -1) setOcrProgress('Preparing OCR…', 48 + p * 7);
          else if (status.indexOf('recognizing text') !== -1) setOcrProgress(lang === 'eng' ? 'Reading label text…' : 'Reading ' + langLabel + ' label…', 55 + p * 45);
        }
      });
      if (job !== state.ocrJob) {
        try {
          const t = worker.terminate();
          if (t && typeof t.catch === 'function') t.catch(function () {});
        } catch (err) { /* noop */ }
        return;
      }
      state.ocrWorker = worker;
      await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
      const result = await worker.recognize(prepared);
      if (job !== state.ocrJob) return;
      const rawText = result && result.data && result.data.text ? result.data.text : '';
      const cleaned = cleanOcrText(rawText);
      const letters = cleaned.replace(/[^\p{L}\p{N}]/gu, '').length;
      if (letters < 8) throw new Error('OCR_EMPTY');

      state.ocrBusy = false;
      state.ocrWorker = null;
      state.ocrJob++;
      try {
        const t = worker.terminate();
        if (t && typeof t.catch === 'function') t.catch(function () {});
      } catch (err) { /* noop */ }
      setOcrProgress('Text read — opening checker…', 100);
      closeSheet(els.ocrDialog);
      window.setTimeout(function () {
        openIngredientsDialog(cleaned, '', { fromOcr: true });
      }, 90);
    } catch (err) {
      if (job !== state.ocrJob) return;
      state.ocrWorker = null;
      state.ocrBusy = false;
      state.ocrJob++;
      if (worker) {
        try {
          const t = worker.terminate();
          if (t && typeof t.catch === 'function') t.catch(function () {});
        } catch (e) { /* noop */ }
      }
      els.ocrProgress.hidden = true;
      els.ocrChooseBtn.disabled = false;
      els.ocrLang.disabled = false;
      els.ocrChooseLabel.textContent = 'Try another photo';
      let message = 'The text reader couldn’t finish on this device. Try a smaller or sharper photo, or paste the ingredients.';
      if (err && err.message === 'OCR_LIB') {
        message = 'The text reader didn’t load. Check your connection and try again, or paste the ingredients.';
      } else if (err && err.message === 'IMAGE_DECODE') {
        message = 'That image couldn’t be opened. On iPhone, choose a JPEG or screenshot instead of HEIC, or paste the ingredients.';
      } else if (err && err.message === 'OCR_EMPTY') {
        message = 'Couldn’t read enough ' + langLabel + ' text from that photo. Make sure the selected language matches the label, fill the frame with the ingredients, use good light and hold steady — or paste them instead.';
      }
      showOcrError(message);
      if (window.console && console.warn) console.warn('HalalScan OCR failed:', err);
    }
  }

  function handleBarcodeSubmit(event) {
    event.preventDefault();
    const raw = els.barcodeInput.value;
    const validation = Off.validateBarcode(raw);
    if (!validation.ok) {
      setFieldError(els.barcodeInput, els.barcodeError, validation.reason);
      return;
    }
    setFieldError(els.barcodeInput, els.barcodeError, '');
    closeSheet(els.barcodeDialog);
    beginLookup(validation.code, 'manual-entry');
  }

  function handleIngredientsSubmit(event) {
    event.preventDefault();
    const text = els.ingredientsInput.value.trim();
    const name = els.manualNameInput.value.trim();
    if (text.length < 3) {
      setFieldError(els.ingredientsInput, els.ingredientsError, 'Paste or type the ingredient list first.');
      return;
    }
    setFieldError(els.ingredientsInput, els.ingredientsError, '');
    closeSheet(els.ingredientsDialog);
    const result = A.analyzeIngredients(text);
    // renderResult automatically stores live (non-history) checks locally.
    renderResult(result, { kind: 'manual', manualName: name, rawText: text, source: 'manual', fromHistory: false });
  }

  /* ---------------------------------------------------------------------- *
   * Barcode scanner (html5-qrcode, processed on-device)
   * ---------------------------------------------------------------------- */
  function getScanner() {
    if (state.scanner) return state.scanner;
    if (!window.Html5Qrcode) return null;
    const F = window.Html5QrcodeSupportedFormats || {};
    const formats = [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.ITF].filter(function (v) {
      return typeof v === 'number';
    });
    const config = { verbose: false };
    if (formats.length) config.formatsToSupport = formats;
    try {
      state.scanner = new window.Html5Qrcode('reader', config);
    } catch (err) {
      state.scanner = null;
    }
    return state.scanner;
  }

  function setScanStatus(text) {
    if (!els.scanStatus) return;
    if (!text) {
      els.scanStatus.hidden = true;
      return;
    }
    els.scanStatusText.textContent = text;
    els.scanStatus.hidden = false;
  }

  function setScanMode(mode) {
    state.scanMode = mode;
    const active = mode !== 'idle';
    els.scannerCard.classList.toggle('is-active', active);
    els.scannerCard.classList.toggle('is-starting', mode === 'starting');
    els.scannerCard.classList.toggle('is-scanning', mode === 'camera');
    els.scannerCard.classList.toggle('is-file-scanning', mode === 'file');
    els.startCameraBtn.hidden = active;
    els.stopCameraBtn.hidden = !active;
    [els.uploadBtn, els.manualBtn, els.ocrBtn, els.pasteBtn].forEach(function (btn) {
      if (btn) btn.disabled = active;
    });
    if (mode === 'starting') {
      setScanStatus('Starting camera…');
      els.stopCameraBtn.innerHTML = icon('x') + ' Cancel';
    } else if (mode === 'camera') {
      setScanStatus('');
      els.stopCameraBtn.innerHTML = icon('stop') + ' Stop camera';
    } else if (mode === 'file') {
      setScanStatus('Reading barcode from photo…');
      els.stopCameraBtn.innerHTML = icon('x') + ' Cancel';
    } else {
      setScanStatus('');
      els.stopCameraBtn.innerHTML = icon('stop') + ' Stop camera';
    }
  }

  function cameraErrorMessage(err) {
    const name = (err && (err.name || err.code)) || '';
    const text = String((err && err.message) || err || '');
    const combined = name + ' ' + text;
    if (/NotAllowed|Permission|denied|SecurityError/i.test(combined)) {
      return 'Camera permission was blocked. Allow camera access in your browser settings, or use Upload photo / Enter code instead.';
    }
    if (/NotFound|DevicesNotFound|no camera|Requested device not found/i.test(combined)) {
      return 'No camera was found on this device. Use Upload photo, Enter code or Paste label instead.';
    }
    if (/NotReadable|TrackStart|Could not start video source|busy/i.test(combined)) {
      return 'The camera seems busy in another app. Close that app and try again, or use Upload photo / Enter code.';
    }
    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return 'Camera scanning needs HTTPS (or localhost). Open the published HalalScan site, or use Upload photo / Enter code.';
    }
    return 'Couldn’t start the camera. Use Upload photo, Enter code or Paste label instead.';
  }

  let lastInvalidScanToast = 0;
  function onScanSuccess(decodedText) {
    if (state.scanBusy) return;
    const raw = Off.stripBarcode(decodedText);
    const validation = Off.validateBarcode(raw);
    if (!validation.ok) {
      const now = Date.now();
      if (now - lastInvalidScanToast > 3500) {
        lastInvalidScanToast = now;
        showToast('That code isn’t a product barcode. Look for the striped barcode with digits underneath — not a QR code.', 'info', 3800);
      }
      return;
    }
    state.scanBusy = true;
    vibrate(55);
    stopCamera(true).then(function () {
      state.scanBusy = false;
      beginLookup(validation.code, 'camera');
    });
  }

  async function startCamera() {
    if (state.scanMode !== 'idle') return;
    if (!window.Html5Qrcode) {
      showToast('The barcode scanner library didn’t load. Use Enter code, Upload photo or Paste label instead.', 'error', 5200);
      return;
    }
    const scanner = getScanner();
    if (!scanner) {
      showToast('Couldn’t set up the scanner. Use Enter code, Upload photo or Paste label instead.', 'error', 5200);
      return;
    }
    if (!window.isSecureContext) {
      showToast('Camera scanning needs HTTPS. Open the published site, or use Enter code / Upload photo.', 'error', 5600);
      return;
    }
    const session = ++state.scanSession;
    setScanMode('starting');
    try {
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, disableFlip: true },
        onScanSuccess,
        function () { /* per-frame decode misses are normal; ignore */ }
      );
      if (session !== state.scanSession || state.scanMode !== 'starting') {
        // The user cancelled while the camera was warming up.
        try { await scanner.stop(); } catch (err) { /* noop */ }
        try { await scanner.clear(); } catch (err) { /* noop */ }
        return;
      }
      setScanMode('camera');
    } catch (err) {
      try { await scanner.clear(); } catch (clearErr) { /* noop */ }
      if (session === state.scanSession) {
        state.scanMode = 'idle';
        setScanMode('idle');
        showToast(cameraErrorMessage(err), 'error', 6200);
      }
    }
  }

  async function stopCamera(silent) {
    const mode = state.scanMode;
    if (mode === 'idle') return;
    state.scanSession++;
    state.scanMode = 'stopping';
    const scanner = state.scanner;
    if (scanner) {
      try { await scanner.stop(); } catch (err) { /* not running or already stopped */ }
      try { await scanner.clear(); } catch (err) { /* noop */ }
    }
    state.scanMode = 'idle';
    setScanMode('idle');
    if (!silent && mode === 'camera') {
      // No toast needed; the idle screen speaks for itself.
    }
  }

  async function handleFile(file) {
    if (!file) return;
    if (!/^image\//i.test(file.type || '')) {
      showToast('Please choose an image file (JPG, PNG, WebP or HEIC).', 'error');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      showToast('That photo is larger than 15 MB. Try a smaller or compressed image.', 'error');
      return;
    }
    if (!window.Html5Qrcode) {
      showToast('The barcode scanner library didn’t load. Use Enter code or Paste label instead.', 'error');
      return;
    }
    if (state.scanMode !== 'idle') await stopCamera(true);
    const scanner = getScanner();
    if (!scanner) {
      showToast('Couldn’t set up photo scanning. Use Enter code or Paste label instead.', 'error');
      return;
    }
    const session = ++state.scanSession;
    setScanMode('file');
    try {
      const decoded = await scanner.scanFile(file, false);
      try { await scanner.clear(); } catch (err) { /* noop */ }
      if (session !== state.scanSession) return;
      state.scanMode = 'idle';
      setScanMode('idle');
      const validation = Off.validateBarcode(decoded);
      if (!validation.ok) {
        showToast('We read a code in that photo, but it isn’t a valid product barcode. Try a sharper close-up of the bars and digits.', 'error', 5200);
        return;
      }
      vibrate(40);
      beginLookup(validation.code, 'upload');
    } catch (err) {
      try { await scanner.clear(); } catch (clearErr) { /* noop */ }
      if (session !== state.scanSession) return;
      state.scanMode = 'idle';
      setScanMode('idle');
      showToast('No barcode found in that photo. Use a sharp, well-lit close-up of the striped barcode and its digits.', 'error', 5400);
    }
  }

  /* ---------------------------------------------------------------------- *
   * Guide
   * ---------------------------------------------------------------------- */
  const guideIndex = (Rules.RULES || []).map(function (rule) {
    const haystack = A.normalizeText(
      [rule.name, rule.code, rule.group, rule.reason, rule.advice, rule.foundIn, (rule.aliases || []).join(' ')].join(' ')
    );
    return { rule: rule, haystack: haystack };
  });

  function guideCardHtml(rule) {
    const isHaram = rule.level === 'haram';
    const levelLabel = isHaram ? 'AVOID' : 'CHECK';
    return (
      '<article class="guide-card guide-card--' + (isHaram ? 'haram' : 'check') + '" id="rule-' + esc(rule.id) + '">' +
      '<div class="guide-card-top">' +
      '<span class="level-pill level-pill--' + (isHaram ? 'haram' : 'check') + '">' + levelLabel + '</span>' +
      (rule.code ? '<span class="code-pill">' + esc(rule.code) + '</span>' : '') +
      '</div>' +
      '<h3>' + esc(rule.name) + '</h3>' +
      '<p class="guide-group">' + esc(rule.group) + '</p>' +
      '<p class="guide-reason">' + esc(rule.reason) + '</p>' +
      '<details class="guide-more"><summary><span>What to do &amp; where it hides</span>' + icon('chevron-down') + '</summary>' +
      '<div class="guide-more-body">' +
      '<p><strong>What to do:</strong> ' + esc(rule.advice) + '</p>' +
      (rule.foundIn ? '<p class="guide-found"><strong>Commonly found in:</strong> ' + esc(rule.foundIn) + '</p>' : '') +
      (rule.codeNote ? '<p class="guide-code-note">' + esc(rule.codeNote) + '</p>' : '') +
      '</div></details>' +
      '</article>'
    );
  }

  function renderGuide() {
    if (!els.guideGrid) return;
    const queryNorm = A.normalizeText(state.guideQuery);
    const tokens = queryNorm.split(/\s+/).filter(Boolean);
    const level = state.guideLevel;

    const counts = { all: 0, haram: 0, check: 0 };
    guideIndex.forEach(function (item) {
      counts.all++;
      counts[item.rule.level]++;
    });
    document.querySelectorAll('[data-filter-count]').forEach(function (el) {
      const key = el.getAttribute('data-filter-count');
      if (Object.prototype.hasOwnProperty.call(counts, key)) el.textContent = String(counts[key]);
    });

    const filtered = guideIndex.filter(function (item) {
      if (level !== 'all' && item.rule.level !== level) return false;
      if (!tokens.length) return true;
      return tokens.every(function (token) { return item.haystack.indexOf(token) !== -1; });
    });

    const total = guideIndex.length;
    if (!tokens.length && level === 'all') {
      els.guideCount.textContent = 'Showing all ' + total + ' rule groups';
    } else {
      els.guideCount.textContent = 'Showing ' + filtered.length + ' of ' + total + ' rule groups' + (tokens.length ? ' for “' + state.guideQuery.trim() + '”' : '');
    }

    els.guideClear.hidden = !state.guideQuery;

    if (!filtered.length) {
      els.guideGrid.innerHTML =
        '<div class="guide-empty">' + icon('search') +
        '<h3>No rule matches that search</h3>' +
        '<p>Try an ingredient name (gelatin, carmine), an E-number (E471) or a language like “Schweinegelatine”.</p>' +
        '<button class="btn btn-secondary" type="button" data-action="reset-guide">Clear search &amp; filters</button>' +
        '</div>';
      return;
    }
    els.guideGrid.innerHTML = filtered.map(function (item) { return guideCardHtml(item.rule); }).join('');
  }

  function resetGuide() {
    state.guideQuery = '';
    state.guideLevel = 'all';
    els.guideSearch.value = '';
    document.querySelectorAll('.filter-pill').forEach(function (pill) {
      const active = pill.getAttribute('data-filter') === 'all';
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    renderGuide();
  }

  function renderCertifiers() {
    if (!els.certifierGrid) return;
    els.certifierGrid.innerHTML = (Rules.CERTIFIERS || []).map(function (c) {
      const initials = String(c.name || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase();
      return (
        '<article class="certifier-card">' +
        '<div class="certifier-head"><span class="certifier-initial" aria-hidden="true">' + esc(initials) + '</span>' +
        '<div><h3>' + esc(c.name) + '</h3><p class="certifier-full">' + esc(c.fullName) + '</p></div></div>' +
        '<span class="region-pill">' + esc(c.region) + '</span>' +
        '<p>' + esc(c.note) + '</p>' +
        '</article>'
      );
    }).join('');
  }

  function renderSources() {
    if (!els.sourceList) return;
    els.sourceList.innerHTML = (Rules.SOURCES || []).map(function (s) {
      return (
        '<div class="source-item">' +
        '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + icon('external') + '</a>' +
        '<span class="source-publisher">' + esc(s.publisher) + '</span>' +
        '<p class="source-note">' + esc(s.note) + '</p>' +
        '</div>'
      );
    }).join('');
  }

  /* ---------------------------------------------------------------------- *
   * Share
   * ---------------------------------------------------------------------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error('copy failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  async function shareResult() {
    const result = state.currentResult;
    const ctx = state.currentContext;
    if (!result || !ctx) return;
    const info = displayInfo(result, ctx);
    const flags = result.flags.length
      ? result.flags.map(function (f) { return (f.level === 'haram' ? 'Avoid: ' : 'Check: ') + f.name; }).join('; ')
      : 'No flagged ingredients in the listed ingredients';
    const text = info.name + ' — ' + result.verdict + '.\n' + flags + '.\nChecked with HalalScan (not a fatwa or certificate): ' + APP_URL;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'HalalScan result', text: text, url: APP_URL });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await copyText(text);
      showToast('Result copied — paste it into your chat.', 'success');
    } catch (err) {
      showToast('Couldn’t copy automatically. Select the result text and copy it manually.', 'error');
    }
  }

  /* ---------------------------------------------------------------------- *
   * Install (PWA)
   * ---------------------------------------------------------------------- */
  function isStandalone() {
    return (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }

  function syncInstallButtons() {
    const headerInstall = document.querySelector('.header-actions .js-install');
    const hasPrompt = !!state.deferredInstallPrompt;
    if (headerInstall) headerInstall.hidden = !hasPrompt || isStandalone();
    document.querySelectorAll('.install-copy .js-install').forEach(function (btn) {
      btn.hidden = isStandalone();
    });
  }

  async function handleInstallClick() {
    if (isStandalone()) {
      showToast('HalalScan is already installed on this device.', 'info');
      return;
    }
    if (state.deferredInstallPrompt) {
      const prompt = state.deferredInstallPrompt;
      state.deferredInstallPrompt = null;
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        if (choice && choice.outcome === 'accepted') showToast('Installing HalalScan…', 'success');
      } catch (err) {
        showToast('Install was dismissed. You can try again from your browser menu.', 'info');
      }
      syncInstallButtons();
      return;
    }
    showToast('To install: open your browser menu and choose “Install app” or “Add to Home Screen”.', 'info', 6500);
  }

  /* ---------------------------------------------------------------------- *
   * Event wiring
   * ---------------------------------------------------------------------- */
  function bindEvents() {
    // Header, footer and bottom navigation links (not the #main skip link)
    document.querySelectorAll('a[data-nav], a.brand, .footer-col a[href^="#"]').forEach(function (link) {
      link.addEventListener('click', function () { handleNavClick(link); });
    });
    window.addEventListener('hashchange', function () {
      showView(viewFromHash());
    });

    // Scanner controls
    els.startCameraBtn.addEventListener('click', startCamera);
    els.stopCameraBtn.addEventListener('click', function () { stopCamera(true); });
    els.uploadBtn.addEventListener('click', function () {
      // This handler runs inside the user gesture so mobile browsers allow the picker.
      els.barcodeFileInput.value = '';
      els.barcodeFileInput.click();
    });
    els.barcodeFileInput.addEventListener('change', function () {
      const file = els.barcodeFileInput.files && els.barcodeFileInput.files[0];
      if (file) handleFile(file);
    });
    els.manualBtn.addEventListener('click', function () { openBarcodeDialog(''); });
    els.pasteBtn.addEventListener('click', function () { openIngredientsDialog('', ''); });
    els.ocrBtn.addEventListener('click', openOcrDialog);
    els.ocrChooseBtn.addEventListener('click', function () {
      if (state.ocrBusy) return;
      els.ocrFileInput.value = '';
      els.ocrFileInput.click();
    });
    els.ocrFileInput.addEventListener('change', function () {
      const file = els.ocrFileInput.files && els.ocrFileInput.files[0];
      els.ocrFileInput.value = '';
      if (file) handleOcrFile(file);
    });
    els.ocrDialog.addEventListener('close', onOcrDialogClosed);

    // Demo chips (delegated)
    els.scannerCard.addEventListener('click', function (event) {
      const chip = event.target.closest('[data-demo]');
      if (chip) onDemoClick(chip.getAttribute('data-demo'));
    });

    // Result panel actions (delegated)
    els.resultSection.addEventListener('click', function (event) {
      const target = event.target.closest('[data-action]');
      if (!target) return;
      const action = target.getAttribute('data-action');
      if (action === 'scan-another') {
        els.scannerCard.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
        window.setTimeout(function () { try { els.startCameraBtn.focus({ preventScroll: true }); } catch (err) { /* noop */ } }, 350);
      } else if (action === 'check-live' || action === 'retry-barcode') {
        const code = target.getAttribute('data-code');
        if (code) beginLookup(code, action === 'check-live' ? 'live' : 'retry');
      } else if (action === 'edit-barcode') {
        openBarcodeDialog(target.getAttribute('data-code') || '');
      } else if (action === 'paste-manual') {
        openIngredientsDialog('', target.getAttribute('data-name') || '');
      } else if (action === 'open-ocr') {
        openOcrDialog();
      } else if (action === 'go-demo') {
        els.scannerCard.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
        window.setTimeout(function () {
          const chip = els.scannerCard.querySelector('[data-demo]');
          if (chip) try { chip.focus({ preventScroll: true }); } catch (err) { /* noop */ }
        }, 350);
      } else if (action === 'share') {
        shareResult();
      }
    });

    // Dialogs
    document.querySelectorAll('dialog.sheet').forEach(function (dialog) {
      dialog.addEventListener('click', function (event) {
        if (event.target === dialog) closeSheet(dialog);
      });
      dialog.addEventListener('close', syncBodyScrollLock);
      dialog.addEventListener('cancel', function () {
        window.setTimeout(syncBodyScrollLock, 0);
      });
    });
    document.querySelectorAll('[data-close-dialog]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const dialog = document.getElementById(btn.getAttribute('data-close-dialog'));
        closeSheet(dialog);
      });
    });

    els.barcodeForm.addEventListener('submit', handleBarcodeSubmit);
    els.barcodeInput.addEventListener('input', function () { setFieldError(els.barcodeInput, els.barcodeError, ''); });
    els.fillDemoBarcode.addEventListener('click', function () {
      els.barcodeInput.value = '3017620422003';
      setFieldError(els.barcodeInput, els.barcodeError, '');
      els.barcodeInput.focus();
    });

    els.ingredientsForm.addEventListener('submit', handleIngredientsSubmit);
    els.ingredientsInput.addEventListener('input', function () { setFieldError(els.ingredientsInput, els.ingredientsError, ''); });
    els.fillSampleLabel.addEventListener('click', function () {
      els.ingredientsInput.value = 'Glucose syrup, sugar, gelatine, citric acid, natural flavouring';
      if (!els.manualNameInput.value) els.manualNameInput.value = 'Fruit gummies (sample)';
      setFieldError(els.ingredientsInput, els.ingredientsError, '');
      els.ingredientsInput.focus();
    });

    // Guide
    els.guideSearch.addEventListener('input', function () {
      state.guideQuery = els.guideSearch.value || '';
      renderGuide();
    });
    els.guideSearch.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && els.guideSearch.value) {
        state.guideQuery = '';
        els.guideSearch.value = '';
        renderGuide();
      }
    });
    els.guideClear.addEventListener('click', function () {
      state.guideQuery = '';
      els.guideSearch.value = '';
      renderGuide();
      els.guideSearch.focus();
    });
    els.guideGrid.addEventListener('click', function (event) {
      const btn = event.target.closest('[data-action="reset-guide"]');
      if (btn) {
        resetGuide();
        els.guideSearch.focus();
      }
    });
    document.querySelectorAll('.filter-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        state.guideLevel = pill.getAttribute('data-filter') || 'all';
        document.querySelectorAll('.filter-pill').forEach(function (other) {
          const active = other === pill;
          other.classList.toggle('is-active', active);
          other.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        renderGuide();
      });
    });

    // Recent
    els.historyList.addEventListener('click', function (event) {
      const goto = event.target.closest('[data-action="goto-scan"]');
      if (goto) {
        try { window.history.replaceState(null, '', '#scan'); } catch (err) { /* noop */ }
        showView('scan', { keepScroll: true });
        els.scannerCard.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
        return;
      }
      const item = event.target.closest('[data-history-id]');
      if (item) openHistoryItem(item.getAttribute('data-history-id'));
    });
    els.clearHistoryBtn.addEventListener('click', function () {
      if (!state.clearArmed) {
        state.clearArmed = true;
        els.clearHistoryBtn.classList.add('is-armed');
        els.clearHistoryBtn.innerHTML = icon('trash') + ' Tap again to clear all';
        state.clearTimer = window.setTimeout(disarmClear, 4200);
        return;
      }
      window.clearTimeout(state.clearTimer);
      state.clearArmed = false;
      clearHistory();
    });

    // Install buttons
    document.querySelectorAll('.js-install').forEach(function (btn) {
      btn.addEventListener('click', handleInstallClick);
    });
    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      state.deferredInstallPrompt = event;
      syncInstallButtons();
    });
    window.addEventListener('appinstalled', function () {
      state.deferredInstallPrompt = null;
      syncInstallButtons();
      showToast('HalalScan installed — look for it on your home screen.', 'success');
    });

    // Pause the camera when the tab goes to the background.
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && (state.scanMode === 'camera' || state.scanMode === 'starting')) stopCamera(true);
    });
  }

  /* ---------------------------------------------------------------------- *
   * Boot
   * ---------------------------------------------------------------------- */
  function cacheEls() {
    els.scannerCard = document.getElementById('scannerCard');
    els.startCameraBtn = document.getElementById('startCameraBtn');
    els.stopCameraBtn = document.getElementById('stopCameraBtn');
    els.uploadBtn = document.getElementById('uploadBtn');
    els.manualBtn = document.getElementById('manualBtn');
    els.ocrBtn = document.getElementById('ocrBtn');
    els.pasteBtn = document.getElementById('pasteBtn');
    els.barcodeFileInput = document.getElementById('barcodeFileInput');
    els.scanStatus = document.getElementById('scanStatus');
    els.scanStatusText = document.getElementById('scanStatusText');
    els.resultSection = document.getElementById('resultSection');
    els.toast = document.getElementById('toast');

    els.barcodeDialog = document.getElementById('barcodeDialog');
    els.barcodeForm = document.getElementById('barcodeForm');
    els.barcodeInput = document.getElementById('barcodeInput');
    els.barcodeError = document.getElementById('barcodeError');
    els.fillDemoBarcode = document.getElementById('fillDemoBarcode');

    els.ingredientsDialog = document.getElementById('ingredientsDialog');
    els.ingredientsForm = document.getElementById('ingredientsForm');
    els.ingredientsInput = document.getElementById('ingredientsInput');
    els.ingredientsError = document.getElementById('ingredientsError');
    els.ingredientsHint = document.getElementById('ingredientsHint');
    els.manualNameInput = document.getElementById('manualNameInput');
    els.fillSampleLabel = document.getElementById('fillSampleLabel');

    els.ocrDialog = document.getElementById('ocrDialog');
    els.ocrLang = document.getElementById('ocrLang');
    els.ocrFileInput = document.getElementById('ocrFileInput');
    els.ocrChooseBtn = document.getElementById('ocrChooseBtn');
    els.ocrChooseLabel = document.getElementById('ocrChooseLabel');
    els.ocrProgress = document.getElementById('ocrProgress');
    els.ocrProgressText = document.getElementById('ocrProgressText');
    els.ocrProgressPct = document.getElementById('ocrProgressPct');
    els.ocrBar = document.getElementById('ocrBar');
    els.ocrBarFill = document.getElementById('ocrBarFill');
    els.ocrPreview = document.getElementById('ocrPreview');
    els.ocrPreviewImg = document.getElementById('ocrPreviewImg');
    els.ocrError = document.getElementById('ocrError');

    els.guideSearch = document.getElementById('guideSearch');
    els.guideClear = document.getElementById('guideClear');
    els.guideGrid = document.getElementById('guideGrid');
    els.guideCount = document.getElementById('guideCount');
    els.certifierGrid = document.getElementById('certifierGrid');

    els.historyList = document.getElementById('historyList');
    els.historyCount = document.getElementById('historyCount');
    els.clearHistoryBtn = document.getElementById('clearHistoryBtn');

    els.sourceList = document.getElementById('sourceList');
    els.year = document.getElementById('year');
  }

  function boot() {
    cacheEls();
    if (!A || !Rules || !Off) {
      showToast('HalalScan failed to load its core scripts. Refresh the page to try again.', 'error', 8000);
      return;
    }
    document.querySelectorAll('[data-bind="ruleCount"]').forEach(function (el) {
      el.textContent = String(Rules.RULES.length);
    });
    document.querySelectorAll('[data-bind="version"]').forEach(function (el) {
      el.textContent = Rules.META.version;
    });
    if (els.year) els.year.textContent = String(new Date().getFullYear());
    renderGuide();
    renderCertifiers();
    renderSources();
    state.history = loadHistory();
    renderHistory();
    bindEvents();
    syncInstallButtons();
    setScanMode('idle');
    showView(viewFromHash(), { keepScroll: true });

    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname))) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function (err) {
          if (window.console && console.warn) console.warn('HalalScan service worker registration failed:', err);
        });
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
