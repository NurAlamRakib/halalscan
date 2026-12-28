# Changelog

All notable changes to HalalScan are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
semantic versioning.

## [1.2.0] — 2026-12-28

### Added

- **OCR expanded from 2 to 17 language models, covering all 16 rulebook
  languages:** English, Chinese (Simplified), Chinese (Traditional), Bengali,
  Arabic, French, German, Spanish, Italian, Portuguese, Dutch, Polish, Russian,
  Turkish, Indonesian, Japanese and Korean. Non-English choices automatically
  load English alongside the chosen language so E-numbers and Latin text are
  still recognised.
- **Stronger Chinese label rules:**
  - single-character `猪` / `豬` catches pork derivatives such as `猪肉`,
    `猪油`, `猪骨` and `猪皮` as **haram** (previously `猪油` could be only a
    generic fat check);
  - more intoxicants (`米酒`, `清酒`, `梅酒`, `白兰地`, `威士忌`, `伏特加`,
    `香槟`, `酒酿`, etc.) while keeping `酒石酸` (tartaric acid) unflagged;
  - E470/E473–E477 Chinese names (`聚甘油聚蓖麻醇酸酯`, `聚甘油脂肪酸酯`,
    `蔗糖脂肪酸酯`, `丙二醇脂肪酸酯`);
  - more Chinese names for glycerin (`丙三醇`), cheese/casein (`奶酪`, `干酪`,
    `芝士`, `起司`, `乳酪`, `酪蛋白`) and animal fats (`牛油` with a `牛油果`
    avocado exception);
  - Chinese plant-enzyme exceptions (`木瓜蛋白酶`, `菠萝蛋白酶`, etc.) and
    `水解动物蛋白` as a meat check;
  - punctuation-tolerant `单，双甘油脂肪酸酯` / `单,双甘油脂肪酸酯` matching.
- **Cheese, casein and caseinate** now fall under the rennet rule with a
  clause-level check for a stated microbial/vegetable source across English,
  French, German, Spanish, Italian, Portuguese, Dutch, Polish, Russian, Arabic,
  Bengali, Turkish, Indonesian, Chinese, Japanese and Korean. `cheese cultures`
  and vegan cheese are not flagged.
- **Barcode-not-found flow now leads with OCR:** “Read label photo instead”
  is the primary action and explains that Open Food Facts coverage is limited
  for many products sold in China. Incomplete-product cards also lead to OCR.
- **CJK-aware OCR cleanup:** OCR-inserted spaces between Chinese/Japanese/Korean
  characters are collapsed (`猪 肉` → `猪肉`), and full-width ASCII characters
  (`Ｅ４７６（植物油）`) are normalised before checking.
- Bundled `sample-label-zh.png`, Chinese OCR screenshots and updated social
  copy.

### Changed

- Rennet rule renamed **“Rennet, cheese & casein”** with the expanded patterns
  and a `cheese cultures` exception.
- `normalizeText` converts full-width ASCII forms to ASCII, improving Chinese
  and Japanese labels.
- Service-worker cache and metadata bumped to `1.2.0`; tests increased to 40.

### Fixed

- `甘油` (glycerin) no longer false-flags inside `单,双甘油脂肪酸酯`,
  `聚甘油脂肪酸酯` and related glyceride names; free `甘油` / `丙三醇` is still
  checked.
- `牛油果` (avocado) is no longer mistaken for `牛油` (animal fat/butter).
- Chinese `木瓜蛋白酶` (papain) and similar plant enzymes are no longer flagged
  as unspecified enzymes.

## [1.1.0] — 2026-12-26

### Added

- **On-device label photo OCR** using vendored Tesseract.js v7.0.0:
  - *Read label* quick action and dialog with progress reporting.
  - English (`eng`) and Bengali (`ben`) fast models.
  - Extracted text opens in the existing ingredient dialog for editing/review
    before analysis; OCR photos never leave the device.
  - Cancellation, blank-photo, decode-error and missing-library states.
  - Narrow parenthesised E-number OCR repair (e.g. `(6471)` → `(E471)` only
    for known additive codes).
  - Lazy-loaded worker/core/language assets (~5–6 MB first use) cached by the
    service worker for offline reuse.
- **New rule group — fatty-acid emulsifiers (E470, E473–E477)** including
  PGPR/E476, with plant-source clause qualifiers. Rulebook is now 28 groups
  (3 haram + 25 check).
- **Bengali label matching** across key rule families (pork, gelatin, meats,
  alcohol, flavourings, carmine, shellac, enzymes, rennet, whey, lecithin,
  animal fats), bringing label-language coverage to 16.
- Extra enzyme terms: lipase, transglutaminase and protein glutaminase
  (microbial/plant qualifiers clear them).
- Bundled synthetic sample labels for testing OCR:
  `assets/demo/sample-label-eng.png`, `assets/demo/sample-label-ben.png`.
- Four-tile quick actions (Barcode photo, Enter code, Read label, Paste label),
  redesigned for desktop and a 2×2 touch grid on mobile.
- Footer version badge, `CHANGELOG.md`, `THIRD-PARTY` OCR notices and refreshed
  screenshots/social cover.
- 2 new test blocks (38 total) covering fatty-acid emulsifiers, lipase/
  transglutaminase and Bengali label scenarios.

### Changed

- Unicode word boundaries now include combining marks (`\p{M}`) so Indic
  scripts with vowel signs behave as whole words.
- Normalisation maps Bengali/Devanagari dandas (`।`, `॥`) to clause boundaries.
- Version bumped to `1.1.0` in package metadata, analyzer, Open Food Facts
  User-Agent and service-worker cache.
- Service worker precaches `tesseract.min.js` only; OCR worker/core/language
  files use runtime caching to avoid a large first-load download.

### Fixed

- OCR text that reads a leading `E` in parenthesised additive codes as `6` is
  repaired for known rulebook codes rather than rejecting valid flags.
- Quick-action layout no longer overflows or squeezes labels at 360–390 px.
- OCR success no longer shows a toast behind the next modal dialog; the review
  hint inside the dialog explains what to check.

## [1.0.0] — 2026-12-26

### Added

- Initial public release: installable PWA with on-device camera barcode
  scanning, barcode photo upload, manual barcode entry, offline ingredient
  pasting, Open Food Facts lookups, transparent clause-aware rulebook
  (27 rule groups, 15 label languages), searchable ingredient guide, certifier
  notes, recent checks, share/report actions, four offline demo snapshots,
  service-worker offline shell and 36 Node tests.
