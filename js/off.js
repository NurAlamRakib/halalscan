/*
 * HalalScan Open Food Facts client
 * --------------------------------
 * Keyless, read-only lookups against the public Open Food Facts API v2.
 * The client validates barcodes, times out politely, reports useful errors,
 * and retries UPC-A / EAN-13 zero-padding variants when a product is missing.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HalalOff = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const API_BASE = 'https://world.openfoodfacts.org';
  const APP_VERSION = '1.1.0';
  const USER_AGENT = 'HalalScan/' + APP_VERSION + ' (open-source halal food checker; https://github.com/NurAlamRakib/halalscan)';
  const FIELDS = [
    'code',
    'product_name',
    'product_name_en',
    'generic_name',
    'generic_name_en',
    'brands',
    'quantity',
    'ingredients_text',
    'ingredients_text_en',
    'additives_tags',
    'labels_tags',
    'labels',
    'categories_tags',
    'image_front_small_url',
    'image_front_url',
    'image_url',
    'countries_tags',
    'lang',
    'last_modified_t'
  ].join(',');

  function stripBarcode(value) {
    return String(value == null ? '' : value).replace(/[\s\-_.]/g, '');
  }

  function gs1CheckDigitValid(digits) {
    if (!/^\d+$/.test(digits)) return false;
    if (![8, 12, 13, 14].includes(digits.length)) return false;
    let sum = 0;
    let weight = 3;
    for (let i = digits.length - 2; i >= 0; i--) {
      sum += Number(digits[i]) * weight;
      weight = weight === 3 ? 1 : 3;
    }
    const expected = (10 - (sum % 10)) % 10;
    return expected === Number(digits[digits.length - 1]);
  }

  /**
   * Validate a typed barcode. Returns { ok, code, reason }.
   * Accepts EAN-8, UPC-A (12), EAN-13 and GTIN-14 with a correct check digit.
   */
  function validateBarcode(value) {
    const code = stripBarcode(value);
    if (!code) return { ok: false, code: code, reason: 'Enter a barcode number.' };
    if (!/^\d+$/.test(code)) return { ok: false, code: code, reason: 'A barcode contains digits only.' };
    if (![8, 12, 13, 14].includes(code.length)) {
      return { ok: false, code: code, reason: 'Use an 8, 12, 13 or 14 digit barcode.' };
    }
    if (!gs1CheckDigitValid(code)) {
      return { ok: false, code: code, reason: 'That barcode’s check digit does not match. Please re-check the digits.' };
    }
    return { ok: true, code: code, reason: '' };
  }

  function alternateCodes(code) {
    const alternatives = [];
    if (code.length === 12) alternatives.push('0' + code);
    if (code.length === 13 && code[0] === '0') alternatives.push(code.slice(1));
    if (code.length === 14 && code.slice(0, 2) === '00') alternatives.push(code.slice(2));
    return alternatives;
  }

  function buildProductUrl(code) {
    return API_BASE + '/api/v2/product/' + encodeURIComponent(code) + '.json?fields=' + encodeURIComponent(FIELDS);
  }

  function apiError(kind, message, extra) {
    const err = new Error(message);
    err.name = 'HalalOffError';
    err.kind = kind;
    if (extra) Object.assign(err, extra);
    return err;
  }

  async function requestJson(url, options) {
    const opts = options || {};
    const fetchImpl = opts.fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!fetchImpl) throw apiError('network', 'This browser cannot make network requests.');
    if (opts.signal && opts.signal.aborted) {
      throw apiError('aborted', 'The lookup was cancelled.');
    }

    const timeoutMs = typeof opts.timeoutMs === 'number' ? opts.timeoutMs : 12000;
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(function () {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    function externalAbort() {
      controller.abort();
    }
    if (opts.signal) {
      opts.signal.addEventListener('abort', externalAbort, { once: true });
    }

    let response;
    try {
      const headers = { Accept: 'application/json' };
      // Browsers forbid setting User-Agent from fetch(); server-side/test callers can.
      if (typeof window === 'undefined' && typeof process !== 'undefined') headers['User-Agent'] = USER_AGENT;
      response = await fetchImpl(url, { method: 'GET', headers: headers, signal: controller.signal });
    } catch (err) {
      if (timedOut) {
        throw apiError('timeout', 'Open Food Facts took too long to answer. Check your connection and try again.');
      }
      if (err && err.name === 'AbortError') {
        throw apiError('aborted', 'The lookup was cancelled.');
      }
      throw apiError('network', 'Could not reach Open Food Facts. Check your connection and try again.');
    } finally {
      clearTimeout(timer);
      if (opts.signal) opts.signal.removeEventListener('abort', externalAbort);
    }

    if (response.status === 429 || response.status === 503) {
      throw apiError('busy', 'Open Food Facts is busy right now (rate limited). Please wait a minute and try again.', {
        httpStatus: response.status
      });
    }
    if (response.status === 404) {
      throw apiError('not_found', 'This barcode is not in Open Food Facts yet.', { notFound: true, httpStatus: 404 });
    }
    if (!response.ok) {
      throw apiError('server', 'Open Food Facts returned an error (HTTP ' + response.status + ').', {
        httpStatus: response.status
      });
    }
    try {
      return await response.json();
    } catch (err) {
      throw apiError('bad_response', 'Open Food Facts sent a response we could not read. Please try again.');
    }
  }

  /**
   * Look up a product. Resolves with { product, matchedCode, attempts }.
   * Rejects with an HalalOffError (kind: invalid_barcode | not_found | busy |
   * timeout | network | server | aborted | bad_response).
   */
  async function fetchProduct(barcode, options) {
    const opts = options || {};
    const validation = validateBarcode(barcode);
    if (!validation.ok) {
      throw apiError('invalid_barcode', validation.reason, { validation: validation });
    }

    const codes = [validation.code].concat(alternateCodes(validation.code));
    const attempts = [];
    let lastNotFound = null;

    for (let i = 0; i < codes.length; i++) {
      const code = codes[i];
      attempts.push(code);
      try {
        const payload = await requestJson(buildProductUrl(code), opts);
        if (payload && payload.status === 1 && payload.product) {
          const product = Object.assign({}, payload.product);
          if (!product.code) product.code = code;
          return { product: product, matchedCode: code, attempts: attempts };
        }
        lastNotFound = apiError('not_found', 'This barcode is not in Open Food Facts yet.', {
          notFound: true,
          httpStatus: 200
        });
      } catch (err) {
        if (err && err.kind === 'not_found') {
          lastNotFound = err;
        } else {
          throw err;
        }
      }
    }

    throw (
      lastNotFound ||
      apiError('not_found', 'This barcode is not in Open Food Facts yet.', { notFound: true })
    );
  }

  return {
    API_BASE: API_BASE,
    APP_VERSION: APP_VERSION,
    USER_AGENT: USER_AGENT,
    FIELDS: FIELDS,
    stripBarcode: stripBarcode,
    gs1CheckDigitValid: gs1CheckDigitValid,
    validateBarcode: validateBarcode,
    alternateCodes: alternateCodes,
    buildProductUrl: buildProductUrl,
    fetchProduct: fetchProduct
  };
});
