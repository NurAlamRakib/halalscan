# Vendored library

`html5-qrcode.min.js` is an unmodified copy of **html5-qrcode v2.3.8** by
Mebjas, used for on-device barcode decoding in the browser.

- Upstream: <https://github.com/mebjas/html5-qrcode>
- Package: `html5-qrcode@2.3.8`
- Licence: Apache License 2.0 (`html5-qrcode.LICENSE` in this folder)

The app hides the library's built-in dashboard and supplies its own scanner UI.
No camera frames leave the device; decoded barcode digits are the only data
sent to Open Food Facts.

## On-device OCR

`vendor/tesseract/` contains Tesseract.js v7.0.0, Tesseract.js-core v7.0.0 and
17 `tessdata_fast` language models covering all 16 rulebook languages
(including Simplified and Traditional Chinese) for optionally reading
ingredient-label photos. See `tesseract/README.md` there. OCR photos are
processed locally in a Web Worker and are never uploaded.
