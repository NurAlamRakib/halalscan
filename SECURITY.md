# Security policy

HalalScan is a static, client-side progressive web app. It has no server, no
user accounts and no secrets.

## Reporting a vulnerability

Please use GitHub's private vulnerability reporting on the repository
(**Security → Report a vulnerability**) rather than opening a public issue.
Include the affected file or feature, steps to reproduce, and the impact you
expect.

Useful reports include:

- Cross-site scripting (XSS) through product names, ingredient text, label
  tags, image URLs or history entries loaded from Open Food Facts / local storage.
- A barcode or ingredients payload that can escape the analyzer or UI sandbox.
- Leaking camera frames, scan history or other device data anywhere off-device.
- A dependency or service-worker bug that could serve altered content.

## Out of scope

- Wrong or incomplete Open Food Facts entries (use the **Data or rule
  correction** issue form).
- Disagreements about religious rulings (open a respectful rulebook issue with
  sources; HalalScan is an educational screening tool, not a fatwa authority).
- Missing security headers that GitHub Pages does not allow repositories to
  configure (for example custom CSP headers).

## Privacy model

- Camera frames, uploaded barcode photos and label photos for OCR are processed
  in the browser only. OCR runs in a Web Worker using bundled Tesseract.js files.
- A live barcode lookup sends only the barcode digits to
  `world.openfoodfacts.org`. No account, device identifier or analytics payload
  is attached by HalalScan. OCR and pasted-text checks make no Open Food Facts
  request.
- On first OCR use, the browser downloads the text-reader worker, one core
  build and the selected language model from this site; they are cached locally
  for offline reuse.
- Recent checks are stored in the browser's `localStorage` and can be cleared
  from the Recent tab.
- Demo snapshots and their thumbnails are bundled locally and need no network.
