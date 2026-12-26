# LinkedIn launch pack

Everything below is ready to copy. The live link is:

**https://nuralamrakib.github.io/halalscan/**

> Publishing note: this repository ships with drafts and a one-click LinkedIn
> share link, not an auto-posting bot. LinkedIn's API requires your own OAuth
> token and author URN, and a token must never be committed here. Use the
> [LinkedIn share composer](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fnuralamrakib.github.io%2Fhalalscan%2F)
> or paste one of the posts below into LinkedIn.

---

## Option A — Launch story (recommended, ~2,250 characters)

> **I built a halal food scanner that shows its reasoning — not just a red or green box.**
>
> Imagine standing in a supermarket abroad, holding a packet, trying to work out whether “E471”, “gelatine” or “natural flavouring” is something you should avoid — in a language you don’t fully read.
>
> That daily reading problem is why I built **HalalScan**.
>
> It’s a free, private, installable web app (PWA) that lets you:
> 📷 Scan a product barcode with your phone camera
> 🖼️ Upload a barcode photo or type the code
> 🏷️ Photograph the ingredient list — on-device OCR reads English and Bengali labels, then lets you correct the text before checking
> 📋 Or paste an ingredient list offline
> 🌍 Check labels written in 16 languages, including English, Arabic, Bengali, French, German, Spanish, Turkish, Chinese, Japanese and Korean
> 🧾 See the exact label clause, why it matters, and what would clear it
>
> What makes it different is what it refuses to do:
>
> ❌ It does not issue fatwas or call products “certified halal”.
> ⚠️ For disputed or source-dependent ingredients — carmine, shellac, animal rennet, gelatin, alcohol carriers — it says **“Check”** and explains why.
> ✅ When nothing in its 28 rule groups is triggered, it says **“No flagged ingredients”**, never “guaranteed halal”.
> 🔒 Camera frames and label photos never leave your phone. No accounts, no ads, no analytics. Live lookups send only the barcode digits to Open Food Facts.
>
> I also kept the research honest: the rulebook is open source, every flag has a reason, and 38 automated tests check the logic, edge cases and four real product snapshots. The new label OCR is tested for English and Bengali, repairs known E-number misreads like `(6471)` → `(E471)`, and works offline after first use.
>
> It is an early v1.1.0. It cannot test food in a lab, OCR can misread curved or blurry labels, Open Food Facts does not have every product, and scholars differ on some ingredients. Those limits are written into the app itself.
>
> Try it (no sign-up): **https://nuralamrakib.github.io/halalscan/**
> Source code: **https://github.com/NurAlamRakib/halalscan**
>
> If you try it, please tell me one thing: a product it got wrong, an ingredient it missed, or a feature you would actually use in a supermarket. That feedback will shape v1.2.
>
> #HalalFood #MuslimTech #OpenSource #PWAs #JavaScript #IslamicFinance #FoodTech #BuildInPublic

**Suggested image order (4-image carousel):** `assets/screenshots/og-cover.png`
first, then `ocr-review-desktop.png`, `result-haram.png` and
`mobile-result-clean.png`. `guide-desktop.png` and `mobile-ocr-dialog.png` are
good second-post or comment images.

---

## Option B — Technical / builder angle (~1,500 characters)

> **How do you build a halal food scanner that doesn’t pretend to be a mufti?**
>
> I spent the last few days researching, designing and shipping **HalalScan** — an open-source PWA that helps Muslims check packaged food when halal labels are rare.
>
> The tech stack is intentionally boring so the logic is easy to audit:
> • Vanilla HTML/CSS/JS, no framework and no build step
> • On-device barcode decoding with html5-qrcode (camera never uploaded)
> • Open Food Facts API v2 for ingredient data (ODbL, no API key)
> • On-device label OCR with Tesseract.js v7 (English + Bengali), lazy-loaded and cached for offline use
> • A deterministic rulebook: 28 rule groups, Unicode-aware regex, clause-level qualifiers
> • A service worker for offline app-shell, OCR assets and four bundled demo snapshots
> • 38 Node tests + Playwright checks for mobile/desktop, camera, barcode upload, label OCR, offline mode and error states
>
> The hardest part wasn’t the scanner. It was designing rules that are cautious without being useless:
>
> → `E471 (vegetable)` should be cleared, but `E471, vegetable oil` should not.
> → `whey (microbial rennet)` is different from plain `whey`.
> → “Pork gelatin” is one haram finding, not a pork flag plus a redundant gelatin flag.
> → “Alcohol-free vanilla extract” must not trigger the alcohol rule.
> → A halal label claim on Open Food Facts is community data, not a certificate — it can lift the generic meat check, but never pork, blood or wine.
> → Label OCR has to stay honest too: extracted text opens in an editable review step, and only known parenthesised E-codes are repaired (e.g. `(6471)` → `(E471)`).
>
> There’s no generative AI guesswork in v1.1. Every flag quotes the label clause, explains the concern and says what to do next. OCR now ships for English and Bengali; scholar-reviewed profiles remain on the roadmap.
>
> Try it: **https://nuralamrakib.github.io/halalscan/**
> Code + research notes: **https://github.com/NurAlamRakib/halalscan**
>
> Feedback from Muslims who shop abroad, halal certifiers, scholars and fellow builders is very welcome.
>
> #BuildInPublic #OpenSource #JavaScript #PWA #FoodTech #MuslimTech #ProductDesign

---

## Option C — Short post (~700 characters)

> I built **HalalScan** — a free, private halal food checker for Muslims living where halal labels are rare.
>
> 📷 Scan a barcode — or photograph the ingredient label
> 🏷️ On-device OCR for English & Bengali labels, with a review step
> 📋 Or paste an ingredient list offline
> 🧾 See the label clause, why it was flagged and what to check next
> 🔒 No account, no ads, photos stay on your device
>
> It’s deliberately honest: gelatin, E471, carmine and alcohol carriers get a **“Check”** — not a fake fatwa. 28 open-source rule groups, 16 label languages, installable as a PWA, 38 tests.
>
> Try it: https://nuralamrakib.github.io/halalscan/
> Code: https://github.com/NurAlamRakib/halalscan
>
> Tell me what it gets wrong — label photos and corrections are how it improves. 🙏
>
> #HalalFood #OpenSource #PWA #MuslimTech

---

## Suggested first comment

> A few notes for anyone trying it 👇
>
> • Tap one of the **built-in demo snapshots** on the scan card to see all result types offline — Haribo Goldbears (haram, pork gelatin), Haribo US (check, unspecified gelatin), Twix glacé (check, E471 + whey + flavourings) and Nutella (no flagged ingredients).
> • Tap **Read label** to try on-device OCR with the bundled [English sample label](https://nuralamrakib.github.io/halalscan/assets/demo/sample-label-eng.png) or [Bengali sample label](https://nuralamrakib.github.io/halalscan/assets/demo/sample-label-ben.png). Pick the matching language; OCR text opens in an editable review box before checking.
> • Not near a product? Tap **Paste label** and type any ingredient list — it works with no network.
> • Live barcodes come from **Open Food Facts**, a community-maintained open database. If a product is missing, you can add it there, or paste the ingredients straight into HalalScan.
> • It is **not a fatwa or certificate**. Scholars and certifiers differ on carmine, shellac, alcohol carriers and more — those are marked “Check” with an explanation.
> • Found a mistake? Open an issue with a photo of the label: https://github.com/NurAlamRakib/halalscan/issues
>
> Jazakum Allahu khairan for any honest feedback.

---

## How to publish

1. Open the [LinkedIn share composer](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fnuralamrakib.github.io%2Fhalalscan%2F)
   while signed in to your LinkedIn account (this opens LinkedIn's own composer
   with the URL attached; LinkedIn does not let a website pre-fill the post text).
2. Choose **Option A** (or B/C), paste it into the composer and attach the
   screenshots listed above.
3. Add the first comment after posting.
4. Pin the post to your profile's *Featured* section so recruiters and
   collaborators see it alongside the GitHub repository.
5. Reply to early comments with specifics; invite label corrections to GitHub
   issues rather than arguing rulings in the comments.

## Follow-up posts to schedule

- **Week 1 — “What I learned building rule-based food checks.”** Share one
  concrete edge case (`E471 (vegetable)` vs `E471, vegetable oil`) and ask what
  other label quirks people see.
- **Week 2 — “Scholars and certifiers: help review the rulebook.”** Invite
  qualified reviewers to critique the `check` categories and sources.
- **Week 3 — “From 4 demos to real shelves.”** Share anonymised stats you
  choose to collect manually (not analytics): how many demo snapshots were
  tried, what corrections came in, which products were missing from Open Food
  Facts.
- **Month 2 — Roadmap update.** Report what shipped (OCR languages/improvements,
  corrections, more languages) and what is deliberately still out of scope.

## Do not claim

- Do not say HalalScan is AI-powered or lab-tested. v1.1.0 is deterministic
  rule-based screening; OCR is on-device Tesseract text extraction reviewed by
  the user, not a generative verdict.
- Do not claim it is “the first” or “the biggest” halal scanner; the research
  notes list established competitors.
- Do not claim endorsements from IFANCA, JAKIM, Open Food Facts or any certifier.
- Do not promise that “Likely halal” guarantees a product is halal.
