# Contributing to HalalScan

Thank you for helping make packaged food easier to check. HalalScan is a small,
static, dependency-free web app, so contributing is straightforward — and
religious accuracy matters more than shipping fast.

## Ground rules

1. **HalalScan is not a mufti, certifier or laboratory.** Never add copy that
   declares a specific brand “certified halal” or issues a blanket fatwa. Use
   the four existing statuses and explain uncertainty honestly.
2. **Show your evidence.** Every rule needs a reason, practical advice and a
   source in `docs/RESEARCH.md` (certifier guidance, manufacturer
   documentation, a primary text, or peer-reviewed food-science literature).
3. **When scholars or certifiers differ, use `check`.** `haram` is reserved
   for ingredients that are explicitly forbidden across the schools (pork and
   pig derivatives, blood, intoxicating drinks).
4. **Never commit secrets, analytics or trackers.** Camera frames and photos
   must stay on-device. History stays in `localStorage`.
5. **Respect people.** Corrections are about labels and evidence, not about
   judging shoppers or other schools of thought.

## Run it locally

No build step is needed.

```bash
# 1. Clone and enter the project
git clone https://github.com/NurAlamRakib/halalscan.git
cd halalscan

# 2. Serve it locally (Node 20+ for tests)
python -m http.server 8080
# open http://localhost:8080

# 3. Run unit tests
npm test
```

Camera access requires `localhost` or HTTPS. Photo upload and pasted labels
work without a camera. The four demo snapshots work offline once the service
worker has cached them.

## Project map

| Path | What lives there |
| --- | --- |
| `index.html` | Static markup: scan view, guide, recent, about, dialogs, inline icon sprite |
| `css/styles.css` | Design tokens, responsive layout, animations |
| `js/rules.js` | The rulebook, certifier notes and sources (single source of truth) |
| `js/analyzer.js` | Text normalisation, clause-aware matcher, product/manual verdicts |
| `js/off.js` | Open Food Facts client, barcode validation, error types |
| `js/demo-products.js` | Four offline snapshots from Open Food Facts |
| `js/app.js` | UI state, camera/file scanning, on-device OCR flow, history, routing, guide rendering |
| `sw.js`, `manifest.webmanifest` | PWA offline shell/runtime cache and install metadata |
| `vendor/html5-qrcode.min.js` | Barcode decoding library (Apache-2.0) |
| `vendor/tesseract/` | Tesseract.js v7, 6 core builds, 17 OCR language models covering 16 languages and licences |
| `tests/analyzer.test.js`, `tests/off.test.js` | Node tests for rules and API client |
| `docs/RESEARCH.md` | Research notes, sources and design decisions |
| `docs/LINKEDIN_POST.md` | Launch post drafts for sharing the project |
| `tools/` | Screenshot capture helper, social-cover design and sample-label workflow |

## Changing the rulebook

Rules live in `js/rules.js`. Each rule has:

- `id`, `name`, `code` (E-number / INS number if any), `group`, `level`
  (`haram` or `check`), search `aliases`;
- `patterns`: regular expressions run against normalised text. `\b` and `\w`
  are upgraded to Unicode-aware versions at compile time, so they work for
  Arabic, Cyrillic, Hangul and other scripts;
- optional `exceptions`: phrases to remove for that rule before matching
  (for example `wine vinegar` for the intoxicants rule);
- optional `allowContext`: a regex tested against the **clause around the
  match**. Commas/semicolons split clauses, so `E471 (vegetable)` is cleared
  while `E471, vegetable oil` is still flagged;
- `reason`, `advice` and `foundIn` (shown in results and the guide).

Normalisation: lowercase → fold accent-like characters → strip Latin combining
marks and Arabic harakat → keep clause punctuation → convert hyphens/slashes
to spaces → convert `&` to `and`. Hangul and kana are recomposed with NFC.

Checklist for a rulebook PR:

- [ ] Add positive tests (flag is raised) and negative tests (qualified or
      unrelated phrases do not raise it) in `tests/analyzer.test.js`.
- [ ] Add an alias for every common label name users might search (including
      non-English names where you can verify them).
- [ ] Cite the source in the rule's README/doc entry or in `docs/RESEARCH.md`.
- [ ] If the item is genuinely disputed, keep `level: "check"` and describe the
      difference in plain language.
- [ ] Update `META.lastReviewed` and bump the service-worker cache version if
      you are preparing a release.
- [ ] Run `npm test`.

### False positives and false negatives

The engine deliberately values not giving false reassurance over sounding
confident. Still, a wrong flag erodes trust. If you can make a qualifier rule
narrower without losing real cases, add tests for both sides. The
`exceptions`/`allowContext` behaviour is covered in `tests/analyzer.test.js`.

## Changing the interface

- Keep everything working with **zero build tools** and no external CDN
  requests at runtime.
- All dynamic content from Open Food Facts or local storage must pass through
  `esc()` (or `textContent`) before entering HTML. Product images must go
  through `safeImageUrl()`.
- Preserve keyboard access, visible focus rings, `aria-label`/`aria-live`
  regions and the mobile bottom navigation.
- Respect `prefers-reduced-motion`.
- Run `node --check js/app.js` and smoke-test both a 390 px mobile viewport and
  a 1440 px desktop viewport. `tools/capture_screenshots.py` can refresh the
  README and social-cover images.

## Reporting a wrong product

Product records come from Open Food Facts. If a label is wrong, use the
**Data or rule correction** issue form and include a photo of the ingredient
list. If you can, also fix the product directly on
[Open Food Facts](https://world.openfoodfacts.org/) so every app benefits.

## Adding an OCR language

The label rulebook and the OCR reader are separate:

1. **Label matching** means adding keywords to rules in `js/rules.js`. Always add
   positive *and* negative tests in `tests/analyzer.test.js`.
2. **OCR** means adding a `traineddata.gz` model under
   `vendor/tesseract/lang/`, adding an `<option>` in `index.html#ocrLang`, adding
   the code and display label to `OCR_LANG_LABELS` / `OCR_E_CODES` as needed in
   `js/app.js`, and updating the first-use size note. Non-English models are
   loaded alongside `eng` automatically. Do **not** precache language models in
   `sw.js`; they are cached at runtime on first use. Test the new language
   offline after one online run, check CJK/RTL spacing in `cleanOcrText`, and
   include the model's licence in `vendor/tesseract/README.md`.

Never add OCR or analytics services that upload label photos. OCR output is
always user-reviewed before analysis. Do not claim that OCR or the rulebook can
guarantee detection of every haram ingredient; report coverage and limits
honestly.

## Translations

The rulebook and OCR already cover labels beyond English, but the interface is
English-first. When adding a UI language:

- keep English as the fallback and persist the choice locally;
- do not translate religious terms into misleading equivalents (for example,
  keep *mashbooh* explained rather than flattening it to “maybe haram”);
- have a speaker review the wording before merging.

## Commits and pull requests

Small, focused commits are appreciated, for example:

```text
feat(rules): flag French "petit-lait" as whey
feat(ocr): add Bengali label model with review-before-check flow
fix(ui): keep history results visible on mobile
docs: add IFANCA dairy source to research notes
```

By contributing you agree that your code and documentation contributions are
licensed under the project's MIT licence and that data contributions follow
Open Food Facts' ODbL terms.
