# HalalScan research notes

**Researched and written:** 26 December 2026 · **Updated for v1.1.0:** 26 December 2026 · **Updated for v1.2.0:** 28 December 2026  
**Author:** Nur Alam Rakib ([@NurAlamRakib](https://github.com/NurAlamRakib))  
**Live app:** <https://nuralamrakib.github.io/halalscan/>  
**Code:** <https://github.com/NurAlamRakib/halalscan>

> These are product-research notes, not a fatwa. For religious rulings, consult a
> qualified scholar or a certifier you trust. For food safety, consult the
> manufacturer and local food authorities.

## 1. Executive summary

Muslims living in countries where most packaged food is not certified halal
face a daily reading problem: small ingredient lists, unfamiliar additive codes
and often a foreign language. Existing halal scanners solve parts of this, but
many depend on a proprietary product database, charge subscriptions or ads, and
give a binary verdict with little visible reasoning.

I built **HalalScan** as a deliberately small, transparent alternative:

- **Phone barcode scanning in the browser** (camera processed on-device) plus
  photo upload, manual barcode entry, **on-device OCR of label photos in all 16
  rulebook languages (17 models, including Simplified and Traditional Chinese)**
  and offline ingredient-list pasting. When a barcode is missing from Open Food
  Facts — common for products sold in China — the app leads with **Read label
  photo instead**.
- **A public-source product lookup** through Open Food Facts (ODbL), with no API
  key and no backend.
- **A 28-group, source-aware rulebook** (3 explicit *haram* groups, 25
  *check*/mashbooh groups) written in the open and covered by automated tests.
- **Clause-level qualifiers** so “E471 (vegetable)” is treated differently from
  “E471, vegetable oil”, and “whey (microbial rennet)” differently from plain
  “whey”.
- **Multilingual label matching** across 16 languages (now including Bengali),
  with Unicode-aware word boundaries and script normalisation.
- **Honest statuses**: *Haram — avoid*, *Mashbooh — needs checking*,
  *Likely halal* (no flagged ingredients — not a certificate) and *Not enough
  information*.
- **Privacy by design**: no accounts, ads, analytics or trackers; scan history
  stays in the browser; camera frames never leave the device.

**Core finding from the research:** the hard problem is not scanning a barcode.
It is deciding what to do with an incomplete, sometimes stale, community-edited
ingredient list *without overstating certainty*. HalalScan therefore shows the
flagged clause, explains the concern, states what would clear it (for example a
vegetable or microbial source) and refuses to call a product certified halal.

---

## 2. User problem and scope

### Who this is for

- Muslims living in non-Muslim-majority countries (Europe, North America,
  Australia, East Asia and elsewhere) who shop in mainstream supermarkets.
- Students, travellers, new migrants and parents buying packaged snacks,
  sweets, bread, cheese, instant noodles and frozen food.
- People who can read the label but not quickly in the local language, or not
  while standing in a busy aisle.

### The job to be done

> “I am holding a pack. Tell me quickly whether anything in this ingredient
> list is clearly haram or commonly doubtful, and show me why so I can decide
> whether to put it back.”

### In scope for v1.2.0

Barcode camera scan, barcode photo upload, barcode entry, on-device OCR of
ingredient-label photos in all 16 rulebook languages (17 Tesseract models),
an editable review step, OCR-first fallback when a barcode is not found,
offline ingredient pasting, labelled ingredient guide, recent checks, PWA
installation, source citations and correction reporting. Chinese label
coverage is the deepest non-English vocabulary (pork/lard, gelatin, alcohol,
flavouring, E-numbers, carmine, whey, cheese/casein, fats and more); cheese and
casein are checked under the rennet rule across languages.

### Explicitly out of scope for v1.2.0

Certification verification, laboratory testing, religious verdicts for specific
schools of thought, OCR for languages outside the 16-language rulebook,
automatic photo rotation/curvature correction, foreign-label translation,
restaurant location, prayer times and product recommendations. (See §8 for the
roadmap.)

---

## 3. What already exists

I reviewed public app-store listings and independent/vendor comparison pages
published in 2026. Store figures and rankings change frequently; vendor-written
comparisons are marked as such.

| Product | Approach | What it does well | Gaps HalalScan targets |
| --- | --- | --- | --- |
| **TagHalal** (MyOnlyIslam) | Own barcode database, OCR fallback, madhab selection | Very large install base and product coverage; 21 languages claimed | Ads/freemium limits; proprietary rulings; less visible ingredient-level reasoning |
| **Scan Halal** | Manually researched US/Canada database | Specialists verify ingredient sources | Geographic focus (US/Canada); dated UI; subscription; barcode-only for many products |
| **Halal Check** | AI ingredient analysis + E-number database | Photo of ingredient list; broad feature set | AI can be non-deterministic; freemium limits; not focused on offline use |
| **HalalChecker AI / Tayib** | AI OCR from label photos | Works when a barcode is missing; modern interface | Small databases; subscription; results depend on model judgement |
| **Halal Food Scanner** (2026 entrant) | Open Food Facts + reviewed E-number/ingredient table, ingredient OCR | Ingredient-by-ingredient reasons; six UI languages | Camera/ingredient scans limited on the free tier; no certifier-logo check; relatively new |
| **Yuka** | Health/nutrition scoring | Excellent nutrition/risk scanning | Not a halal tool; can score a product highly despite pork gelatin or animal rennet |

**What this means.** The market is not empty, and competitors have larger
databases, OCR and more polished native apps. A new project cannot win by
claiming to be the biggest database. Its realistic wedge is **trust through
transparency**: an open, tested rulebook; clause-aware explanations; offline
pasting; privacy with zero tracking; and a free PWA that needs no install.

**Positioning statement**

> For Muslims shopping where halal labels are rare, HalalScan is a free,
> private first check that shows *why* an ingredient was flagged — not a fatwa,
> not a certificate and not a black-box AI guess.

Sources: vendor/independent 2026 comparisons listed in §10 (Halal Food Scanner
comparison page, HalalLens, HalalChecker, Tayib).

---

## 4. Data-source evaluation

### 4.1 Options considered

| Source | Access | Freshness / coverage | Licence | Verdict |
| --- | --- | --- | --- | --- |
| **Open Food Facts** | Free, keyless REST API v2 | Global crowd-sourced; strong in Europe/North America, uneven elsewhere; records can be incomplete or vandalised | ODbL (database), DBCL (contents) | **Chosen for v1** |
| GS1 / national barcode registries | Restricted / licensed | Authoritative brand & pack data | Commercial | Not feasible for a free MVP |
| Retailer product APIs | Partner-only, region-specific | Good locally | Contractual | Too fragmented for v1 |
| Halal certifier databases (JAKIM, IFANCA, HFA, AHF, BPJPH/MUI) | Websites/directories, little standardised open API | Authoritative *within* each certifier's scope | Varies; no universal open barcode lookup | Roadmap; cited as verification guidance |
| Commercial nutrition / barcode APIs | Paid API keys | Clean but largely nutrition-focused | Commercial | Adds cost and still gives no halal ruling |
| Own crowdsourced database | Full control | Cold-start problem | Ours | Future layer on top of OFF |

### 4.2 Why Open Food Facts

- **Open and free**: API v2 product lookup needs no key or account, and the data
  licence permits reuse with attribution/share-alike.
- **Ingredient-first**: records include `ingredients_text`, often an English
  translation (`ingredients_text_en`), `additives_tags`, `labels_tags`,
  `categories_tags`, `image_front_*` and `last_modified_t`.
- **Already global**: better than starting from zero, especially in Europe,
  where a single pack may list ingredients in several languages.

**Constraints and how the app handles them**

- **Rate limits.** Open Food Facts' API documentation lists read limits
  (at the time of research, roughly 15 product lookups/minute/IP and
  10 search queries/minute/IP; limits can change). HalalScan makes **one
  GET request per live scan**, performs no search-as-you-type requests and
  retries only the single UPC-A/EAN-13 zero-padding variant when a barcode is
  not found. A 429/503 response shows a friendly “busy, try again” state and is
  not hammered with retries.
- **Identification.** Open Food Facts asks API clients to send a descriptive
  `User-Agent`. Browser `fetch()` forbids setting that header, so the client
  sends it on server-side/test calls (`HalalScan/1.2.0 (...)`); the frontend
  sends only safe standard headers (`Accept: application/json`). A future
  Cloudflare Worker proxy could add a server User-Agent and shared cache.
- **Data quality.** Ingredients are community-editable and may be stale. The app
  shows the last-modified date, links to the Open Food Facts product page,
  displays an “out of date / compare with the pack” note and provides a
  prefilled issue report.
- **Incomplete records.** Unknown barcode → friendly “No match yet” state with
  paste-ingredients and “Add to Open Food Facts” actions. Product found without
  ingredients → “No ingredient list added yet” state. Additive tags alone are
  used only as a clearly labelled partial fallback.
- **Offline.** Demo snapshots and their thumbnails are bundled locally. The
  service worker caches the app shell; live data and scan history are handled
  separately (history snapshots live in `localStorage`).

### 4.3 Four built-in snapshots (captured 26 Dec 2026)

Snapshots make demos and tests deterministic and let users try the app without
a network connection. They are clearly labelled as snapshots and have a
**Check live data** button.

| Snapshot | Barcode | Result in HalalScan | Why it is a useful test |
| --- | --- | --- | --- |
| Haribo Goldbears 300 g | `3103220009802` | **Haram — avoid** (pork) + check (flavourings) | OFF text contains “gelatin pork”; tests explicit-haram detection and absorption of the redundant gelatin check |
| Haribo Goldbears (US) | `0042238302211` | **Mashbooh** (gelatin) + check (flavourings) | Unspecified gelatin must not be declared haram on its own |
| Twix glacé (France) | `5000159484695` | **Mashbooh**: E471, sorbitan ester, whey, flavourings, natural vanilla extract | Tests French text, additive codes, lecithin soy exception, clause scoping and “petit-lait” = whey |
| Nutella | `3017620422003` | **Likely halal** (no flagged ingredients) | Soy lecithin is named, so the lecithin rule is cleared; vanillin is synthetic and not flagged |

Product data © Open Food Facts contributors (ODbL). Thumbnails are cached
locally only to identify the demo products. For label OCR testing, the repo
also ships three synthetic sample labels — `assets/demo/sample-label-eng.png`,
`sample-label-ben.png` and `sample-label-zh.png` — for the bundled English,
Bengali and Chinese OCR models.

---

## 5. Religious and ingredient research

### 5.1 Framework used by the rulebook

The Qur'an instructs believers to eat what is *halal* (lawful) and *tayyib*
(good/wholesome) (2:168). The explicit food prohibitions include carrion, blood,
pig meat and animals dedicated to other than God (2:173, 5:3, 6:145, 16:115),
and intoxicants (5:90). The Prophet's well-known instruction to leave what
causes doubt is the basis for treating unclear ingredients as *mashbooh*
(doubtful) rather than guessing.

Three design choices follow:

1. **`haram` is reserved for explicit prohibitions** — pork/pig derivatives
   (including lard), blood products and intoxicating drinks listed as
   ingredients. Even here the result is described as based on the ingredient
   list, not a laboratory test.
2. **Everything source-dependent is `check`.** If the label does not state
   whether an emulsifier, enzyme, gelatin or carrier is plant, microbial,
   synthetic, halal-slaughtered or pork-derived, HalalScan says so instead of
   issuing a confident ruling.
3. **Qualifiers clear a flag only inside their own clause.** “E471 (vegetable)”
   clears the emulsifier check; “E471, vegetable oil” does not. “Pork gelatin”
   is dominated by the pork finding rather than double-counted.

### 5.2 Ingredient findings

| Ingredient / code | Why it is on the list | Level in app | What clears it | Source(s) |
| --- | --- | --- | --- | --- |
| Pork, pig fat, lard, pig-derived terms in 16 languages | Explicitly forbidden | **Haram** | Nothing on the label makes pork permissible | Qur'an 2:173, 5:3, 6:145, 16:115 |
| Wine, beer, spirits, cooking wine and other intoxicating drinks | Explicitly forbidden as intoxicants | **Haram** | Wine/beer vinegar is excluded because fully formed vinegar is widely accepted; “root beer”, “ginger ale”, “beer yeast” treated as soft-drink/yeast names | Qur'an 5:90 |
| Blood and blood products | Explicitly forbidden | **Haram** | Blood orange / Blutorange are ordinary fruit | Qur'an 2:173, 5:3, 6:145 |
| Gelatin (word, E428/E441, INS 428; many languages) | Usually pork or non-zabiha beef unless stated; EU labels normally print “gelatin(e)” rather than an E-number | **Check** | Halal-certified, fish/marine/plant-based qualifier in the clause | IFANCA Shopper's Guide; Halal Food Scanner E441 explainer (for E-number history) |
| Mono- and diglycerides, E471, E472a–f | Emulsifiers from plant oils or animal fats (including pork) | **Check** | Vegetable/plant source in the same clause, e.g. “vegetable mono- and diglycerides” | IFANCA Q&A |
| Fatty-acid emulsifiers: E470, E473–E477 (incl. PGPR/E476) | Built from fatty acids plus glycerol, sucrose, polyglycerol or propylene glycol; plant or animal (including pork) origin | **Check** | Plant/vegetable qualifier in the same clause | FAO/WHO & EU additive definitions; same source-dependent principle as IFANCA mono/diglycerides guidance |
| Glycerin/glycerol, E422 | Can be plant or animal-fat derived | **Check** | Vegetable/plant qualifier | IFANCA Shopper's Guide |
| Carmine/cochineal, E120 | Red colour from crushed scale insects; scholars and certifiers differ | **Check** | No simple label qualifier; users follow their scholar/certifier | IFANCA guide lists carmine; DergiPark review; certifier divergence |
| Shellac, E904, confectioner's glaze | Resin secreted by lac insects; some certify it, others advise avoiding | **Check** | No label qualifier; users follow their scholar/certifier | IFANCA guide; scholarly review in *Journal of Halal and Ethical Research* |
| L-cysteine, E920/E921 | Dough conditioner that can come from feathers, pig bristles/human hair or fermentation | **Check** | Fermentation/microbial/plant qualifier in clause | IFANCA Shopper's Guide |
| Rennet, cheese, casein & caseinate | Cheese-making enzyme traditionally from calf stomach; cheese, casein and caseinate inherit that source uncertainty. Only halal if from a halal-slaughtered animal or microbial/vegetable | **Check** | Microbial/vegetable/fermentation qualifier in clause, vegan/plant qualifier, or halal certificate; `cheese cultures` is not flagged by itself | IFANCA dairy article |
| Generic “enzymes” (incl. lipase, transglutaminase) | Can be plant/microbial or animal-derived | **Check** | Microbial/plant/fungal qualifier | IFANCA Shopper's Guide; dairy article |
| Pepsin | Digestive enzyme traditionally from pig stomachs | **Check** | Microbial/plant/vegetable qualifier | IFANCA-style enzyme concern; industry use |
| Whey (incl. French *lactosérum*, *petit-lait*, German *Molke*) | Cheese-making by-product; doubtful if animal rennet was used. IFANCA notes most US whey uses microbial rennet, but the pack rarely says | **Check** | Microbial/vegetable rennet or halal qualifier in clause | IFANCA “Halal Dairy Ingredients” |
| Lecithin, E322 | Usually soy/sunflower/egg (halal) but can be animal-tissue derived | **Check** | Soy, sunflower, egg, rapeseed, vegetable/plant qualifier | IFANCA Shopper's Guide; industry practice |
| Stearic acid/stearates/E570/E572, polysorbates E432–E436, sorbitan esters E491–E495, stearoyl lactylates E481–E482 | Fatty-acid emulsifiers/flow agents from plant or animal fats | **Check** | Plant/vegetable qualifier | IFANCA Shopper's Guide (stearates, polysorbates, sorbitan monostearate, stearoyl lactylate) |
| Meat, poultry, stocks/broths (non-pork) | Only halal with correct slaughter and certification; the ingredient list cannot show zabiha slaughter | **Check** | A halal label claim lifts this generic check only; explicit pork/blood/intoxicants still flag; plant analogues are excluded by clause | Halal certification practice |
| Bacon, ham, salami, pepperoni, deli meats | Normally pork; turkey/beef/chicken versions still need halal slaughter | **Check** | Named non-pork meat shifts to the meat check; halal claim lifts both generic checks; vegan/plant qualifiers clear | Same as above |
| Animal fats, tallow, shortening, *Schmalz* variants | May be beef/lamb fat needing zabiha slaughter, or vegetable shortening | **Check** | Vegetable/plant/palm qualifier | IFANCA guide |
| Collagen | Usually bovine or porcine skin/connective tissue | **Check** | Marine/fish/plant qualifier or halal claim | IFANCA-adjacent guidance; food-industry sourcing |
| Bone phosphate, E542 | Made from animal bones, usually cattle; source rarely stated | **Check** | Halal source | Halal E-number compilations; IFANCA guide |
| Disodium inosinate/guanylate/ribonucleotides, E627/E631/E635 | Savoury flavour enhancers that can be meat/fish-derived or fermented | **Check** | Fermentation/yeast/microbial qualifier | Halal E-number compilations |
| “Alcohol”, ethanol | Flavours and extracts may use ethanol; scholars discuss synthetic vs khamr-derived alcohol | **Check** | Alcohol-free/0.0% claims; sugar/fatty alcohols are not ethanol and are ignored | IFANCA guide; scholarly discussions |
| Vanilla extract/essence | Usually extracted in alcohol | **Check** | Alcohol-free qualifier | IFANCA-style consumer guidance; common halal advice |
| Natural/artificial flavourings | Complex mixtures with carriers (sometimes alcohol or animal-derived) that need not be named | **Check** | Trusted halal certificate covering flavourings; manufacturer confirmation | IFANCA Shopper's Guide |

**What is deliberately *not* flagged:** synthetic vanillin, soy/sunflower/egg
lecithin, MSG (E621), citric acid, ascorbic acid, carotenes, beetroot red
(E162), anthocyanins (E163), most gums (E407/E410/E412), lactose and ordinary
milk, eggs, honey, fish, plant oils, vegetables, fruit and spices. Absence of a
flag is not a positive certification of each ingredient's supply chain.

### 5.3 Chinese label terminology and edge cases (v1.2.0)

Chinese was made the deepest non-English label vocabulary because the app is
used in China, where barcodes are often missing from Open Food Facts:

- **`猪` / `豬` = pig.** A single-character pattern catches pork derivatives such
  as `猪肉` (pork), `猪油` (lard), `猪骨` (pork bone) and `猪皮` (pig skin).
  `猪油` is therefore **haram** via the pork rule, not merely a generic fat
  check. Plant analogues such as `素肉` / `植物肉` are excluded by plant
  qualifiers.
- **Gelatin:** `明胶` / `明膠` / `吉利丁` / `吉利丁片` / `骨胶` are checked.
  Fish and plant gelling agents (`鱼胶`, `琼脂`, `果胶`) are not flagged.
- **Mono- and diglycerides:** labels use `单，双甘油脂肪酸酯` or
  `单,双甘油脂肪酸酯` (GB-style naming) as well as `单双甘油酯`. Patterns allow
  the optional comma and both simplified/traditional forms. `甘油` (glycerin,
  E422) is matched only as a standalone ingredient or `丙三醇`, never inside
  glyceride names such as `单,双甘油脂肪酸酯` or `聚甘油脂肪酸酯` (fixed after
  a Chinese OCR test exposed the false positive).
- **E470 / E473–E477:** Chinese names `聚甘油聚蓖麻醇酸酯` (E476 / PGPR),
  `聚甘油脂肪酸酯` (E475), `蔗糖脂肪酸酯` (E473) and `丙二醇脂肪酸酯` (E477)
  are checked unless a plant source is named in the same clause.
- **Fats:** `起酥油` (shortening) and `牛油` are checked; `牛油` can mean beef
  tallow or butter in different regions, so it is a *check*, and `牛油果`
  (avocado) is explicitly excluded. `植物油` or `起酥油（植物油）` clears the
  check; `植物油、起酥油` does not, because the comma starts a new clause.
- **Intoxicants:** `料酒`, `黄酒`, `米酒`, `清酒`, `梅酒`, `葡萄酒`, `啤酒`,
  `白酒`, `白兰地`, `威士忌`, `伏特加`, `朗姆酒`, `香槟`, `酒酿` and similar
  terms are flagged haram. There is deliberately **no bare `酒` pattern**, so
  `酒石酸` (tartaric acid) is not flagged.
- **Flavourings:** `食用香精`, `香精` and `香料` are checked. `香辛料` (spices)
  and `香兰素` (vanillin) are not flagged.
- **Carmine vs Ponceau 4R:** `胭脂虫红` / `胭脂蟲紅` (cochineal/carmine, E120)
  is checked. `胭脂红` (without `虫`) is Ponceau 4R (E124), a different synthetic
  azo dye, and is **not** flagged by the carmine rule.
- **Cheese and casein:** `奶酪`, `干酪`, `芝士`, `起司`, `乳酪`, `酪蛋白`,
  `干酪素`, `酪蛋白酸钠` and `酪蛋白酸钙` are checked for rennet; a same-clause
  `微生物` / `植物` qualifier or halal certificate clears the check.
- **Enzymes:** `酶制剂`, `蛋白酶`, `淀粉酶` and `脂肪酶` are checked, while
  plant enzymes such as `木瓜蛋白酶` (papain) and `菠萝蛋白酶` (bromelain) are
  excluded before matching.
- **Meat and animal protein:** `鸡肉`, `牛肉`, `羊肉`, `鸭肉`, `火鸡肉`,
  `肉汤`, `肉松`, `水解动物蛋白` and similar terms are checked for halal
  slaughter unless a halal label claim applies; generic single-character `肉`
  is not matched (so `肉桂` cinnamon and `果肉` fruit pulp are safe).

### 5.4 Nuances that changed the implementation

- **E441/INS 428.** Gelatin is treated as a food ingredient rather than a
  colour/emulsifier additive on modern EU labels, so packs usually say
  “gelatin(e)”. Older or imported labels may show E441; Codex uses INS 428.
  HalalScan matches the plain word first and carries the E-number only as a
  secondary hint, and its guide note says so. It does **not** flag the separate
  emulsifier INS 441 (superglycerinated hydrogenated rapeseed oil).
- **MSG is not a nucleotide.** E621 (monosodium glutamate) is not flagged. The
  flavour-enhancer rule targets E627/E631/E635 and related inosinate/guanylate
  terms. An early test caught and fixed an over-broad pattern.
- **Carmine and shellac are not the same.** Carmine is made from crushed
  cochineal insects; shellac is an insect secretion. Certifiers and scholars
  take different positions on both. Keeping both at *check* with separate
  explanations is more honest than calling them unconditionally halal or haram.
- **Gelatin “pork” vs “halal”.** If a label says “pork gelatin”, the product is
  haram; if it says “fish gelatin” or “halal gelatin”, the check is cleared. An
  early version showed both a pork flag and a redundant gelatin check for
  “pork gelatin”; the analyzer now lets explicit haram terms absorb check
  flags from the same clause.
- **“Alcohol-free” is not “alcohol”.** “Sugar alcohol”, “fatty alcohol”,
  “cetyl alcohol” and “alcohol-free” are excluded from the alcohol rule. The
  rule is about ethanol in flavourings/extracts/carriers, not every chemical
  containing the word alcohol.
- **Wine vinegar is not wine.** Fully formed vinegar is widely considered
  permissible; the intoxicants rule removes phrases such as *wine vinegar*,
  *vinagre de vino*, *vinaigre de vin*, *Weinessig* and *aceto di vino* before
  matching. *Cooking wine* is still flagged.
- **Whey needs context.** Generic whey is flagged as doubtful; “whey (microbial
  rennet)” is not. This follows IFANCA's explanation that most US whey uses
  microbial rennet but labels rarely disclose the enzyme source.
- **Meat without a certificate.** A product listing only “chicken, salt” is not
  automatically halal. The generic meat check stays *check* unless a halal label
  claim is present. That claim is shown as **community data, not a verified
  certificate**, and it never overrides pork, blood or intoxicants.

### 5.5 Halal certifier landscape

Certification is not one global standard. Recognition varies by country,
school of thought and product scope. HalalScan therefore lists certifiers as
orientation, not endorsement:

- **IFANCA** (US/Canada) — widely recognised North American body; JAKIM-listed.
- **AHF** (US) — JAKIM-listed.
- **HFA** (UK) — widely seen in UK retail; JAKIM-listed.
- **HMC** (UK) — UK-focused certifier with a strong zabiha emphasis; acceptance
  varies by community.
- **JAKIM** (Malaysia) — publishes a directory of recognised foreign bodies; a
  useful cross-check, not a universal ruling.
- **BPJPH / MUI** (Indonesia) — BPJPH is the state halal assurance agency; MUI
  issues the religious fatwa underpinning certification.
- **UAE scheme** (Ministry of Industry & Advanced Technology, formerly ESMA) —
  national scheme for the Gulf market.

Users are told to verify the **certificate number, expiry date and scope** on
the certifier's own directory. The app does **not** recognise logos from a
product photo in v1.2.0.

---

## 6. Build decisions and architecture

### 6.1 Why a static PWA

- No backend means no hosting bill, no secret to leak and no scan-history
  database to breach.
- GitHub Pages serves the app over HTTPS, which is required for camera access
  and service workers.
- Camera scanning, photo decoding and pasted-label checking all run locally;
  Open Food Facts is contacted directly only for live barcode lookups.
- No build step: plain HTML, CSS and JavaScript plus two vendored libraries
  (`html5-qrcode` and `tesseract.js`, both Apache-2.0; 6 OCR core builds and 17
  language models load lazily on first use) and self-hosted fonts (SIL OFL).
  This keeps the project inspectable and contribution-friendly.

### 6.2 Analyzer design

1. **Normalise** (`analyzer.normalizeText`): convert full-width ASCII
   (`Ｅ４７６（植物油）` → `E476(植物油)`), lowercase, fold characters such as
   `ß→ss`, `ø→o`, `ł→l`, strip Latin combining marks and Arabic harakat, map
   Arabic/Bengali/CJK punctuation, convert decimal commas, remove apostrophes,
   turn hyphens/slashes/`&` into spaces/`and`, recompose Hangul and kana with NFC.
   Clause punctuation (`, ; . : ! ?`) is preserved.
2. **Compile Unicode-aware regexes.** Rule patterns are written with familiar
   `\b`/`\w` syntax; at compile time they are upgraded to Unicode classes
   (`\p{L}\p{M}\p{N}_`) with the `u` flag, so Arabic, Cyrillic, Bengali
   (including combining vowel signs), Hangul, kana and Chinese rules work with
   the same engine.
3. **Clause segmentation.** For each rule, exceptions are removed from a rule
   copy, then every pattern is searched. A match is accepted only if its clause
   (text between clause punctuation around the match) does **not** satisfy the
   rule's `allowContext` regex. Decimal points inside numbers (`0.0% vol`) are
   not clause boundaries.
4. **Deduplicate and absorb.** One finding per rule; explicit haram findings
   absorb check findings in the same clause; haram findings sort first.
5. **Status.** Any haram finding → `haram`. Else any check finding → `doubtful`.
   Else full ingredient text exists → `likely_halal`. Else → `unknown`.
6. **Claims.** Open Food Facts `labels_tags` are read for halal, vegan and
   vegetarian claims. They are displayed as community labels. Halal claims
   lift only the generic meat/deli checks and are clearly marked unverified.

### 6.3 Languages covered by label matching

**16 languages:** English, French, German, Spanish, Italian, Portuguese, Dutch,
Polish, Russian (and Ukrainian where shared terms apply), Arabic, **Bengali**,
Turkish, Indonesian/Malay, **Chinese (Simplified and Traditional)**, Japanese
and Korean. **Coverage is intentionally partial beyond English:** core terms
for pork, gelatin, alcohol, carmine, enzymes, flavours, meats, whey, lecithin
and related rule families exist in every listed language, but this is not a
complete translation of every rule. **Chinese is the deepest non-English
vocabulary** (see §5.3), followed by extra Bengali, French, German, Spanish and
other European coverage for the highest-risk ingredients.

On-device **OCR** is available for **every rulebook language — 17 Tesseract
models** (`eng`, `chi_sim`, `chi_tra`, `ben`, `ara`, `fra`, `deu`, `spa`, `ita`,
`por`, `nld`, `pol`, `rus`, `tur`, `ind`, `jpn`, `kor`). Non-English selections
load English alongside the chosen model so E-numbers and Latin text are still
recognised. Typed/pasted ingredients use the same 16-language rulebook.

### 6.4 Barcode handling

- Accepts EAN-8, UPC-A (12), EAN-13 and GTIN-14 with GS1 check-digit validation.
- Strips spaces/dashes; rejects non-digits, wrong lengths and bad check digits
  before any network call.
- If a 12-digit UPC-A is not found, retries once as a zero-padded 13-digit code
  (and similarly for leading-zero 13/14-digit codes).
- `html5-qrcode` is configured for EAN-13, EAN-8, UPC-A, UPC-E, Code 128,
  Code 39 and ITF; QR codes are ignored with a friendly hint because they are
  usually marketing links, not product identifiers.
- Timeouts (12 s) and typed errors (`not_found`, `busy`, `timeout`, `network`,
  `server`, `bad_response`, `aborted`, `invalid_barcode`) drive specific UI
  states instead of one generic failure message.

### 6.5 Privacy and security choices

- Camera frames, barcode photos and OCR label photos are processed in-page (a
  Web Worker for OCR). No image is uploaded or persisted.
- No analytics, advertising SDK, cookies, accounts or remote scripts. Fonts, the
  scanner library and OCR assets are served locally. After the first OCR use in
  a language, the selected core build, language model and English helper model
  are cached by the service worker for offline reuse.
- Only the barcode digits go to Open Food Facts on a live lookup. Pasting
  ingredients and OCR make no Open Food Facts request.
- History (up to 24 product or manual checks) is stored only in `localStorage`
  with a two-step clear action.
- All Open Food Facts strings are HTML-escaped before rendering; image URLs must
  be `https://*.openfoodfacts.org` or the bundled `./assets/` paths.
- The content security policy is limited by GitHub Pages (custom response
  headers are not available), so escaping and dependency minimalism matter.

### 6.6 Testing and validation

- **Unit tests:** `node --test tests/analyzer.test.js tests/off.test.js` — 40
  tests covering rulebook integrity, normalisation (including full-width
  characters), all four demo snapshots, each rule family (including fatty-acid
  emulsifiers E470/E473–E477, lipase/transglutaminase, cheese/casein rennet
  checks), many languages including full Bengali and Chinese label scenarios,
  Chinese false-positive guards (`甘油` inside glycerides, `牛油果`, plant
  enzymes, `酒石酸`), barcode checksums, API fallback and error classification.
- **Browser checks (Playwright, Chromium):**
  - desktop and 390 px mobile layouts, no horizontal overflow;
  - demo scanning for all four snapshots;
  - live lookup mocked in tests and verified once against the real Open Food
    Facts API on 26 Dec 2026 (`3017620422003` → Nutella, likely halal);
  - barcode photo upload decoded from a generated EAN-13 image;
  - fake-camera session start/stop;
  - barcode validation errors, not-found, rate-limited and incomplete-product
    states;
  - **label OCR across languages: 17-option selector; English, Bengali, French
    and Simplified Chinese label images; non-English modes loading English as a
    helper; editable review dialog; CJK spacing cleanup and full-width
    normalisation; known E-number repair (`(6471)`→`(E471)`); blank-photo
    error; cancellation while running; offline OCR after a first online run**;
    Chinese sample result confirmed `猪油` → haram plus six check findings with
    no `甘油` false positive;
  - barcode-not-found state leading to **Read label photo instead**, and the
    incomplete-product state offering OCR;
  - manual label analysis, search/filter in the guide, history reopen and
    two-step clear, share fallback to clipboard;
  - service worker activation, app-shell precache, runtime caching of only the
    chosen OCR core build plus selected/helper language models, offline reload
    and offline demo scan, plus an offline live-lookup failure message.
- **Not done:** laboratory verification, large-scale accuracy benchmarking
  against labelled packs, formal usability testing with shoppers, OCR accuracy
  measurement on real curved packaging, or review by a panel of scholars. These
  are the most important next validations.

### 6.7 On-device label OCR (v1.2.0)

- **Engine:** Tesseract.js v7.0.0 with tesseract.js-core v7.0.0. Six WASM core
  builds and 17 `tessdata_fast` models are bundled under `vendor/tesseract/`:
  `eng`, `chi_sim`, `chi_tra`, `ben`, `ara`, `fra`, `deu`, `spa`, `ita`, `por`,
  `nld`, `pol`, `rus`, `tur`, `ind`, `jpn`, `kor` (covering all 16 rulebook
  languages; Chinese has separate Simplified and Traditional models). The app
  shell precaches only `tesseract.min.js`; the worker, one browser-selected core
  build (~3.7–4.5 MB), the selected language model and — for non-English
  selections — the English helper model are fetched on first OCR use in that
  language (~6–10 MB total) and then cached at runtime for offline reuse.
- **Flow:** *Read label* → choose one of 16 languages (17 options) → select/take
  a photo → image drawn to a local canvas (downscaled to max 2200 px) →
  Tesseract Web Worker → extracted text cleaned → opens the normal ingredient
  dialog prefilled, with a clear “correct OCR mistakes” hint. Analysis only runs
  after the user taps *Check ingredients*. Non-English selections load English
  alongside the chosen language so E-numbers and Latin text are recognised.
- **Cancellation/errors:** closing the dialog terminates the worker; empty or
  unreadable images get a friendly retry message naming the selected language;
  unsupported/HEIC files get a conversion hint. The UI reports phase-based
  progress.
- **CJK and full-width cleanup:** OCR frequently inserts spaces between Chinese,
  Japanese or Korean characters. `cleanOcrText` collapses whitespace between CJK
  characters/punctuation (`猪 肉` → `猪肉`), so Chinese patterns match. Full-width
  ASCII (`Ｅ４７６（植物油）`) is converted to ASCII before E-code repair and
  analysis.
- **E-number repair:** Bengali and Chinese OCR sometimes read a leading `E` as
  `6` (e.g. `(6471)`, `(6120)`). A deliberately narrow cleanup rewrites only
  parenthesised codes whose digits match a known additive code in our rulebook
  (e.g. `(6471)` → `(E471)`), leaving arbitrary numbers untouched.
- **Barcode-not-found fallback:** because Open Food Facts coverage is limited
  for many products sold in China, the not-found and incomplete-product states
  make **Read label photo instead** the primary action and explain the OCR
  options.
- **Languages:** all 16 rulebook languages in v1.2.0. Rule depth varies —
  Chinese is the deepest non-English vocabulary; other languages have core
  rules and partial terminology. Automatic cropping/rotation and foreign-label
  translation remain future work.
- **Privacy:** OCR runs locally in a Web Worker; photos are never uploaded or
  stored. All language models are self-hosted, so no third-party OCR service is
  contacted.

---

## 7. Limitations and risks

1. **Ingredient data, not physical testing.** HalalScan cannot detect pork,
   alcohol or contamination in the food itself. It only reasons over the text
   provided.
2. **Community data can be wrong.** Open Food Facts entries may be incomplete,
   outdated, copied incorrectly or vandalised.
3. **Coverage is uneven.** Many products, especially outside Europe/North
   America, are missing. Some barcodes map to products whose ingredient text is
   in a language or format the rules do not yet parse.
4. **Rules are fallible.** Keyword/regex matching can miss paraphrases (e.g.
   “setting agent from calf stomach”) or flag an unusual use of a word. Clause
   logic reduces but does not eliminate both errors; the app asks users to
   report mistakes.
5. **Religious differences are real.** A single “check” cannot encode every
   madhhab or standard. The app states differences instead of choosing for the
   user; a scholar-reviewed profile system is future work, not a v1 claim.
6. **Halal labels are self-declared in OFF.** A `labels_tags: en:halal` entry
   is community data, not a verified certificate. It is shown as a claim to
   verify.
7. **Rate limits / outages.** Live lookup depends on a free public service.
   Built-in snapshots, offline pasting and history reduce (not remove) this
   dependency.
8. **Regulatory and brand risk.** Certifier recognition changes; names and
   standards must be kept current. Demo product images belong to their brand
   owners and are used only to identify the demo products.
9. **OCR is assistive, not magic.** v1.2.0 reads label photos with 17 models
   covering all 16 rulebook languages, but real-world PET labels can be curved,
   glossy, small-print or poorly lit; OCR still misreads words and E-numbers,
   and choosing the wrong language produces nonsense. Rule depth also varies:
   Chinese is the deepest non-English vocabulary; other languages mostly cover
   core high-risk terms rather than every rule. The app inserts extracted text
   into an editable review dialog before checking, but users must compare it
   with the pack. Photos stay on-device; first use in a language downloads
   about 6–10 MB unless already cached.
10. **No detector can guarantee “everything”.** HalalScan is a screening aid
    built on public data and explicit rules. It cannot test the food itself and
    cannot promise that every haram ingredient in every language, brand alias or
    paraphrased additive will be caught. When a result matters, verify the
    physical label, the manufacturer and a trusted certifier/scholar.

---

## 8. Next research priorities

1. **Scholar-reviewed standards.** Work with qualified scholars to define
   transparent profiles (e.g. a stricter or more permissive stance on insect
   derivatives, alcohol carriers and stunning) where every switch maps to a
   cited ruling. Do not reduce this to a generic “strictness slider”.
2. **Deepen OCR and rule coverage beyond English/Chinese.** Models now cover
   all 16 rulebook languages (v1.2.0). Next: automatic rotation/cropping/
   contrast handling, curved-label support, multi-photo stitching, a labelled
   real-world OCR benchmark, full rule translation for each OCR language (not
   only core terms), and optional local translation of foreign labels — keeping
   the editable review-before-check step.
3. **Certifier registry integration.** Structured directory of certifiers,
   certificate formats, regions and scope; ideally verified certificate lookup
   later.
4. **Evidence-based corrections.** Build a moderated correction queue where
   each product or rule change carries a photo and a review trail, and feed
   verified ingredient fixes back to Open Food Facts.
5. **Accuracy evaluation.** Build a labelled test set of packs across at least
   five countries and three languages; report precision/recall on flag families
   and analyse false positives and negatives.
6. **Accessibility and localization.** Full keyboard/screen-reader audit,
   right-to-left layout for Arabic and Urdu, and translated interfaces (with
   the rulebook and disclaimers reviewed by speakers).
7. **Native wrappers / store distribution.** Only if the PWA proves useful;
   a trusted web app remains the single source of truth.

---

## 9. Project outputs

- Live PWA: <https://nuralamrakib.github.io/halalscan/>
- Source code and rulebook: <https://github.com/NurAlamRakib/halalscan>
- Launch copy for LinkedIn: [`docs/LINKEDIN_POST.md`](LINKEDIN_POST.md)
- Unit tests: `tests/analyzer.test.js`, `tests/off.test.js` (40 tests)
- Sample labels: `assets/demo/sample-label-eng.png`, `sample-label-ben.png`, `sample-label-zh.png`
- Changelog: [`CHANGELOG.md`](../CHANGELOG.md)
- Screenshots: `assets/screenshots/`

---

## 10. References

### Open Food Facts and data

1. Open Food Facts — API documentation. <https://openfoodfacts.github.io/openfoodfacts-server/api/>
2. Open Food Facts — Terms of use. <https://world.openfoodfacts.org/terms-of-use>
3. Open Food Facts — “Are there conditions to use the API?” (User-Agent requirement). <https://support.openfoodfacts.org/help/en-gb/12-api-data-reuse/94-are-there-conditions-to-use-the-api>
4. Open Food Facts — API v2 product example (`3017620422003`, Nutella) and product snapshots fetched 26 Dec 2026 via `https://world.openfoodfacts.org/api/v2/product/{barcode}.json`.

### Ingredient and certifier guidance

5. IFANCA — *Halal Shopper's Guide to Ingredients*. <https://ifanca.org/resources/halal-shoppers-guide-to-ingredients>
6. IFANCA — *Shopper's Guide* (overview). <https://ifanca.org/resources/shoppers-guide>
7. IFANCA — *Are mono- and diglycerides halal?* <https://ifanca.org/faqs/are-mono-and-diglycerides-halal>
8. IFANCA — *Understanding Mono- and Diglycerides*. <https://ifanca.org/resources/understanding-mono-and-diglycerides>
9. IFANCA — *Halal Dairy Ingredients Now Available for Muslim Food*. <https://ifanca.org/resources/halal-dairy-ingredients-now-available-for-muslim-food>
10. JAKIM — Halal Malaysia Official Portal. <https://www.halal.gov.my/>
11. Halal Food Authority (UK). <https://www.halalfoodauthority.com/>
12. American Halal Foundation. <https://americanhalalfoundation.org/>
13. BPJPH — Badan Penyelenggara Jaminan Produk Halal (Indonesia). <https://bpjph.halal.go.id/>
14. *Koşineal (Karmin) ve Şellak Üretimi ve Helallik Açısından Değerlendirilmesi* — Journal of Halal and Ethical Research. <https://dergipark.org.tr/en/pub/head/article/738839>
15. Halal Food Scanner — *Is E441 Halal? Legacy Gelatin Code vs INS 441* (E-number history explainer). <https://halalfoodscan.com/guides/is-e441-halal>

### Scripture

16. Qur'an 2:168 (lawful and good), 2:173, 5:3, 6:145, 16:115 (prohibitions), 5:90 (intoxicants) — <https://quran.com/2/168>, <https://quran.com/2/173>, <https://quran.com/5/3>, <https://quran.com/6/145>, <https://quran.com/16/115>, <https://quran.com/5/90>.

### Competitive landscape (accessed December 2026)

17. Halal Food Scanner — “Best halal food scanner apps (2026): an honest list” (vendor blog; compare claims cautiously). <https://halalfoodscanner.app/best-halal-food-scanner-apps>
18. HalalLens — “10 Best Halal Food Apps in 2026” (third-party comparison). <https://halallens.no/en/blog/10-best-halal-food-app>
19. HalalChecker — “7 Best Halal Food Scanner Apps in 2026 (Tested & Compared)” (vendor blog). <https://www.halalchecker.app/blog/best-halal-food-scanner-apps>
20. Tayib — “The 5 Best Halal Scanner Apps for Android in 2026” (vendor blog). <https://www.tayib.app/blog/best-halal-apps-android-review>

### On-device OCR and additive definitions

21. Tesseract.js v7.0.0 — API documentation and repository. <https://github.com/naptha/tesseract.js>
22. tesseract.js-core v7.0.0. <https://www.npmjs.com/package/tesseract.js-core/v/7.0.0>
23. tessdata_fast — Tesseract language models (English `eng`, Bengali `ben`). <https://github.com/tesseract-ocr/tessdata_fast>
24. FAO/WHO Codex Alimentarius GSFA Online and EU food-additives definitions for E470, E473–E477 (fatty-acid emulsifiers; sources of fatty acids/glycerol may be plant or animal). <https://www.fao.org/gsfaonline/> · <https://food.ec.europa.eu/food-safety/food-improvement-agents/additives_en>
25. National Health Commission & State Administration for Market Regulation of China — *GB 2760-2024 National Food Safety Standard for Uses of Food Additives* (CFSA database and official PDF, via CFSA). <https://gb2760.cfsa.net.cn/> — entries used for Chinese naming: 单,双甘油脂肪酸酯 (INS 471) <https://gb2760.cfsa.net.cn/addtives/faid/28.html>, 胭脂虫红 / carmine (INS 120) <https://gb2760.cfsa.net.cn/addtives/faid/245.html>, 胭脂红 / Ponceau 4R (INS 124) <https://gb2760.cfsa.net.cn/addtives.html>.
