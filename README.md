<div align="center">

<img src="assets/screenshots/og-cover.png" alt="HalalScan — Scan the label. Know what's inside. A private halal food checker with a phone barcode scanner." width="100%">

# HalalScan

**Scan the label. Know what’s inside.**

A private, transparent halal food checker for Muslims living where halal labels are rare.

[![Live app](https://img.shields.io/badge/live-nuralamrakib.github.io%2Fhalalscan-0b6350?style=for-the-badge&logo=githubpages&logoColor=fff)](https://nuralamrakib.github.io/halalscan/)
[![Version](https://img.shields.io/badge/version-1.2.0-0a4e40?style=for-the-badge)](CHANGELOG.md)
[![Tests](https://img.shields.io/badge/tests-40%20passing-0e7a62?style=for-the-badge&logo=nodedotjs&logoColor=fff)](tests/)
[![Licence](https://img.shields.io/badge/licence-MIT-c59035?style=for-the-badge)](LICENSE)
[![PWA](https://img.shields.io/badge/PWA-installable%20%2F%20offline--ready-073c32?style=for-the-badge)](manifest.webmanifest)

[**Open the app**](https://nuralamrakib.github.io/halalscan/) · [Research notes](docs/RESEARCH.md) · [Contribute](CONTRIBUTING.md) · [Share on LinkedIn](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fnuralamrakib.github.io%2Fhalalscan%2F)

[![Deploy to GitHub Pages](https://github.com/NurAlamRakib/halalscan/actions/workflows/pages.yml/badge.svg)](https://github.com/NurAlamRakib/halalscan/actions/workflows/pages.yml)

</div>

---

## Why HalalScan?

For Muslims in non-Muslim-majority countries, buying a snack can mean decoding a
tiny ingredient list in an unfamiliar language and guessing what “E471”,
“gelatine” or “natural flavouring” might hide.

HalalScan turns that into a **quick first check with the evidence on screen**:

- Scan a barcode with your phone camera, upload a barcode photo, type the digits,
  **read an ingredient label from a photo on-device**, or paste an ingredient
  list offline.
- See **why** something was flagged — the exact clause on the label, why it
  matters, and what would clear it.
- Get honest statuses: **Avoid**, **Check**, **Likely halal** or **Not enough
  information** — never “certified halal”.
- No account, no ads, no analytics, no backend. Camera frames never leave the
  device; live lookups send only the barcode digits to Open Food Facts.

> **HalalScan is an educational screening tool, not a fatwa, halal certificate
> authority or laboratory test.** Scholars and certifiers differ on some
> ingredients; when that happens, the app says so.

## Screenshots

<table>
  <tr>
    <td width="58%"><a href="assets/screenshots/home-desktop.png"><img src="assets/screenshots/home-desktop.png" alt="HalalScan home page on desktop with the barcode scanner card and four quick actions"></a><br><sub><strong>Scan view</strong> — camera, barcode photo, on-device label OCR, barcode entry and offline paste</sub></td>
    <td width="42%"><a href="assets/screenshots/result-haram.png"><img src="assets/screenshots/result-haram.png" alt="HalalScan result card showing a haram finding for pork gelatin"></a><br><sub><strong>Every flag explained</strong> — clause, reason and advice</sub></td>
  </tr>
  <tr>
    <td width="58%"><a href="assets/screenshots/guide-desktop.png"><img src="assets/screenshots/guide-desktop.png" alt="HalalScan ingredient guide with search, filters and rule cards"></a><br><sub><strong>Ingredient guide</strong> — searchable rulebook with 28 rule groups</sub></td>
    <td width="42%"><a href="assets/screenshots/mobile-result-clean.png"><img src="assets/screenshots/mobile-result-clean.png" alt="HalalScan mobile result showing Likely halal for a clean ingredient list"></a><br><sub><strong>Mobile PWA</strong> — installable, offline-capable, thumb-friendly</sub></td>
  </tr>
  <tr>
    <td width="58%"><a href="assets/screenshots/ocr-review-desktop.png"><img src="assets/screenshots/ocr-review-desktop.png" alt="On-device OCR review dialog showing extracted ingredients from a label photo"></a><br><sub><strong>Label photo OCR</strong> — text read on-device, reviewed before checking</sub></td>
    <td width="42%"><a href="assets/screenshots/mobile-ocr-dialog.png"><img src="assets/screenshots/mobile-ocr-dialog.png" alt="HalalScan mobile dialog for reading an ingredient label photo"></a><br><sub><strong>Read label</strong> — 16 languages incl. Chinese &amp; Bengali</sub></td>
  </tr>
  <tr>
    <td width="58%"><a href="assets/screenshots/ocr-zh-result.png"><img src="assets/screenshots/ocr-zh-result.png" alt="HalalScan result from a Chinese label photo showing Haram — avoid for 猪油 (lard) plus six check findings"></a><br><sub><strong>Chinese label photo → result</strong> — 猪油 (lard) flagged haram; 明胶, 食用香精, 胭脂虫红, 乳清粉, 起酥油 and 单,双甘油脂肪酸酯 cleared for checking</sub></td>
    <td width="42%"><a href="assets/screenshots/ocr-zh-review.png"><img src="assets/screenshots/ocr-zh-review.png" alt="Editable OCR text extracted from a Chinese ingredient label"></a><br><sub><strong>Editable Chinese OCR text</strong> — review and correct before checking</sub></td>
  </tr>
</table>

## Features

- 📷 **On-device barcode scanning** — EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39 and ITF with GS1 check-digit validation. Camera frames never leave your phone.
- 🖼️ **Upload a barcode photo** — handy on desktops or when camera permission is unavailable.
- 🏷️ **Read an ingredient label from a photo** — **on-device OCR in all 16 rulebook languages (17 models, with separate Simplified and Traditional Chinese)**: English, 简体中文, 繁體中文, বাংলা, العربية, Français, Deutsch, Español, Italiano, Português, Nederlands, Polski, Русский, Türkçe, Bahasa Indonesia, 日本語 and 한국어. Non-English modes also load English for E-numbers and Latin text. Text opens in an editable review box before analysis. The photo never leaves your phone; first use downloads ~6–10 MB, then OCR works offline.
- ⌨️ **Enter a barcode** — validated 8/12/13/14-digit input with a built-in example.
- 📋 **Paste an ingredient label** — works fully offline and recognises labels in **16 languages**.
- 🧭 **Transparent rulebook** — **28 rule groups** (3 explicit-haram, 25 source-dependent “check” groups) in [`js/rules.js`](js/rules.js).
- 🧩 **Clause-aware qualifiers** — `E471 (vegetable)` is cleared; `E471, vegetable oil` is not. `whey (microbial rennet)` is cleared; plain `whey` is checked.
- 🧾 **Real explanations** — every flag quotes the label clause, gives the reason, advice and common foods where it hides.
- 🌐 **Open Food Facts data** — free, keyless lookups with helpful not-found, busy, timeout, incomplete-data and offline states.
- 🕘 **Private recent checks** — up to 24 checks saved only in your browser, with one-tap reopen and two-step clear.
- 📲 **Installable PWA** — cached app shell, offline demo snapshots and local thumbnails; add to home screen on Android or iPhone.
- ♿ **Thoughtful UI** — mobile-first, keyboard-accessible dialogs, reduced-motion support, no horizontal overflow at 390 px.
- 🧪 **Tested** — 40 Node tests for the analyzer and API client, plus browser checks for scanning, multilingual OCR, photo uploads, errors, history and offline behaviour.
- 🔓 **Open source** — MIT-licensed code; the rulebook is readable and open to evidence-based corrections.

## How it decides

| Status | What it means | Example |
| --- | --- | --- |
| **Haram — avoid** | An explicitly forbidden ingredient is named. | `pork gelatin`, `lard`, `red wine`, `beer`, `blood` |
| **Mashbooh — needs checking** | The ruling depends on a source or certification the label does not state. | `gelatin`, `E471`, `rennet`, `carmine`, `natural flavouring`, `alcohol` |
| **Likely halal** | The rulebook found nothing to flag in the available ingredient list. **Not a certificate.** | `sugar, palm oil, hazelnuts, skimmed milk, cocoa, soy lecithin` |
| **Not enough information** | No usable ingredient list is available yet. | Unknown barcode, or an Open Food Facts entry with no ingredients |

**A few design details that matter**

- **Haram terms are narrow and explicit.** The `haram` level covers pork/pig
  derivatives, blood products and intoxicating drinks as listed ingredients.
- **Uncertainty is not flattened.** Carmine and shellac are kept at *check*
  with wording that explains that scholars and certifiers differ.
- **Gelatin E-number nuance.** Modern EU labels normally spell out
  “gelatin(e)”. Older/imported packs may show E441 or INS 428; the app matches
  the word and carries the number as a secondary hint.
- **Meat needs more than an ingredient list.** Plain chicken, beef, stock or
  broth is flagged as *check* because zabiha slaughter cannot be confirmed from
  the list. A community “halal” label lifts only that generic meat check — it
  never overrides pork, blood or intoxicants, and it is shown as an unverified
  claim.
- **No AI guesswork.** Screening is deterministic, inspectable pattern logic with
  tests. OCR (on-device Tesseract, not a generative AI) only turns a label photo
  into editable text; you review and correct it before HalalScan checks it.
- **Fatty-acid emulsifiers are checked too.** E470 and E473–E477 (including
  PGPR / E476 in chocolate) are flagged unless a plant source is named in the
  same clause.
- **Cheese and casein are checked for rennet.** `cheese`, `casein`, `caseinate`,
  `fromage`, `queso`, `Käse`, `奶酪`, `干酪`, `芝士` and similar terms trigger a
  rennet-source check unless the clause names a microbial/vegetable source or a
  vegan/plant qualifier. `cheese cultures` alone is not flagged.
- **China-ready barcode fallback.** If a barcode is missing from Open Food
  Facts (common for products sold in China), the result leads with **Read label
  photo instead** and explains that label OCR works on-device in Chinese,
  English, Bengali and 13 more languages.

Read the full reasoning, sources and limitations in [`docs/RESEARCH.md`](docs/RESEARCH.md).

## Rulebook at a glance

**Explicit haram (3):** pork/lard/pig derivatives · wine, beer & intoxicating drinks · blood & blood products.

**Check / mashbooh (25):** gelatin · mono- & diglycerides (E471/E472) · fatty-acid emulsifiers (E470, E473–E477 incl. PGPR/E476) · glycerin (E422) · carmine (E120) · shellac (E904) · L-cysteine (E920/E921) · rennet, cheese & casein · unspecified enzymes (incl. lipase & transglutaminase) · pepsin · alcohol/ethanol · natural & artificial flavourings · vanilla extract/essence · whey · lecithin (E322) · stearates (E570/E572) · polysorbates (E432–E436) · sorbitan esters (E491–E495) · stearoyl lactylates (E481/E482) · meat, poultry & stocks · bacon, ham & deli meats · animal fats/tallow/shortening · collagen · bone phosphate (E542) · inosinates (E627/E631/E635).

Label matching is implemented for **16 languages: English, French, German, Spanish, Italian, Portuguese, Dutch, Polish, Russian, Arabic, Bengali, Turkish, Indonesian/Malay, Chinese (Simplified & Traditional), Japanese and Korean**. Coverage beyond English is intentionally partial (key terms and common translations for each rule); **Chinese is the most extensively covered non-English language** — `猪`/`豬` catches pork derivatives such as `猪肉` and `猪油` as haram, while `明胶`, `食用香精`, `单,双甘油脂肪酸酯`, `胭脂虫红`, `乳清粉`, `起酥油`, `奶酪`/`芝士`/`酪蛋白`, rice wine and more are checked. Plant qualifiers like `植物油` still clear the relevant check.

### Built-in demo snapshots

No pack nearby? Four real Open Food Facts snapshots (captured 26 Dec 2026) work offline:

| Demo chip | Barcode | Result |
| --- | --- | --- |
| Pork gelatin | `3103220009802` | **Haram** — “gelatin pork” |
| Unspecified gelatin | `0042238302211` | **Check** — gelatin + flavours |
| Additives | `5000159484695` | **Check** — E471, sorbitan ester, whey, flavourings, vanilla extract |
| Clean label | `3017620422003` | **Likely halal** — soy lecithin is named |

Every snapshot has a **Check live data** button; it never pretends to be the current label.

**Test label OCR without a pack:** open the app → **Read label** → choose the matching language and one of the bundled sample labels: [English](assets/demo/sample-label-eng.png), [Bengali](assets/demo/sample-label-ben.png) or [Chinese (Simplified)](assets/demo/sample-label-zh.png). The extracted text opens in an editable review dialog before any analysis runs.

## Quick start

There is **no build step** and **no runtime dependency** to install.

```bash
git clone https://github.com/NurAlamRakib/halalscan.git
cd halalscan

# Serve locally (camera requires localhost or HTTPS)
python -m http.server 8080
# → open http://localhost:8080

# Run the analyzer + API client tests (Node 20+)
npm test
```

Or simply open the hosted app: **<https://nuralamrakib.github.io/halalscan/>**

> The service worker caches the app shell. During local development use a hard
> refresh or DevTools → Application → Service Workers → Update/Unregister if
> you change files and see stale assets.

## Using HalalScan

1. **Scan a product** — tap *Start camera*, hold the striped barcode inside the frame and keep the pack steady. On success the phone vibrates, the camera stops and the result appears.
2. **No camera for the barcode?** — tap *Barcode photo* and pick a clear barcode image, or *Enter code* and type the digits under the bars.
3. **No barcode, or it isn’t in Open Food Facts?** — tap **Read label**, choose the language printed on the pack (for China: **中文（简体）** or **中文（繁體）**; non-English modes also load English for E-numbers and Latin text), and pick a clear, flat photo of the ingredient list. The text is read on-device, then opens in an editable dialog for you to fix any OCR or E-number mistakes before tapping *Check ingredients*. Or tap *Paste label* and type the ingredients for a fully offline check.
4. **Read the result** — tap each finding to see the label clause, reason and advice; expand the full ingredient list; check any community halal/vegan/vegetarian claims.
5. **Install it** — on Android/Chrome use the browser menu → *Install app*; on iPhone/Safari use Share → *Add to Home Screen*.

> **OCR tips:** flat, well-lit, in-focus and filling the frame works best. Choose
> the language on the label — English OCR on a Chinese or Bengali label will
> produce nonsense. OCR can misread words and E-numbers (`E471` as `6471`);
> HalalScan repairs known parenthesised additive codes, but always review the
> extracted text. Label photos are never uploaded.
>
> **No detector is perfect.** HalalScan flags what its 28 rule groups recognise
> in 16 languages; it cannot guarantee that every haram ingredient in every
> language or phrasing will be caught, and it does not test the food itself.

## Architecture

```text
index.html                 Static app shell, views, dialogs, inline SVG icon sprite
css/styles.css             Design system, responsive layout, motion preferences
js/
  rules.js                 28 rule groups, certifier notes, sources (audit this first)
  analyzer.js              Normalisation, Unicode-aware matcher, verdict builder
  off.js                   Open Food Facts client, barcode checksum, error types
  demo-products.js         Four offline snapshots (ODbL data, local thumbnails)
  app.js                   Camera/file scanning, OCR flow, results, guide, history, routing
sw.js                      Service worker: app-shell + runtime cache (incl. OCR assets)
manifest.webmanifest       PWA metadata, shortcuts, icons
vendor/html5-qrcode.min.js Vendored barcode scanner library (Apache-2.0)
vendor/tesseract/          Vendored OCR engine, 6 core builds, 17 language models (16 languages)
assets/                    Fonts, icons, demo thumbnails, English/Bengali/Chinese sample labels, screenshots
tests/                     Node test suites (analyzer + OFF client)
docs/                      Research notes and LinkedIn launch drafts
tools/                     Screenshot capture helper + social-cover design
.github/                   Pages workflow, issue forms, PR template
```

**Data flow — barcode:** camera/photo decodes barcode locally → GS1 check → one
`GET https://world.openfoodfacts.org/api/v2/product/{barcode}.json` → ingredient
text normalised → rules matched clause-by-clause → result rendered with escaped
data → compact snapshot saved to `localStorage`.

**Data flow — label photo:** image resized locally on a canvas → Tesseract Web
Worker reads text on-device using the selected language model (plus English for
non-English selections) → full-width characters normalised → CJK OCR spacing
removed → known E-number OCR slips repaired → text fills the editable review
dialog → same deterministic analyzer runs offline. No image bytes leave the
device and no analytics or server of our own is involved.

## Testing

```bash
npm test
# ✔ 40 tests passing (rulebook integrity, snapshots, multilingual rules incl.
#   Bengali + Chinese, clause qualifiers, cheese/casein rennet checks,
#   E470/E473–E477 & enzymes, barcodes, API fallbacks, timeouts, aborts)
```

Browser verification was done with Playwright/Chromium during development:
desktop + 390 px mobile layouts, demo results, mocked and one real Open Food
Facts lookup, barcode-photo upload decode, fake-camera start/stop, **English,
Bengali, French and Chinese label OCR with editable review, CJK spacing and
E-number repair, 17-language select, empty/blurry photo error, cancellation,
and offline OCR after first use**, barcode-not-found → OCR fallback, guide
search and filters, history reopen/clear, dialogs, share fallback,
service-worker offline reload and offline error states. Details are in
[`docs/RESEARCH.md`](docs/RESEARCH.md#66-testing-and-validation).

## Privacy

- **Camera, barcode photos and label photos stay on-device.** Barcode decoding
  and OCR both run in your browser; no image is uploaded or stored.
- **No accounts, ads, trackers or remote scripts.** Fonts, icons, scanner and
  OCR engines, OCR language models and demo images are self-hosted.
- **OCR downloads once, then works offline.** The first label read in a given
  language fetches about 6–10 MB of text-reader and language files (selected
  language + English helper) from this site and caches them locally. Photos
  never leave the device.
- **One API request per live scan.** Only the barcode digits go to Open Food
  Facts. Pasting an ingredient list makes no network request.
- **History is local.** Recent checks live in this browser’s `localStorage` and
  can be cleared from the Recent tab. No analytics copy exists.
- **Product images** on live results are loaded from `images.openfoodfacts.org`
  when available.

## Research & sources

The research notes cover the user problem, competitive landscape, data-source
trade-offs, ingredient-by-ingredient findings, scholarly differences, design
decisions and validation gaps: [`docs/RESEARCH.md`](docs/RESEARCH.md).

Key sources include IFANCA’s consumer ingredient and dairy guidance, Open Food
Facts API documentation and terms, JAKIM, HFA, AHF, BPJPH and Qur’anic
references. Every rule card in the app also lists what to do and where the
ingredient commonly hides.

## Roadmap

**Shipped in v1.2.0:** OCR expanded to **17 models covering all 16 rulebook
languages** (including Simplified & Traditional Chinese) with English loaded as
a helper; OCR-first fallback when a barcode is not in Open Food Facts (with
clear messaging about limited coverage in China); deeper Chinese ingredient
rules (pork/lard, rice wines, emulsifiers, carmine, whey, cheese/casein,
animal fats, plant-enzyme exceptions); cheese/casein rennet checks; CJK OCR
spacing and full-width character cleanup; 40 tests.

**Previous — v1.1.0:** initial on-device OCR (English + Bengali), fatty-acid
emulsifier rule (E470/E473–E477 including PGPR), Bengali label rules,
four-tile quick actions.

**Next — planned, not yet shipped:**

- Automatic photo rotation/cropping, curved-label handling and multi-photo
  stitching; local translation of foreign ingredient lists.
- Deeper ingredient vocabularies for every OCR language beyond the current
  core rules (French, German, Spanish, Arabic, etc.).
- Scholar-reviewed standard profiles with cited positions rather than a vague
  strictness slider.
- Certifier and certificate lookup (number, scope, expiry) by region.
- Moderated correction queue with photo evidence, feeding fixes back to Open
  Food Facts.
- More UI languages (including RTL), shareable result cards, and a larger
  labelled evaluation set.

See [`CHANGELOG.md`](CHANGELOG.md) for release notes.

## Contributing & corrections

Corrections are welcome — especially from people who can photograph the actual
label.

- **Wrong result or missing flag?** Open a [Data or rule correction](https://github.com/NurAlamRakib/halalscan/issues/new?template=correction.yml) with the exact ingredients and, if possible, a photo.
- **Code, rulebook, translations, docs?** Read [`CONTRIBUTING.md`](CONTRIBUTING.md) and open a pull request.
- **Security issue?** Follow [`SECURITY.md`](SECURITY.md) — please report privately.

Please keep disagreements about rulings respectful and evidence-based. HalalScan
does not employ a mufti; it documents uncertainty instead of hiding it.

## Share the project

If HalalScan is useful to you, share the live link:

[![Share on LinkedIn](https://img.shields.io/badge/Share%20on-LinkedIn-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fnuralamrakib.github.io%2Fhalalscan%2F)
[![Star on GitHub](https://img.shields.io/badge/Star%20on-GitHub-15231f?style=for-the-badge&logo=github&logoColor=white)](https://github.com/NurAlamRakib/halalscan)

Ready-to-edit launch posts are in [`docs/LINKEDIN_POST.md`](docs/LINKEDIN_POST.md).

## Credits & licence

Built by **Nur Alam Rakib** ([@NurAlamRakib](https://github.com/NurAlamRakib)).

- Product data and demo snapshots: [Open Food Facts](https://world.openfoodfacts.org/) contributors, ODbL.
- Barcode scanning: [html5-qrcode](https://github.com/mebjas/html5-qrcode) v2.3.8, Apache-2.0 (vendored unmodified).
- On-device OCR: [Tesseract.js](https://github.com/naptha/tesseract.js) v7.0.0 + [tesseract.js-core](https://github.com/naptha/tesseract.js-core) v7.0.0 and 17 `tessdata_fast` language models, Apache-2.0 (vendored).
- Typefaces: Fraunces and Manrope, SIL OFL 1.1 (self-hosted).
- Logo, UI icons, screenshots and social cover: original work for this project.

HalalScan’s code and documentation are released under the [MIT licence](LICENSE).
Third-party data, fonts, libraries and demo product imagery remain under their
own terms — see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

<div align="center">
<sub>“O mankind, eat from whatever is on earth [that is] lawful and good.” — Qur’an 2:168</sub>
</div>
