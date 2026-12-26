# Changelog

All notable changes to HalalScan are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
semantic versioning.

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
