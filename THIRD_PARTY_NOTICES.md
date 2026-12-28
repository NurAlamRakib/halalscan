# Third-party notices

HalalScan's original code and documentation are released under the MIT licence
(see `LICENSE`). The following components and data remain subject to their own
terms.

## Open Food Facts

- **Use:** Product names, ingredient lists, additive tags, label tags and
  category tags fetched through the public Open Food Facts API, plus four
  built-in demo snapshots in `js/demo-products.js`.
- **Licence:** Open Database Licence (ODbL) 1.0 for the database; individual
  contents under the Database Contents Licence (DBCL). See the
  [Open Food Facts terms of use](https://world.openfoodfacts.org/terms-of-use)
  and [ODbL](https://opendatacommons.org/licenses/odbl/).
- **Attribution:** © Open Food Facts contributors. HalalScan is not endorsed by
  or affiliated with Open Food Facts.
- **Note:** Community-contributed data can be incomplete, outdated or wrong.
  Always check the physical label.

## html5-qrcode (vendored)

- **File:** `vendor/html5-qrcode.min.js` (v2.3.8, unmodified).
- **Project:** <https://github.com/mebjas/html5-qrcode>
- **Licence:** Apache License 2.0; full text in `vendor/html5-qrcode.LICENSE`.

## Tesseract.js, Tesseract.js-core and tessdata_fast (vendored OCR)

- **Files:** `vendor/tesseract/tesseract.min.js`, `worker.min.js` (tesseract.js
  v7.0.0); `vendor/tesseract/core/*.wasm.js` (tesseract.js-core v7.0.0);
  `vendor/tesseract/lang/*.traineddata.gz` — 17 `tessdata_fast` models covering
  English, Simplified and Traditional Chinese, Bengali, Arabic, French, German,
  Spanish, Italian, Portuguese, Dutch, Polish, Russian, Turkish, Indonesian,
  Japanese and Korean.
- **Projects:** <https://github.com/naptha/tesseract.js>,
  <https://github.com/naptha/tesseract.js-core>,
  <https://github.com/tesseract-ocr/tessdata_fast>.
- **Licence:** Apache License 2.0; texts are in `vendor/tesseract/`.
- **Use:** On-device optical character recognition of ingredient labels.
  Files are unmodified and loaded lazily only when OCR is used.

## Fonts (self-hosted)

- **Fraunces** by Undercase Type / Phaedra Charles & Flavia Zimbardi.
- **Manrope** by Mikhail Sharanda.
- **Licence:** SIL Open Font Licence 1.1. The WOFF2 files in `assets/fonts/`
  were downloaded from Google Fonts for self-hosting so the app makes no
  third-party font requests.

## Demo product thumbnails

The four cached front-of-pack thumbnails in `assets/demo/` are low-resolution
images from Open Food Facts contributors, used only to identify the four
built-in demo products (Haribo Goldbears, Twix glacé and Nutella). Product
names, packaging and trademarks belong to their respective owners; their
inclusion is for identification and commentary, not endorsement or sponsorship.
They can be removed by deleting `assets/demo/` and the matching demo entries.

## Icons and artwork

The HalalScan logo, interface icons, social cover and screenshots were created
for this project. The GitHub mark is the GitHub, Inc. trademark logo and is
used only as a link to the source repository.

## Scripture references

Qur'anic references are given by chapter and verse and link to Quran.com.
Short English renderings in the interface are plain-language paraphrases or
widely used translations; consult a scholarly translation and a qualified
scholar for religious rulings.
