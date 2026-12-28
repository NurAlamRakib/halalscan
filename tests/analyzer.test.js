'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Rules = require('../js/rules.js');
const A = require('../js/analyzer.js');
const demos = require('../js/demo-products.js');

function flagIds(result) {
  return result.flags.map((f) => f.id);
}

function levels(result) {
  return result.flags.map((f) => f.level + ':' + f.id);
}

test('rulebook is well formed and every regex compiles', () => {
  assert.ok(Rules.RULES.length >= 25, 'expected a substantial rulebook');
  const ids = new Set();
  for (const rule of Rules.RULES) {
    assert.ok(!ids.has(rule.id), 'duplicate rule id ' + rule.id);
    ids.add(rule.id);
    assert.ok(rule.name && rule.reason && rule.advice, 'complete copy for ' + rule.id);
    assert.ok(['haram', 'check'].includes(rule.level), 'valid level for ' + rule.id);
    assert.ok(Array.isArray(rule.patterns) && rule.patterns.length > 0, 'patterns for ' + rule.id);
    for (const p of rule.patterns) assert.doesNotThrow(() => A.compilePattern(p, 'g'), rule.id + ': ' + p);
    for (const e of rule.exceptions || []) assert.doesNotThrow(() => A.compilePattern(e, 'g'), rule.id + ' exception: ' + e);
    if (rule.allowContext) assert.doesNotThrow(() => A.compilePattern(rule.allowContext, ''), rule.id + ' allowContext');
  }
});

test('normalisation folds case, accents, punctuation and scripts', () => {
  assert.equal(A.normalizeText('  GÉLATINE — Mono- & Diglycérides  '), 'gelatine mono and diglycerides');
  assert.equal(A.normalizeText("confectioner's glaze"), 'confectioners glaze');
  assert.equal(A.normalizeText("d'origine végétale"), 'dorigine vegetale');
  assert.equal(A.normalizeText('L-cysteine / E-471'), 'l cysteine e 471');
  assert.equal(A.normalizeText('0,0 % vol'), '0.0 % vol');
  assert.equal(A.normalizeText('Желатин, Е471, сахар'), 'желатин, e471, сахар');
  assert.equal(A.normalizeText('Ｅ４７６（植物油）、白砂糖'), 'e476(植物油),白砂糖');
  assert.equal(A.normalizeText('猪 肉'), '猪 肉');
  assert.equal(A.normalizeText('جيلاتين الخنزير، E120'), 'جيلاتين الخنزير, e120');
  assert.equal(A.normalizeText('Żelatyna — wieprzowa'), 'zelatyna wieprzowa');
  assert.equal(A.normalizeText('Mono- und Diglyceride (pflanzlich)'), 'mono und diglyceride (pflanzlich)');
});

test('real snapshot: Haribo Goldbears 300 g with pork gelatin is flagged haram', () => {
  const result = A.analyzeProduct(demos.products['3103220009802']);
  assert.equal(result.status, 'haram');
  assert.equal(result.verdict, 'Haram — avoid');
  assert.equal(result.flags[0].id, 'pork');
  assert.ok(!flagIds(result).includes('gelatin'), 'a check flag absorbed by the pork finding should not be repeated');
  assert.ok(flagIds(result).includes('flavorings'));
  assert.ok(result.haramCount >= 1);
});

test('a haram term absorbs a check flag only within the same clause', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('pork gelatin, sugar')), ['pork']);
  assert.deepEqual(flagIds(A.analyzeIngredients('pork, gelatin, sugar')), ['pork', 'gelatin']);
  assert.equal(A.analyzeIngredients('gelatina de cerdo, azúcar').flags.some((f) => f.id === 'gelatin'), false);
  assert.equal(A.analyzeIngredients('porcine pepsin, maltodextrin').status, 'haram');
  assert.deepEqual(flagIds(A.analyzeIngredients('porcine pepsin, maltodextrin')), ['pork']);
});

test('real snapshot: Haribo Goldbears (US) with unspecified gelatin is doubtful, not haram', () => {
  const result = A.analyzeProduct(demos.products['0042238302211']);
  assert.equal(result.status, 'doubtful');
  assert.ok(flagIds(result).includes('gelatin'));
  assert.ok(flagIds(result).includes('flavorings'));
  assert.equal(result.haramCount, 0);
});

test('real snapshot: Nutella with soy lecithin is not flagged', () => {
  const result = A.analyzeProduct(demos.products['3017620422003']);
  assert.equal(result.status, 'likely_halal');
  assert.deepEqual(result.flags, []);
  assert.equal(result.claims.hasVeganClaim, false);
  assert.equal(result.claims.hasVegetarianClaim, true);
});

test('explicit pork terms in many languages are haram', () => {
  const cases = [
    'pork gelatin, sugar',
    'Schweinegelatine, Zucker',
    'gélatine de porc, sucre',
    'gelatina de cerdo, azúcar',
    'gelatina di maiale, zucchero',
    'gelatina de porco, açúcar',
    'varkensgelatine, suiker',
    'żelatyna wieprzowa, cukier',
    'желатин свинина, сахар',
    'جيلاتين الخنزير، سكر',
    'domuz jelatini, şeker',
    'gelatin babi, gula',
    '猪肉、白砂糖',
    '豚肉、砂糖',
    '돼지고기, 설탕',
    'lard, flour',
    'saindoux, farine',
    'pancetta, salt'
  ];
  for (const text of cases) {
    const result = A.analyzeIngredients(text);
    assert.equal(result.status, 'haram', text + ' -> ' + JSON.stringify(levels(result)));
    assert.ok(flagIds(result).includes('pork'), text);
  }
});

test('wine, beer and spirits are haram, while vinegar and soft-drink names are not', () => {
  for (const text of ['red wine, sugar', 'beer, water', 'rum, sugar', 'vodka', 'brandy', 'cooking wine, salt', '料酒、盐', 'نبيذ']) {
    const result = A.analyzeIngredients(text);
    assert.equal(result.status, 'haram', text + ' -> ' + JSON.stringify(levels(result)));
    assert.ok(flagIds(result).includes('intoxicants'), text);
  }
  for (const text of ['wine vinegar, olive oil, salt', 'red wine vinegar', 'vinagre de vino, sal', 'vinaigre de vin', 'Weinessig', 'balsamic vinegar, olive oil', 'root beer, sugar', 'ginger ale, water', 'beer vinegar', 'wine gums (sugar, glucose)', 'beer yeast']) {
    const result = A.analyzeIngredients(text);
    assert.equal(result.status, 'likely_halal', text + ' -> ' + JSON.stringify(levels(result)));
  }
  const result = A.analyzeIngredients('cooking wine, salt, sugar');
  assert.deepEqual(flagIds(result), ['intoxicants']);
});

test('blood is haram, but blood orange is not', () => {
  assert.equal(A.analyzeIngredients('blood sausage, salt').status, 'haram');
  assert.equal(A.analyzeIngredients('black pudding, oats').status, 'haram');
  assert.equal(A.analyzeIngredients('blood orange juice, sugar').status, 'likely_halal');
  assert.equal(A.analyzeIngredients('Blutorange, Zucker').status, 'likely_halal');
});

test('gelatin is only skipped when a halal, fish or plant source is stated', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('gelatin, sugar')), ['gelatin']);
  assert.deepEqual(flagIds(A.analyzeIngredients('beef gelatin, sugar')), ['gelatin', 'meat_unverified']);
  assert.deepEqual(flagIds(A.analyzeIngredients('gelatin (fish), sugar')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('halal gelatin, sugar')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('gelatine de poisson, sucre')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('gélatine halal, sucre')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('gelatina vegetal, azúcar')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('جيلاتين حلال، سكر')), []);
  // Explicit pork gelatin is dominated by the haram finding.
  assert.equal(A.analyzeIngredients('pork gelatin, sugar').status, 'haram');
});

test('mono- and diglycerides are flagged unless a plant source qualifies that clause', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('mono- and diglycerides, salt')), ['mono_diglycerides']);
  assert.equal(A.analyzeIngredients('mono- and diglycerides, salt').flags[0].matched, 'mono and diglycerides');
  assert.deepEqual(flagIds(A.analyzeIngredients('E471, salt')), ['mono_diglycerides']);
  assert.deepEqual(flagIds(A.analyzeIngredients('E472e, salt')), ['mono_diglycerides']);
  assert.deepEqual(flagIds(A.analyzeIngredients('E471 (vegetable), salt')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('E471 (palm oil), salt')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('vegetable mono- and diglycerides, salt')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('mono- et diglycérides d’origine végétale, sel')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('Mono- und Diglyceride pflanzlichen Ursprungs, Salz')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('mono y diglicéridos de origen vegetal, sal')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('mono e digliceridi di origine vegetale, sale')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('mono- en diglyceriden van plantaardige oorsprong, zout')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('monoglicerydy i diglicerydy roślinne, sól')), []);
  // A separate clause is not a qualifier for the emulsifier.
  assert.deepEqual(flagIds(A.analyzeIngredients('E471, vegetable oil, salt')), ['mono_diglycerides']);
  assert.equal(A.analyzeIngredients('E471, vegetable oil, salt').status, 'doubtful');
});

test('fatty-acid emulsifiers E470 and E473-E477 are clause-qualified', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('E476, sugar, cocoa butter')), ['fatty_acid_emulsifiers']);
  assert.equal(A.analyzeIngredients('E476, sugar, cocoa butter').status, 'doubtful');
  assert.deepEqual(flagIds(A.analyzeIngredients('E476 (palm oil), sugar')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('PGPR, sugar')), ['fatty_acid_emulsifiers']);
  assert.deepEqual(flagIds(A.analyzeIngredients('PGPR (vegetable), sugar')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('E470a, salt')), ['fatty_acid_emulsifiers']);
  assert.deepEqual(flagIds(A.analyzeIngredients('E470a (palm), salt')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('sucrose esters of fatty acids, water')), ['fatty_acid_emulsifiers']);
  assert.deepEqual(flagIds(A.analyzeIngredients('sucrose esters of fatty acids (plant), water')), []);
  // E472 stays with the mono- and diglycerides rule; E621 is still unflagged.
  assert.deepEqual(flagIds(A.analyzeIngredients('E472e, salt')), ['mono_diglycerides']);
  assert.deepEqual(flagIds(A.analyzeIngredients('E473, salt')), ['fatty_acid_emulsifiers']);
  assert.deepEqual(flagIds(A.analyzeIngredients('E621, salt')), []);
});

test('carmine and shellac are check-level, not automatic haram', () => {
  const carmine = A.analyzeIngredients('E120, sugar');
  assert.deepEqual(flagIds(carmine), ['carmine']);
  assert.equal(carmine.status, 'doubtful');
  assert.ok(flagIds(A.analyzeIngredients('cochineal extract, sugar')).includes('carmine'));
  assert.ok(flagIds(A.analyzeIngredients('Karmin, Zucker')).includes('carmine'));
  assert.ok(flagIds(A.analyzeIngredients('cochenille, sucre')).includes('carmine'));

  const shellac = A.analyzeIngredients("confectioner's glaze, sugar");
  assert.deepEqual(flagIds(shellac), ['shellac']);
  assert.equal(shellac.status, 'doubtful');
  assert.ok(flagIds(A.analyzeIngredients('E904, sugar')).includes('shellac'));
  assert.ok(flagIds(A.analyzeIngredients('Schellack, Zucker')).includes('shellac'));
});

test('L-cysteine and enzymes are skipped for qualified fermentation or microbial sources', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('L-cysteine, flour')), ['l_cysteine']);
  assert.deepEqual(flagIds(A.analyzeIngredients('E920, flour')), ['l_cysteine']);
  assert.deepEqual(flagIds(A.analyzeIngredients('L-cysteine (fermentation-derived), flour')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('cysteine from microbial fermentation, flour')), []);

  assert.deepEqual(flagIds(A.analyzeIngredients('enzymes, milk')), ['enzymes']);
  assert.deepEqual(flagIds(A.analyzeIngredients('animal enzymes, milk')), ['enzymes']);
  assert.deepEqual(flagIds(A.analyzeIngredients('microbial enzymes, milk')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('enzymes (plant), milk')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('lipase, salt')), ['enzymes']);
  assert.deepEqual(flagIds(A.analyzeIngredients('microbial lipase, salt')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('transglutaminase, salt')), ['enzymes']);
  assert.deepEqual(flagIds(A.analyzeIngredients('transglutaminase (microbial), salt')), []);
});

test('rennet and pepsin depend on the stated source', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('rennet, milk, salt')), ['rennet']);
  assert.deepEqual(flagIds(A.analyzeIngredients('animal rennet, milk, salt')), ['rennet']);
  assert.deepEqual(flagIds(A.analyzeIngredients('microbial rennet, milk, salt')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('vegetable rennet, milk, salt')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('présure, lait, sel')), ['rennet']);
  assert.deepEqual(flagIds(A.analyzeIngredients('présure microbienne, lait, sel')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('pepsin, maltodextrin')), ['pepsin']);
  assert.deepEqual(flagIds(A.analyzeIngredients('microbial pepsin, maltodextrin')), []);
  const porcinePepsin = A.analyzeIngredients('porcine pepsin, maltodextrin');
  assert.equal(porcinePepsin.status, 'haram');
});

test('whey is check-level unless qualified as microbial or halal', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('whey powder, cocoa butter, sugar')), ['whey']);
  assert.deepEqual(flagIds(A.analyzeIngredients('lactosérum en poudre, sucre')), ['whey']);
  assert.deepEqual(flagIds(A.analyzeIngredients('petit-lait en poudre, sucre')), ['whey']);
  assert.deepEqual(flagIds(A.analyzeIngredients('whey (microbial rennet), sugar')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('whey protein isolate (halal), sugar')), []);
});

test('real snapshot: Twix glacé flags E471, sorbitan ester, flavourings and vanilla extract', () => {
  const result = A.analyzeProduct(demos.products['5000159484695']);
  assert.equal(result.status, 'doubtful');
  const ids = flagIds(result);
  for (const expected of ['mono_diglycerides', 'sorbitan_esters', 'flavorings', 'vanilla_extract', 'whey']) {
    assert.ok(ids.includes(expected), 'missing ' + expected + ' in ' + ids.join(', '));
  }
  assert.ok(!ids.includes('lecithin'), 'soy lecithin should not be flagged');
  assert.equal(result.claims.hasHalalClaim, false);
});



test('lecithin is only flagged when the source is not stated', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('lecithin, sugar')), ['lecithin']);
  assert.deepEqual(flagIds(A.analyzeIngredients('E322, sugar')), ['lecithin']);
  assert.deepEqual(flagIds(A.analyzeIngredients('soya lecithin, sugar')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('lecithins (SOYA), sugar')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('sunflower lecithin, sugar')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('egg lecithin, sugar')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('E322 (soy), sugar')), []);
});

test('stearates, polysorbates, sorbitan esters and stearoyl lactylates are clause-qualified', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('magnesium stearate, rice flour')), ['stearates']);
  assert.deepEqual(flagIds(A.analyzeIngredients('vegetable magnesium stearate, rice flour')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('polysorbate 80, water')), ['polysorbates']);
  assert.deepEqual(flagIds(A.analyzeIngredients('polysorbate 80 (plant), water')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('sorbitan monostearate, sugar')), ['sorbitan_esters']);
  assert.deepEqual(flagIds(A.analyzeIngredients('E481, flour')), ['stearoyl_lactylates']);
  assert.deepEqual(flagIds(A.analyzeIngredients('E481 (vegetable), flour')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('E570, salt')), ['stearates']);
});

test('meat and poultry need halal slaughter evidence, but plant analogues do not', () => {
  for (const text of ['chicken breast, salt', 'beef, rosemary', 'lamb, spices', 'turkey slices', 'chicken stock, salt', 'boeuf, sel', 'Hühnerfleisch, Salz', 'pollo, sal', 'frango, sal', 'kurczak, sól', 'курица, соль', 'دجاج، ملح', 'tavuk, tuz', 'ayam, garam', '鸡肉、盐', '鶏肉、塩', '닭고기, 소금']) {
    const result = A.analyzeIngredients(text);
    assert.equal(result.status, 'doubtful', text + ' -> ' + JSON.stringify(levels(result)));
    assert.ok(flagIds(result).includes('meat_unverified'), text);
  }
  for (const text of ['coconut meat, sugar', 'vegetable stock, salt', 'mushroom broth, salt', 'vegan chicken, salt', 'plant-based beef, salt', 'tofu, vegetable broth', 'carne de soja, sal', 'viande végétale, sel', '素鸡、盐', '大豆ミート、塩']) {
    const result = A.analyzeIngredients(text);
    assert.equal(result.status, 'likely_halal', text + ' -> ' + JSON.stringify(levels(result)));
  }
  const halalClaim = A.analyzeProduct({
    code: '1',
    product_name: 'Halal chicken slices',
    ingredients_text: 'chicken breast, salt, spices',
    labels_tags: ['en:halal']
  });
  assert.equal(halalClaim.status, 'likely_halal');
  assert.equal(halalClaim.claims.hasHalalClaim, true);
  assert.deepEqual(halalClaim.flags, []);
});

test('a halal label claim does not erase a haram ingredient or an explicit doubtful additive', () => {
  const pork = A.analyzeProduct({ code: '2', ingredients_text: 'beef, pork gelatin, salt', labels_tags: ['en:halal'] });
  assert.equal(pork.status, 'haram');
  const gelatin = A.analyzeProduct({ code: '3', ingredients_text: 'beef gelatin, sugar', labels_tags: ['en:halal'] });
  assert.equal(gelatin.status, 'doubtful');
  assert.ok(flagIds(gelatin).includes('gelatin'));
  const e471 = A.analyzeProduct({ code: '4', ingredients_text: 'E471, sugar', labels_tags: ['en:halal'] });
  assert.equal(e471.status, 'doubtful');
});

test('bacon and deli meats are check-level and defer to named meats or halal labels', () => {
  const plain = A.analyzeIngredients('bacon, salt');
  assert.deepEqual(flagIds(plain), ['ambiguous_pork_cuts']);
  assert.equal(plain.status, 'doubtful');
  assert.ok(flagIds(A.analyzeIngredients('salami, spices')).includes('ambiguous_pork_cuts'));
  assert.ok(flagIds(A.analyzeIngredients('ham, cheese')).includes('ambiguous_pork_cuts'));
  assert.ok(flagIds(A.analyzeIngredients('graham flour, sugar')).includes('meat_unverified') === false);
  assert.deepEqual(flagIds(A.analyzeIngredients('beef bacon, salt')), ['meat_unverified']);
  assert.deepEqual(flagIds(A.analyzeIngredients('vegan bacon, salt')), []);
  assert.equal(A.analyzeIngredients('pork bacon, salt').status, 'haram');
  const halalBacon = A.analyzeProduct({ code: '5', ingredients_text: 'turkey bacon, salt', labels_tags: ['en:halal'] });
  assert.equal(halalBacon.status, 'likely_halal');
});

test('animal fats and shortenings are flagged unless plant-qualified', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('shortening, flour')), ['animal_fats']);
  assert.deepEqual(flagIds(A.analyzeIngredients('vegetable shortening, flour')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('shortening (palm oil), flour')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('tallow, salt')), ['animal_fats']);
  assert.deepEqual(flagIds(A.analyzeIngredients('beef fat, salt')), ['meat_unverified', 'animal_fats']);
  assert.ok(flagIds(A.analyzeIngredients('graisse de canard, sel')).includes('animal_fats'));
  assert.ok(flagIds(A.analyzeIngredients('Schmalz, Salz')).includes('animal_fats'));
  assert.ok(flagIds(A.analyzeIngredients('Gänseschmalz, Salz')).includes('animal_fats'));
  assert.equal(A.analyzeIngredients('Schweineschmalz, Salz').status, 'haram');
  assert.deepEqual(flagIds(A.analyzeIngredients('Schweineschmalz, Salz')), ['pork']);
});

test('collagen, bone phosphate and inosinates check the declared source', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('hydrolyzed collagen, water')), ['collagen']);
  assert.deepEqual(flagIds(A.analyzeIngredients('marine collagen, water')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('fish collagen, water')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('bovine collagen, water')), ['collagen']);

  assert.deepEqual(flagIds(A.analyzeIngredients('E542, salt')), ['bone_phosphate']);
  assert.deepEqual(flagIds(A.analyzeIngredients('E631, salt')), ['inosinates']);
  assert.deepEqual(flagIds(A.analyzeIngredients('disodium inosinate, salt')), ['inosinates']);
  assert.deepEqual(flagIds(A.analyzeIngredients("disodium 5'-ribonucleotides, salt")), ['inosinates']);
  assert.deepEqual(flagIds(A.analyzeIngredients('E635, salt')), ['inosinates']);
  assert.deepEqual(flagIds(A.analyzeIngredients('E635 (fermentation-derived), salt')), []);
});

test('alcohol logic distinguishes ethanol claims from sugar/fatty alcohols and alcohol-free claims', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('alcohol, water')), ['alcohol']);
  assert.deepEqual(flagIds(A.analyzeIngredients('ethanol, water')), ['alcohol']);
  assert.deepEqual(flagIds(A.analyzeIngredients('sugar alcohol, water')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('fatty alcohol, water')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('alcohol-free, water')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('alcohol 0.0% vol, water')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('alcohol-free vanilla extract, water')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('vanilla extract, sugar')), ['vanilla_extract']);
  assert.deepEqual(flagIds(A.analyzeIngredients('extrait de vanille, sucre')), ['vanilla_extract']);
  assert.deepEqual(flagIds(A.analyzeIngredients('vanilla extract (alcohol-free), sugar')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('natural vanilla flavor, sugar')), ['flavorings']);
  assert.deepEqual(flagIds(A.analyzeIngredients('flavour enhancer E621, salt')), []);
});

test('flavourings are check-level, including in other languages', () => {
  for (const text of ['natural flavor, sugar', 'artificial flavours, water', 'arôme naturel, sucre', 'Aroma, Zucker', 'aromi, zucchero', 'aromas, azúcar', 'aromat, cukier', '食用香精、白砂糖', '香料、砂糖', '향료, 설탕', 'perisa, gula', 'نكهة، سكر']) {
    const result = A.analyzeIngredients(text);
    assert.equal(result.status, 'doubtful', text + ' -> ' + JSON.stringify(levels(result)));
    assert.ok(flagIds(result).includes('flavorings'), text);
  }
});

test('additive tags are a partial fallback only when no ingredient text exists', () => {
  const partial = A.analyzeProduct({ code: '10', product_name: 'Mystery candy', additives_tags: ['en:e471', 'en:e120'] });
  assert.equal(partial.status, 'doubtful');
  assert.equal(partial.dataQuality, 'partial');
  assert.deepEqual(flagIds(partial).sort(), ['carmine', 'mono_diglycerides']);

  const full = A.analyzeProduct({
    code: '11',
    product_name: 'Vegetable spread',
    ingredients_text: 'Vegetable oil, E471 (vegetable), salt',
    additives_tags: ['en:e471']
  });
  assert.equal(full.status, 'likely_halal');
  assert.deepEqual(full.flags, []);

  const empty = A.analyzeProduct({ code: '12', product_name: 'Unknown product' });
  assert.equal(empty.status, 'unknown');
  assert.equal(empty.dataQuality, 'none');
});

test('manual label checks work offline and handle empty input', () => {
  assert.equal(A.analyzeIngredients('').status, 'unknown');
  assert.equal(A.analyzeIngredients('sugar, water, citric acid').status, 'likely_halal');
  assert.equal(A.analyzeIngredients('sugar, E120').status, 'doubtful');
  assert.equal(A.analyzeIngredients('sugar, pork gelatin').status, 'haram');
  assert.equal(A.extractClaims(['en:halal']).hasHalalClaim, true);
  assert.equal(A.extractClaims(['en:vegetarian']).hasVegetarianClaim, true);
  assert.equal(A.extractClaims(['en:vegetarian']).hasVeganClaim, false);
  assert.equal(A.extractClaims(['en:vegan']).hasVeganClaim, true);
  assert.equal(A.extractClaims(['en:vegan']).hasVegetarianClaim, true);
  assert.equal(A.extractClaims(['en:non-halal']).hasHalalClaim, false);
});

test('Bengali labels: pork, gelatin, E471, whey, E120, flavours, alcohol and meat', () => {
  const full = A.analyzeIngredients('উপাদান: গ্লুকোজ সিরাপ, চিনি, জেলাটিন, সাইট্রিক অ্যাসিড, প্রাকৃতিক ও কৃত্রিম ফ্লেভার, ইমালসিফায়ার (E471), হুই পাউডার, রং (E120), লবণ।');
  assert.equal(full.status, 'doubtful');
  const fullIds = flagIds(full);
  for (const id of ['gelatin', 'mono_diglycerides', 'carmine', 'flavorings', 'whey']) {
    assert.ok(fullIds.includes(id), 'expected ' + id + ' in ' + fullIds.join(', '));
  }

  const pork = A.analyzeIngredients('শূকরের জেলাটিন, চিনি, পানি');
  assert.equal(pork.status, 'haram');
  assert.deepEqual(flagIds(pork), ['pork']);

  assert.equal(A.analyzeIngredients('শূকরের মাংস, লবণ').status, 'haram');
  assert.deepEqual(flagIds(A.analyzeIngredients('জেলাটিন (মাছ), চিনি')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('হালাল জেলাটিন, চিনি')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('হুই পাউডার (মাইক্রোবিয়াল), চিনি')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('অ্যালকোহলমুক্ত, পানি')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('অ্যালকোহল, পানি')), ['alcohol']);
  assert.equal(A.analyzeIngredients('মদ, চিনি').status, 'haram');
  assert.ok(flagIds(A.analyzeIngredients('মদ, চিনি')).includes('intoxicants'));
  assert.ok(flagIds(A.analyzeIngredients('বিয়ার, পানি')).includes('intoxicants'));

  const chicken = A.analyzeIngredients('মুরগির মাংস, লবণ, মসলা');
  assert.equal(chicken.status, 'doubtful');
  assert.deepEqual(flagIds(chicken), ['meat_unverified']);
  assert.deepEqual(flagIds(A.analyzeIngredients('মুরগির ডিম, চিনি')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('সয়া মাংস, লবণ')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('উদ্ভিজ্জ চর্বি, লবণ')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('চর্বি, লবণ')), ['animal_fats']);
  assert.ok(flagIds(A.analyzeIngredients('রেনেট, লবণ')).includes('rennet'));
  assert.deepEqual(flagIds(A.analyzeIngredients('রেনেট (মাইক্রোবিয়াল), লবণ')), []);
  assert.ok(flagIds(A.analyzeIngredients('এনজাইম, লবণ')).includes('enzymes'));
  assert.deepEqual(flagIds(A.analyzeIngredients('এনজাইম (মাইক্রোবিয়াল), লবণ')), []);
  assert.ok(flagIds(A.analyzeIngredients('লেসিথিন, লবণ')).includes('lecithin'));
  assert.deepEqual(flagIds(A.analyzeIngredients('লেসিথিন (সয়া), লবণ')), []);
});

test('Chinese labels: pork/lard, gelatin, E471, flavours, E120, whey and emulsifiers', () => {
  const full = A.analyzeIngredients('配料：小麦粉、白砂糖、植物油、起酥油、猪油、明胶、食用香精、单，双甘油脂肪酸酯、胭脂虫红、乳清粉、食用盐。');
  assert.equal(full.status, 'haram');
  const ids = flagIds(full);
  for (const id of ['pork', 'animal_fats', 'gelatin', 'flavorings', 'mono_diglycerides', 'carmine', 'whey']) {
    assert.ok(ids.includes(id), 'expected ' + id + ' in ' + ids.join(', '));
  }
  // Single-character 猪 catches pork-derived ingredients such as 猪油 (lard).
  assert.deepEqual(flagIds(A.analyzeIngredients('猪油、白砂糖')), ['pork']);
  assert.equal(A.analyzeIngredients('豬肉、明膠、食用香精').status, 'haram');
  assert.deepEqual(flagIds(A.analyzeIngredients('明胶（清真）、白砂糖')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('起酥油（植物油）、白砂糖')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('牛油果、白砂糖')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('牛油、白砂糖')), ['animal_fats']);
  // E470/E473–E477 names and full-width parentheses/characters.
  assert.deepEqual(flagIds(A.analyzeIngredients('蔗糖脂肪酸酯、白砂糖')), ['fatty_acid_emulsifiers']);
  assert.deepEqual(flagIds(A.analyzeIngredients('蔗糖脂肪酸酯（植物来源）、白砂糖')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('Ｅ４７６（植物油）、白砂糖')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('Ｅ４７６、白砂糖')), ['fatty_acid_emulsifiers']);
  // Alcohol wording: rice wine is flagged, tartaric acid (酒石酸) is not.
  assert.equal(A.analyzeIngredients('米酒、白砂糖').status, 'haram');
  assert.deepEqual(flagIds(A.analyzeIngredients('米酒、白砂糖')), ['intoxicants']);
  assert.equal(A.analyzeIngredients('酒石酸、白砂糖').status, 'likely_halal');
  // Plant enzymes are not flagged; generic protease is.
  assert.deepEqual(flagIds(A.analyzeIngredients('木瓜蛋白酶、白砂糖')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('蛋白酶、白砂糖')), ['enzymes']);
  // 甘油 inside glyceride names is not free glycerin (E422).
  assert.deepEqual(flagIds(A.analyzeIngredients('单，双甘油脂肪酸酯、白砂糖')), ['mono_diglycerides']);
  assert.deepEqual(flagIds(A.analyzeIngredients('聚甘油脂肪酸酯、白砂糖')), ['fatty_acid_emulsifiers']);
  assert.deepEqual(flagIds(A.analyzeIngredients('甘油、白砂糖')), ['glycerin']);
  assert.deepEqual(flagIds(A.analyzeIngredients('丙三醇、白砂糖')), ['glycerin']);
});

test('cheese, casein and caseinate are checked for their rennet source', () => {
  assert.deepEqual(flagIds(A.analyzeIngredients('cheese, milk, salt')), ['rennet']);
  assert.deepEqual(flagIds(A.analyzeIngredients('cheese (microbial rennet), milk, salt')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('vegan cheese, water, salt')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('cheese cultures, milk, salt')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('sodium caseinate, water')), ['rennet']);
  assert.ok(flagIds(A.analyzeIngredients('fromage, lait, sel')).includes('rennet'));
  assert.ok(flagIds(A.analyzeIngredients('queso, leche, sal')).includes('rennet'));
  assert.ok(flagIds(A.analyzeIngredients('Käse, Milch, Salz')).includes('rennet'));
  assert.ok(flagIds(A.analyzeIngredients('奶酪、白砂糖')).includes('rennet'));
  assert.deepEqual(flagIds(A.analyzeIngredients('奶酪（微生物凝乳酶）、白砂糖')), []);
  assert.deepEqual(flagIds(A.analyzeIngredients('再制干酪（微生物凝乳酶）、白砂糖')), []);
  assert.ok(flagIds(A.analyzeIngredients('পনির, চিনি')).includes('rennet'));
  assert.ok(flagIds(A.analyzeIngredients('peynir, tuz')).includes('rennet'));
  assert.ok(flagIds(A.analyzeIngredients('keju, gula')).includes('rennet'));
});

test('flags are ordered haram first and deduplicated per rule', () => {
  const result = A.analyzeIngredients('E120, E471, pork, wine, gelatin, E120');
  const ids = flagIds(result);
  assert.equal(new Set(ids).size, ids.length, 'no duplicate rule ids');
  assert.equal(result.flags[0].level, 'haram');
  const firstCheck = result.flags.findIndex((f) => f.level === 'check');
  if (firstCheck !== -1) assert.ok(result.flags.slice(firstCheck).every((f) => f.level === 'check'));
  assert.ok(ids.includes('carmine'));
});
