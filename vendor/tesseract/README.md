# Vendored OCR assets (Tesseract.js)

These files power **on-device ingredient-label OCR** for all 16 rulebook
languages. They are loaded lazily only when a user chooses *Read label*; the app
shell precaches only `tesseract.min.js`.

| Path | Source | Licence |
| --- | --- | --- |
| `tesseract.min.js`, `worker.min.js` | `tesseract.js@7.0.0` (unmodified) | Apache-2.0 (`LICENSE-tesseract.js.md`) |
| `core/tesseract-core*.wasm.js` (6 builds) | `tesseract.js-core@7.0.0` (unmodified) | Apache-2.0 (`LICENSE-tesseract.js-core`) |
| `lang/*.traineddata.gz` (17 models) | `tessdata_fast` Tesseract 4 fast models | Apache-2.0 (`LICENSE-tessdata-fast`) |

## Bundled language models

| Model | Language | Licence |
| --- | --- | --- |
| `eng` | English | Apache-2.0 |
| `chi_sim` | Chinese (Simplified) | Apache-2.0 |
| `chi_tra` | Chinese (Traditional) | Apache-2.0 |
| `ben` | Bengali | Apache-2.0 |
| `ara` | Arabic | Apache-2.0 |
| `fra` | French | Apache-2.0 |
| `deu` | German | Apache-2.0 |
| `spa` | Spanish | Apache-2.0 |
| `ita` | Italian | Apache-2.0 |
| `por` | Portuguese | Apache-2.0 |
| `nld` | Dutch | Apache-2.0 |
| `pol` | Polish | Apache-2.0 |
| `rus` | Russian | Apache-2.0 |
| `tur` | Turkish | Apache-2.0 |
| `ind` | Indonesian | Apache-2.0 |
| `jpn` | Japanese | Apache-2.0 |
| `kor` | Korean | Apache-2.0 |

All models come from
<https://github.com/tesseract-ocr/tessdata_fast> (downloaded via
`tessdata.projectnaptha.com/4.0.0_fast/`).

## Why several core builds?

Tesseract.js picks the best WebAssembly build for the browser (SIMD, relaxed
SIMD or baseline; LSTM-only or legacy). All six builds are bundled so it can
choose at runtime without fetching from a CDN. Only **one** core build is
downloaded by any given browser on first OCR use, then the service worker's
same-origin runtime cache keeps it for offline use.

Non-English OCR runs with the selected language **plus `eng`** so E-numbers and
Latin text on bilingual packaging are still recognised. Only the models
actually used are cached at runtime; the full set is never downloaded at once.

## Privacy and accuracy

Photos are drawn to a local canvas, recognised in a Web Worker, and never
uploaded. OCR output is filled into the normal ingredient-review dialog; users
are asked to correct OCR or E-number mistakes before analysis. Cleanup:
- full-width ASCII is converted to ASCII;
- spaces inserted between CJK characters are collapsed (`猪 肉` → `猪肉`);
- parenthesised additive codes misread with a leading `6` are repaired only
  when the digits match a known rulebook code (e.g. `(6471)` → `(E471)`).

Upstream projects:
- <https://github.com/naptha/tesseract.js>
- <https://github.com/naptha/tesseract.js-core>
- <https://github.com/tesseract-ocr/tessdata_fast>
