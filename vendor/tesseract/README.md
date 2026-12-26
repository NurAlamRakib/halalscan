# Vendored OCR assets (Tesseract.js)

These files power **on-device ingredient-label OCR** for English and Bengali. They
are loaded lazily only when a user chooses *Read label*; the app shell precaches
only `tesseract.min.js`.

| Path | Source | Licence |
| --- | --- | --- |
| `tesseract.min.js`, `worker.min.js` | `tesseract.js@7.0.0` (unmodified) | Apache-2.0 (`LICENSE-tesseract.js.md`) |
| `core/tesseract-core*.wasm.js` (6 builds) | `tesseract.js-core@7.0.0` (unmodified) | Apache-2.0 (`LICENSE-tesseract.js-core`) |
| `lang/eng.traineddata.gz` | `tessdata_fast` English (Tesseract 4 fast model) | Apache-2.0 (`LICENSE-tessdata-fast`) |
| `lang/ben.traineddata.gz` | `tessdata_fast` Bengali (Tesseract 4 fast model) | Apache-2.0 (`LICENSE-tessdata-fast`) |

## Why several core builds?

Tesseract.js picks the best WebAssembly build for the browser (SIMD, relaxed
SIMD or baseline; LSTM-only or legacy). All six builds are bundled so it can
choose at runtime without fetching from a CDN. Only **one** core build is
downloaded by any given browser on first OCR use, then the service worker's
same-origin runtime cache keeps it for offline use.

## Privacy

Photos are drawn to a local canvas, recognised in a Web Worker, and never
uploaded. OCR output is filled into the normal ingredient-review dialog;
users are asked to correct OCR or E-number mistakes before analysis. A narrow
cleanup repairs parenthesised additive codes misread with a leading `6`
(e.g. `(6471)` → `(E471)` only when 471 is a known additive code).

Upstream projects:
- <https://github.com/naptha/tesseract.js>
- <https://github.com/naptha/tesseract.js-core>
- <https://github.com/tesseract-ocr/tessdata_fast>
