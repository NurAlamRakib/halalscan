'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Off = require('../js/off.js');

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body;
    }
  };
}

test('GS1 barcode validation accepts valid EAN/UPC codes and rejects bad check digits', () => {
  for (const code of ['96385074', '036000291452', '4006381333931', '3103220009802', '3017620422003']) {
    const result = Off.validateBarcode(code);
    assert.equal(result.ok, true, code + ' should be valid: ' + result.reason);
    assert.equal(result.code, code);
  }
  assert.equal(Off.validateBarcode('4006381333932').ok, false, 'bad check digit');
  assert.equal(Off.validateBarcode('1234567890123').ok, false, 'bad check digit');
  assert.equal(Off.validateBarcode('12345').ok, false, 'too short');
  assert.equal(Off.validateBarcode('40063813339ab').ok, false, 'non digits');
  assert.equal(Off.validateBarcode('').ok, false, 'empty');
  assert.equal(Off.validateBarcode(' 400-6381 333931 ').ok, true, 'spaces and dashes are stripped');
});

test('buildProductUrl points at API v2 with the expected fields', () => {
  const url = Off.buildProductUrl('3017620422003');
  assert.ok(url.startsWith('https://world.openfoodfacts.org/api/v2/product/3017620422003.json?fields='));
  const fields = decodeURIComponent(url.split('fields=')[1]).split(',');
  for (const field of ['ingredients_text', 'ingredients_text_en', 'additives_tags', 'labels_tags', 'image_front_small_url']) {
    assert.ok(fields.includes(field), 'missing field ' + field);
  }
});

test('fetchProduct returns a product and identifies the app to Open Food Facts', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return jsonResponse({ status: 1, code: '3017620422003', product: { product_name: 'Nutella', code: '3017620422003' } });
  };
  const result = await Off.fetchProduct('3017620422003', { fetchImpl });
  assert.equal(result.product.product_name, 'Nutella');
  assert.equal(result.matchedCode, '3017620422003');
  assert.deepEqual(result.attempts, ['3017620422003']);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.headers.Accept, 'application/json');
  assert.match(calls[0].init.headers['User-Agent'], /^HalalScan\/1\.2\.0/);
});

test('UPC-A 12 digit codes fall back to zero-padded EAN-13 when missing', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    if (url.includes('/product/036000291452.')) return jsonResponse({ status: 0, status_verbose: 'product not found' });
    return jsonResponse({ status: 1, product: { product_name: 'Chewing gum' } });
  };
  const result = await Off.fetchProduct('036000291452', { fetchImpl });
  assert.deepEqual(result.attempts, ['036000291452', '0036000291452']);
  assert.equal(result.matchedCode, '0036000291452');
  assert.equal(result.product.code, '0036000291452', 'matched code is filled in when missing');
  assert.equal(calls.length, 2);
});

test('missing products reject with not_found after trying variants', async () => {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    return jsonResponse({ status: 0 }, 404);
  };
  await assert.rejects(
    () => Off.fetchProduct('036000291452', { fetchImpl }),
    (err) => err.kind === 'not_found' && err.notFound === true && /not in Open Food Facts/.test(err.message)
  );
  assert.equal(calls.length, 2);
});

test('rate limiting and server errors surface as friendly, non-retried errors', async () => {
  let calls = 0;
  const busyFetch = async () => {
    calls++;
    return jsonResponse({}, 503);
  };
  await assert.rejects(
    () => Off.fetchProduct('036000291452', { fetchImpl: busyFetch }),
    (err) => err.kind === 'busy' && /busy right now/.test(err.message)
  );
  assert.equal(calls, 1, 'busy responses are not hammered with retries');

  const errorFetch = async () => jsonResponse({}, 500);
  await assert.rejects(
    () => Off.fetchProduct('3017620422003', { fetchImpl: errorFetch }),
    (err) => err.kind === 'server' && err.httpStatus === 500
  );
});

test('network failures, unreadable JSON, timeouts and aborts are classified', async () => {
  const networkFetch = async () => {
    throw new TypeError('Failed to fetch');
  };
  await assert.rejects(
    () => Off.fetchProduct('3017620422003', { fetchImpl: networkFetch }),
    (err) => err.kind === 'network'
  );

  const badJsonResponse = { ok: true, status: 200, async json() { throw new SyntaxError('Unexpected token <'); } };
  await assert.rejects(
    () => Off.fetchProduct('3017620422003', { fetchImpl: async () => badJsonResponse }),
    (err) => err.kind === 'bad_response'
  );

  const hangingFetch = (url, init) =>
    new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        const e = new Error('aborted');
        e.name = 'AbortError';
        reject(e);
      });
    });
  await assert.rejects(
    () => Off.fetchProduct('3017620422003', { fetchImpl: hangingFetch, timeoutMs: 15 }),
    (err) => err.kind === 'timeout' && /too long/.test(err.message)
  );

  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    () => Off.fetchProduct('3017620422003', { fetchImpl: hangingFetch, signal: controller.signal, timeoutMs: 1000 }),
    (err) => err.kind === 'aborted'
  );
});

test('invalid barcodes are rejected before any network call', async () => {
  let called = false;
  const fetchImpl = async () => {
    called = true;
    return jsonResponse({ status: 1, product: {} });
  };
  await assert.rejects(
    () => Off.fetchProduct('123', { fetchImpl }),
    (err) => err.kind === 'invalid_barcode' && err.validation && err.validation.ok === false
  );
  assert.equal(called, false);
});
