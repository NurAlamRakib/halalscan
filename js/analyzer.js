/*
 * HalalScan analyzer
 * ------------------
 * Deterministic, rule-based ingredient screening.
 * No network calls, no AI guesses, no data leaves the device.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./rules.js'));
  } else {
    root.HalalAnalyzer = factory(root.HalalRules);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Rules) {
  'use strict';

  // Include combining marks (\p{M}) so Indic and Arabic-script words are treated
  // as whole words; \w and \b in rule patterns are upgraded to match this class.
  const UNICODE_WORD = '\\p{L}\\p{M}\\p{N}_';
  const UNICODE_WORD_CLASS = '[' + UNICODE_WORD + ']';
  const UNICODE_BOUNDARY =
    '(?:(?<!' + UNICODE_WORD_CLASS + ')(?=' + UNICODE_WORD_CLASS + ')|(?<=' + UNICODE_WORD_CLASS + ')(?!' + UNICODE_WORD_CLASS + '))';

  const regexCache = new Map();

  const STATUS_COPY = {
    haram: {
      badge: 'AVOID',
      verdict: 'Haram — avoid',
      title: 'Haram ingredients detected',
      summary:
        'The ingredient list names something clearly impermissible, such as pork or an intoxicating drink.'
    },
    doubtful: {
      badge: 'CHECK',
      verdict: 'Mashbooh — needs checking',
      title: 'Some ingredients need checking',
      summary:
        'The listed ingredients include things whose halal status depends on their source or certification. The label alone cannot settle them.'
    },
    likely_halal: {
      badge: 'NO FLAGS',
      verdict: 'Likely halal',
      title: 'No flagged ingredients found',
      summary:
        'Our rulebook found no haram or doubtful ingredients in this list. That is a good sign, but it is not a certificate or a fatwa.'
    },
    unknown: {
      badge: 'NOT ENOUGH INFO',
      verdict: 'Not enough information',
      title: 'We couldn’t check this product yet',
      summary:
        'No ingredient list was available. Try scanning another pack, pasting the ingredients, or checking the label manually.'
    }
  };

  /**
   * Lowercase, fold accents, normalise punctuation. Punctuation that marks a
   * new ingredient clause (, ; . : ! ?) is preserved so qualifiers such as
   * "E471 (vegetable)" can be told apart from "E471, vegetable oil".
   */
  function normalizeText(input) {
    let s = String(input == null ? '' : input);
    // Normalise full-width ASCII (common on Chinese/Japanese labels and OCR):
    // Ｅ４７１ → E471, （） → (), ， → , etc.
    s = s.replace(/[\uFF01-\uFF5E]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
    });
    s = s.toLowerCase();
    s = s
      .replace(/ı/g, 'i')
      .replace(/ß/g, 'ss')
      .replace(/ø/g, 'o')
      .replace(/œ/g, 'oe')
      .replace(/æ/g, 'ae')
      .replace(/ł/g, 'l')
      .replace(/đ/g, 'd')
      .replace(/ð/g, 'd')
      .replace(/þ/g, 'th')
      .replace(/ħ/g, 'h')
      .replace(/ŋ/g, 'n');
    // Map Cyrillic "е" immediately before a three-digit additive code to Latin "e"
    // (labels printed in Russian/Ukrainian often use Е471 rather than E471).
    s = s.replace(/е(?=\d{3}(?!\d))/g, 'e');
    // Strip Latin combining marks and Arabic harakat / tatweel.
    s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    s = s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
    // Normalise clause punctuation (Arabic and CJK full-width forms).
    s = s
      .replace(/[،、，]/g, ',')
      .replace(/[؛]/g, ';')
      .replace(/[؟]/g, '?')
      .replace(/[।॥]/g, '.')
      .replace(/。/g, '.');
    // Decimal commas (e.g. "0,0 % vol") become decimal points.
    s = s.replace(/(\d),(\d)/g, '$1.$2');
    // Apostrophes are removed: "l'origine" -> "lorigine", "confectioner's" -> "confectioners".
    s = s.replace(/['’`´]/g, '');
    // Hyphens, dashes, slashes and underscores become spaces.
    s = s.replace(/[\u2010-\u2015\u2212\-_/\\]/g, ' ');
    s = s.replace(/&/g, ' and ');
    s = s.replace(/[\t\r\n\u00a0]+/g, ' ');
    s = s.replace(/ {2,}/g, ' ').trim();
    // Recompose Hangul syllables and kana that NFD decomposition split apart.
    return s.normalize('NFC');
  }

  /**
   * Turn a rule pattern (written with ASCII-style \b and \w) into a Unicode
   * aware regular expression. This makes the same rules work for Arabic,
   * Cyrillic, Bengali and other scripts, not only Latin words.
   */
  function compilePattern(source, flags) {
    const cacheKey = (flags || '') + '|' + source;
    if (regexCache.has(cacheKey)) return regexCache.get(cacheKey);
    const transformed = source
      .replace(/\\w/g, UNICODE_WORD_CLASS)
      .replace(/\\b/g, UNICODE_BOUNDARY);
    let re;
    try {
      re = new RegExp(transformed, (flags || '') + 'u');
    } catch (err) {
      // Surface a clear message during development rather than silently skipping a rule.
      throw new Error('Invalid rule pattern: ' + source + ' (' + err.message + ')');
    }
    regexCache.set(cacheKey, re);
    return re;
  }

  const CLAUSE_BOUNDARY = /[,;.:!?]/;

  function isClauseBoundary(text, index) {
    const ch = text[index];
    if (!CLAUSE_BOUNDARY.test(ch)) return false;
    // A decimal point inside a number ("0.0% vol") is not a clause boundary.
    if (ch === '.' && /\d/.test(text[index - 1] || '') && /\d/.test(text[index + 1] || '')) return false;
    return true;
  }

  /**
   * Return the ingredient clause around [index, index + length).
   * Commas split clauses even inside parentheses: "emulsifiers (soy lecithin,
   * E471)" must not let "soy" excuse E471. A qualifier directly attached to
   * the match, such as "E471 (vegetable)", stays in the same clause.
   */
  function segmentAround(text, index, length) {
    let start = index;
    while (start > 0 && !isClauseBoundary(text, start - 1)) start--;
    let end = index + length;
    while (end < text.length && !isClauseBoundary(text, end)) end++;
    return text.slice(start, end);
  }

  function flattenLabels(labels) {
    const out = [];
    function add(value) {
      if (value == null) return;
      if (Array.isArray(value)) {
        value.forEach(add);
      } else {
        String(value)
          .split(/[;,]/)
          .forEach(function (part) {
            const trimmed = part.trim();
            if (trimmed) out.push(trimmed);
          });
      }
    }
    add(labels);
    return out;
  }

  /** Read community label claims without treating them as verified certificates. */
  function extractClaims(labels) {
    const raw = flattenLabels(labels);
    const normalized = raw.map(normalizeText);
    function anyMatch(re) {
      return normalized.some(function (label) {
        if (/\b(?:non|not)[ -]?(?:halal|vegetarian|vegan)\b|غير حلال/.test(label)) return false;
        return re.test(label);
      });
    }
    const hasHalalClaim = anyMatch(/\b(?:halal|helal)\b|حلال|清真|ハラール|할랄/);
    const hasVeganClaim = anyMatch(/\b(?:vegan|vegane|vegano|vegana|veganes|veganen)\b|纯素|純素|ヴィーガン|비건/);
    const hasVegetarianClaim =
      hasVeganClaim ||
      anyMatch(
        /\b(?:vegetarian|vegetarien|vegetarienne|vegetarisch|vegetarische|vegetariano|vegetariana|veggie)\b|素食|蛋奶素|ベジタリアン|채식/
      );
    return {
      raw: raw,
      hasHalalClaim: hasHalalClaim,
      hasVeganClaim: hasVeganClaim,
      hasVegetarianClaim: hasVegetarianClaim
    };
  }

  /**
   * Run every rule against an ingredient text.
   * Options: { hasHalalClaim, hasVeganClaim, hasVegetarianClaim }
   */
  function analyzeText(text, options) {
    const opts = options || {};
    const normalized = normalizeText(text);
    if (!normalized) return [];
    const flags = [];

    Rules.RULES.forEach(function (rule) {
      if (rule.skipIfHalalClaim && opts.hasHalalClaim) return;

      let scan = normalized;
      (rule.exceptions || []).forEach(function (exception) {
        scan = scan.replace(compilePattern(exception, 'g'), ' ');
      });

      let best = null;

      for (let p = 0; p < rule.patterns.length; p++) {
        const re = compilePattern(rule.patterns[p], 'g');
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(scan)) !== null) {
          if (m[0].length === 0) {
            re.lastIndex++;
            continue;
          }
          if (rule.allowContext) {
            const clause = segmentAround(scan, m.index, m[0].length);
            if (compilePattern(rule.allowContext, '').test(clause)) continue;
          }
          const candidate = {
            index: m.index,
            length: m[0].length,
            text: m[0].replace(/\s+/g, ' ').trim()
          };
          if (
            best === null ||
            candidate.index < best.index ||
            (candidate.index === best.index && candidate.length > best.length)
          ) {
            best = candidate;
          }
          break; // first qualifying match is the earliest for this pattern
        }
      }

      if (best === null) return;

      const matched = best.text;
      const matchedIndex = best.index;
      const matchedLength = best.length;
      const clause = segmentAround(scan, matchedIndex, matchedLength).replace(/\s+/g, ' ').trim();

      flags.push({
        id: rule.id,
        name: rule.name,
        code: rule.code || '',
        codeNote: rule.codeNote || '',
        level: rule.level,
        group: rule.group,
        matched: matched,
        clause: clause,
        reason: rule.reason,
        advice: rule.advice,
        foundIn: rule.foundIn || ''
      });
    });

    // A check-level flag is redundant when its clause already contains an
    // explicitly haram term (e.g. "pork gelatin": the pork flag is sufficient).
    const haramMatches = flags
      .filter(function (flag) { return flag.level === 'haram'; })
      .map(function (flag) { return flag.matched; })
      .filter(Boolean);
    if (haramMatches.length) {
      for (let i = flags.length - 1; i >= 0; i--) {
        const flag = flags[i];
        if (flag.level !== 'check') continue;
        const absorbed = haramMatches.some(function (term) {
          return flag.clause.indexOf(term) !== -1;
        });
        if (absorbed) flags.splice(i, 1);
      }
    }

    // Explicitly forbidden findings always come first; otherwise keep rulebook order.
    flags.sort(function (a, b) {
      if (a.level === b.level) return 0;
      return a.level === 'haram' ? -1 : 1;
    });
    return flags;
  }

  function buildVerdict(status, flags, extra) {
    const copy = STATUS_COPY[status];
    const haramCount = flags.filter(function (flag) {
      return flag.level === 'haram';
    }).length;
    const checkCount = flags.filter(function (flag) {
      return flag.level === 'check';
    }).length;
    return Object.assign(
      {
        status: status,
        badge: copy.badge,
        verdict: copy.verdict,
        title: copy.title,
        summary: copy.summary,
        flags: flags,
        haramCount: haramCount,
        checkCount: checkCount,
        rulesChecked: Rules.RULES.length,
        rulebookVersion: Rules.META.version,
        disclaimer: Rules.META.disclaimer
      },
      extra || {}
    );
  }

  /** Analyze free-text ingredients pasted by the user. Works fully offline. */
  function analyzeIngredients(text) {
    const raw = String(text == null ? '' : text).trim();
    const flags = raw ? analyzeText(raw, {}) : [];
    const hasIngredients = raw.length > 0;
    let status;
    if (flags.some(function (f) { return f.level === 'haram'; })) status = 'haram';
    else if (flags.length > 0) status = 'doubtful';
    else if (hasIngredients) status = 'likely_halal';
    else status = 'unknown';

    return buildVerdict(status, flags, {
      source: 'manual',
      barcode: '',
      productName: '',
      brand: '',
      quantity: '',
      image: '',
      ingredientsText: raw,
      hasIngredientText: hasIngredients,
      dataQuality: hasIngredients ? 'full' : 'none',
      claims: { raw: [], hasHalalClaim: false, hasVeganClaim: false, hasVegetarianClaim: false },
      lastModified: null
    });
  }

  /** Analyze a product-shaped object (Open Food Facts API fields or built-in demo). */
  function analyzeProduct(product) {
    const p = product || {};
    const claims = extractClaims(p.labels_tags && p.labels_tags.length ? p.labels_tags : p.labels || []);

    const rawTexts = [];
    [p.ingredients_text, p.ingredients_text_en].forEach(function (value) {
      const v = String(value == null ? '' : value).trim();
      if (v && rawTexts.indexOf(v) === -1) rawTexts.push(v);
    });

    const ingredientText = rawTexts.join(' ; ');
    const hasIngredientText = rawTexts.some(function (t) {
      return t.length > 0;
    });

    const additiveTags = (Array.isArray(p.additives_tags) ? p.additives_tags : [])
      .map(function (tag) {
        return String(tag).replace(/^[a-z]{2}:/i, '').replace(/-/g, '');
      })
      .filter(Boolean);

    // Use additive tags only when there is no full ingredient list. Otherwise a
    // qualified ingredient such as "E471 (vegetable)" could be flagged twice.
    const textToAnalyze = hasIngredientText ? ingredientText : additiveTags.join(', ');
    const flags = analyzeText(textToAnalyze, {
      hasHalalClaim: claims.hasHalalClaim,
      hasVeganClaim: claims.hasVeganClaim,
      hasVegetarianClaim: claims.hasVegetarianClaim
    });

    let status;
    if (flags.some(function (f) { return f.level === 'haram'; })) status = 'haram';
    else if (flags.length > 0) status = 'doubtful';
    else if (hasIngredientText) status = 'likely_halal';
    else status = 'unknown';

    return buildVerdict(status, flags, {
      source: 'product',
      barcode: String(p.code || ''),
      productName: String(p.product_name || p.product_name_en || p.generic_name || '').trim(),
      brand: String(p.brands || '').trim(),
      quantity: String(p.quantity || '').trim(),
      image: String(p.image_front_small_url || p.image_front_url || p.image_url || '').trim(),
      imageLarge: String(p.image_front_url || p.image_url || '').trim(),
      ingredientsText: hasIngredientText ? ingredientText : '',
      hasIngredientText: hasIngredientText,
      additiveTags: additiveTags,
      dataQuality: hasIngredientText ? 'full' : additiveTags.length ? 'partial' : 'none',
      claims: claims,
      labelsRaw: flattenLabels(p.labels_tags && p.labels_tags.length ? p.labels_tags : p.labels || []),
      categories: Array.isArray(p.categories_tags) ? p.categories_tags : [],
      lastModified: p.last_modified_t ? Number(p.last_modified_t) : null,
      sourceUrl: p.code ? 'https://world.openfoodfacts.org/product/' + encodeURIComponent(String(p.code)) : ''
    });
  }

  return {
    META: Rules.META,
    RULES: Rules.RULES,
    STATUS_COPY: STATUS_COPY,
    normalizeText: normalizeText,
    compilePattern: compilePattern,
    segmentAround: segmentAround,
    extractClaims: extractClaims,
    analyzeText: analyzeText,
    analyzeIngredients: analyzeIngredients,
    analyzeProduct: analyzeProduct
  };
});
