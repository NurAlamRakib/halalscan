/*
 * HalalScan rulebook
 * ------------------
 * A transparent, source-aware rulebook for screening ingredient lists.
 * It is NOT a fatwa, a halal certificate, or a laboratory test.
 *
 * Levels:
 *   - "haram" : the ingredient itself is explicitly forbidden (e.g. pork, wine).
 *   - "check" : source-dependent / mashbooh (doubtful) until verified.
 *
 * Patterns run against analyzer.normalizeText():
 *   lowercase, accents folded, hyphens/slashes -> spaces, "&" -> "and",
 *   apostrophes removed, Arabic diacritics removed.
 *
 * Last reviewed: 2026-12-26
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HalalRules = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const META = {
    version: '1.2.0',
    lastReviewed: '2026-12-26',
    disclaimer:
      'HalalScan is an educational ingredient-screening tool, not a fatwa, halal certification body, or laboratory test. Scholars and certifiers differ on some ingredients. Always verify with a trusted scholar or certifier when a ruling matters.'
  };

  /*
   * Reusable context groups. `allowContext` is tested against the punctuation-
   * delimited segment around a match, so "E471 (vegetable)" is treated
   * differently from "E471, vegetable oil".
   */
  const PLANT_CONTEXT =
    '\\b(?:plant|plants|plant based|plantbased|vegetable|vegetables|vegan|vegetarian|' +
    'soy|soya|soja|sojabohne|sojabohnen|soybean|soybeans|palm|palm oil|palmkernel|palm kernel|' +
    'rapeseed|canola|colza|sunflower|tournesol|girasol|sonnenblume|safflower|saflor|saflore|' +
    'coconut|cottonseed|corn|maize|mais|milho|rice|arroz|ris|reis|oat|oats|wheat|' +
    'vegetal|vegetale|vegetaux|vegetarien|vegetarienne|vegetariennes|vegetariana|vegetariano|' +
    'vegetarische|vegetarisch|vegetarischem|vegetarischer|vegane|veganes|veganer|' +
    'pflanzlich|pflanzliche|pflanzlichen|pflanzlicher|pflanzliches|plantaardig|plantaardige|' +
    'de origen vegetal|di origine vegetale|de origem vegetal|dorigine vegetale|' +
    'origine vegetale|origem vegetal|pflanzlichen ursprungs|van plantaardige oorsprong|' +
    'from plants?|plant derived|plantderived|vegetable derived|vegetablederived|' +
    'без мяса|растительн\\w*|соев\\w*|подсолнечн\\w*|кукурузн\\w*|кокосов\\w*|пальмов\\w*|roslin\\w*)\\b|' +
    'نباتي|نباتية|نباتى|صويا|فول الصويا|دوار الشمس|جوز الهند|ذرة|أرز|ارز|' +
    '植物|植物性|大豆|黄豆|玉米|椰子|葵花|向日葵|菜籽|油菜|素食|纯素|' +
    '植物性|ベジタリアン|ヴィーガン|大豆|植物|ココナッツ|ひまわり|菜種|とうもろこし|' +
    '채식|비건|대두|식물성|코코넛|옥수수|해바라기|유채|' +
    'bitkisel|sebze|vejetaryen|vegan|soya|aycicek|misir|hindistan cevizi|' +
    'nabati|vegetarian|kedelai|jagung|bunga matahari|kelapa|' +
    'উদ্ভিজ্জ|উদ্ভিজ|উদ্ভিদ|নিরামিষ|ভেজিটেরিয়ান|ভেগান|সয়া|সোয়া|নারিকেল|পাম|সূর্যমুখী';

  const FERMENTATION_CONTEXT =
    '\\b(?:fermentation|fermented|ferment|ferments|fermenting|fermentative|' +
    'microbial|microbially|microbial rennet|microbial enzymes|microbial enzyme|' +
    'microbien|microbienne|microbiens|microbiennes|microbiano|microbiana|microbianos|microbianas|' +
    'microbico|microbica|microbici|microbiche|microbieel|microbiele|mikrobiell|mikrobielles|' +
    'mikrobielle|mikrobieller|mikrobiellen|mikrobiyal|mikrobial|mikrobiyolojik|' +
    'fungal|plant|plants|vegetable|vegetables|vegetable rennet|plant rennet|vegetable enzymes|plant enzymes|' +
    'non animal|nonanimal|animal free|animalfree|' +
    'vegetale|vegetal|vegetarien|vegetarienne|vegetariano|vegetariana|vegetarische|' +
    'vegetarisch|vegan|vegane|pflanzlich\\w*|plantaardig\\w*|' +
    'de origen vegetal|di origine vegetale|de origem vegetal|' +
    'halal|холал|халяль|халал|без животных|растительн\\w*|микробн\\w*|фермент\\w*|' +
    'حلال|نباتي|نباتية|حمضيات|فطري|خميرة|' +
    '发酵|微生物|植物|素食|纯素|清真|酵母|' +
    '発酵|微生物|植物性|ベジタリアン|ハラール|' +
    '발효|미생물|식물성|채식|할랄|' +
    'fermente|fermantasyon|mikrobiyal|bitkisel|helal|vejetaryen|' +
    'fermentasi|mikroba|nabati|halal)\\b|' +
    'حلال|نباتي|نباتية|خمائر|فطر|' +
    '发酵|微生物|植物|素食|纯素|酵母|清真|' +
    '発酵|微生物|植物性|ベジタリアン|ハラール|' +
    '발효|미생물|식물성|채식|할랄|' +
    'helal|bitkisel|mikrobiyal|fermente|' +
    'halal|nabati|fermentasi|mikroba|' +
    'মাইক্রোবিয়াল|উদ্ভিজ্জ|উদ্ভিজ|অণুজীব|ছত্রাক|হালাল|গাঁজন|ফারমেন্টেশন|উদ্ভিদ';

  const MEAT_PLANT_CONTEXT =
    PLANT_CONTEXT +
    '|\\b(?:tofu|seitan|tempeh|mushroom|mushrooms|chickpea|chickpeas|jackfruit|' +
    'nut|nuts|almond|almonds|cashew|cashews|lentil|lentils|bean|beans|pea protein|' +
    'textured vegetable|wheat gluten|imitation|mock|faux|meatless|meat free|meatfree|' +
    'veggie|veggie based|egg|eggs|tomato|tomatoes|tomate|tomates|tomate|pomodoro|pomodor|' +
    'frutta|fruto|nuez|nuces|castanha|amendoa|legume|legumi|legumes|batata|potato|potatoes|' +
    'quinoa|palmheart|palm heart|artichoke|carciofo|carciof|funghi|pilze|pilz|' +
    'vruchtvlees|kokos|fruchtfleisch|sojabohnen|weizen|pilze|kichererbsen|linsen|bohnen|' +
    'hemp|hempseed|hemp seed|banana blossom|banana flowers|breadfruit|mushroom based|' +
    'fungal|algae|seaweed|kelp|nori|wakame|konjac|konnyaku|yuba|okara|falafel|' +
    'coconut meat|coconut flesh|nut meat|nutmeat|plant meat|vegan meat|vegetarian meat|' +
    'plant chicken|vegan chicken|vegetarian chicken|plant beef|vegan beef|vegetarian beef|' +
    'plant turkey|vegan turkey|vegetarian turkey|plant lamb|vegan lamb|' +
    'carne de tomate|carne de soja|carne vegetal|carne de coco|' +
    'viande vegetale|viande vegetarienne|viande vegan|' +
    'pflanzliches fleisch|veganes fleisch|vegetarisches fleisch|' +
    'carne vegetale|carne di soia|carne vegetariana|carne de soja|' +
    'vleesvervanger|plantaardig vlees|' +
    'заменитель мяса|растительное мясо|соевое мясо|' +
    'لحم نباتي|بديل اللحوم|لحم الصويا|لحم الخضار|' +
    '素肉|植物肉|素鸡|素雞|素牛肉|素羊肉|素火腿|素肉松|面筋|麵筋|烤麸|烤麩|' +
    '大豆肉|豆腐|香菇|蘑菇|鹰嘴豆|鷹嘴豆|蔬菜汤|蔬菜湯|番茄|西红柿|西紅柿|椰肉|' +
    'ベジミート|大豆ミート|お麩|湯葉|豆腐|きのこ|キノコ|野菜|トマト|ココナッツ|' +
    '콩고기|두부|버섯|야채|토마토|코코넛|' +
    'et alternatifi|vejetaryen et|vegan et|soya eti|mantar|nohut|mercimek|fasulye|domates|' +
    'daging nabati|daging vegan|daging vegetarian|daging tiruan|tahu|jamur|kacang|tomat|kelapa|' +
    'без м яса|вегетарианск\\w*|гриб\\w*|тофу|нут\\w*|фасол\\w*|чечевиц\\w*|томат\\w*)\\b|' +
    'نباتي|نباتية|خضار|خضروات|فول|صويا|عدس|حمص|فطر|توفو|طماطم|بندورة|جوز الهند|خضري|نباتى|' +
    'بدون لحوم|بدون لحم|لحم نباتي|بديل اللحوم|' +
    '植物|素食|素肉|素鸡|素雞|大豆|豆腐|香菇|蘑菇|鹰嘴豆|鷹嘴豆|蔬菜|番茄|西红柿|西紅柿|椰肉|面筋|麵筋|' +
    'vejetaryen|vegan|sebze|mantar|nohut|mercimek|fasulye|domates|soya|' +
    'sayuran|vegetarian|vegan|kedelai|tahu|jamur|kacang|tomat|kelapa|' +
    'halal|helal|حلال|清真|ハラール|할랄|' +
    'হালাল|উদ্ভিজ্জ|উদ্ভিজ|নিরামিষ|ভেজিটেরিয়ান|ভেগান|সয়া|টোফু|মাশরুম|ছোলা|ডাল|টমেটো|নারিকেল|বাদাম';

  const RULES = [
    /* ------------------------------------------------------------------ *
     * EXPLICITLY FORBIDDEN (HARAM)
     * ------------------------------------------------------------------ */
    {
      id: 'pork',
      name: 'Pork, lard & pig derivatives',
      code: '',
      level: 'haram',
      group: 'Meat & animal derivatives',
      aliases: ['pork', 'pig', 'lard', 'porcine', 'pigskin', 'lardon', 'saindoux', 'Schweinefleisch', 'Schweinegelatine', 'Schweinefett', 'Schweineschmalz', 'Schwein', 'cerdo', 'maiale', 'porco', 'varken', 'wieprzowina', 'fläsk', 'domuz', 'babi', '猪肉', '豬肉', '猪油', '豬油', 'خنزير', 'শূকরের মাংস', 'শুকরের মাংস'],
      patterns: [
        '\\bpork(?:y|s|ed)?\\b',
        '\\bpigs?\\b',
        '\\bpigskin\\b',
        '\\bpigmeat\\b',
        '\\bswine\\b',
        '\\bporcine\\b',
        '\\bporcs?\\b',
        '\\bschwein\\w*\\b',
        '\\bcerdo\\b',
        '\\bporcino\\w*\\b',
        '\\bcarne de cerdo\\b',
        '\\bmaiale\\b',
        '\\bsuin[oa]s?\\b',
        '\\bporcos?\\b',
        '\\bcarne de porco\\b',
        '\\bvarken\\w*\\b',
        '\\bsvin\\w*\\b',
        '\\bflask\\b',
        '\\bwieprzow\\w*\\b',
        '\\bwieprz\\w*\\b',
        '\\bveprov\\w*\\b',
        '\\bсвинин\\w*\\b',
        '\\bсвин\\w*\\b',
        '\\bсмалец\\b',
        '\\bшпик\\b',
        '\\bdomuz\\w*\\b',
        '\\bbabi\\b',
        '\\b(?:ال)?خنزير\\b',
        '\\b(?:ال)?خنزیر\\b',
        '\\b(?:ال)?خوک\\b',
        '\\bশূকর\\w*\\b',
        '\\bশুকর\\w*\\b',
        '\\bবরাহ\\w*\\b',
        'सूअर',
        '\\b돼지\\w*\\b',
        '豚肉|猪|豬|イノシシ|イノブタ|ポーク',
        '\\blard\\b',
        '\\blardo\\b',
        '\\blardons\\b',
        '\\bsaindoux\\b',
        '\\bschweineschmalz\\b',
        '\\bschweinefett\\b',
        '\\bmanteca de cerdo\\b',
        '\\bstrutto\\b',
        '\\bgrasso di maiale\\b',
        '\\bbanha de porco\\b',
        '\\btoucinho\\b',
        '\\breuzel\\b',
        '\\bsmalec\\b',
        '\\bpancetta\\b',
        '\\bguanciale\\b'
      ],
      exceptions: [
        '\\bpork ?free\\b',
        '\\bporkfree\\b'
      ],
      reason:
        'Pork and anything derived from pigs — meat, fat, lard, gelatin or other derivatives — are explicitly forbidden in the Qur’an (2:173, 5:3, 6:145, 16:115).',
      advice: 'Avoid this product.',
      foundIn: 'Gummy sweets, marshmallows, sausages, deli meats, some baked goods and fats.'
    },
    {
      id: 'intoxicants',
      name: 'Wine, beer & intoxicating drinks',
      code: '',
      level: 'haram',
      group: 'Intoxicants',
      aliases: ['wine', 'beer', 'rum', 'vodka', 'whisky', 'whiskey', 'brandy', 'liqueur', 'liquor', 'sake', 'gin', 'cider', 'champagne', 'prosecco', 'sherry', 'cooking wine', 'vin', 'bière', 'Wein', 'Bier', 'vino', 'cerveza', 'birra', 'ビール', '啤酒', 'মদ', 'ওয়াইন', 'বিয়ার', 'হুইস্কি', 'ভদকা'],
      patterns: [
        '\\bwines?\\b',
        '\\bwine gums?\\b',
        '\\bvin\\b',
        '\\bwein\\b',
        '\\bweisswein\\b',
        '\\brotwein\\b',
        '\\brosewein\\b',
        '\\bgluhwein\\b',
        '\\bweinbrand\\b',
        '\\bvino\\b',
        '\\bvinos\\b',
        '\\bvini\\b',
        '\\bvinho\\b',
        '\\bwyn\\b',
        '\\bwino\\b',
        '\\bвино\\b',
        '\\bκρασι\\b',
        'نبيذ',
        '\\bsarap\\b',
        'شراب',
        '葡萄酒|红酒|紅酒|料酒|黄酒|黃酒|白酒|米酒|清酒|梅酒|果酒|烧酒|燒酒|绍兴酒|紹興酒|花雕酒|酒酿|酒釀|白兰地|白蘭地|威士忌|伏特加|朗姆酒|香槟|香檳',
        'ワイン',
        '와인',
        '\\bbeers?\\b',
        '\\bbi[eè]res?\\b',
        '\\bbier\\b',
        '\\bcerveza\\b',
        '\\bbirra\\b',
        '\\bcerveja\\b',
        '\\bpiwo\\b',
        '\\bpivo\\b',
        '\\bпиво\\b',
        '\\bμπυρα\\b',
        '\\bbira\\b',
        '\\bbir\\b',
        'بيرة',
        '啤酒',
        'ビール',
        '맥주',
        '\\bমদ\\w*\\b',
        '\\bওয়াইন\\w*\\b',
        '\\bওাইন\\w*\\b',
        '\\bবিয়ার\\w*\\b',
        '\\bহুইস্কি\\w*\\b',
        '\\bভদকা\\w*\\b',
        '\\bales?\\b',
        '\\brum\\b',
        '\\brhum\\b',
        '\\bvodka\\b',
        '\\bwhisk(?:e)?y\\b',
        '\\bbrandy\\b',
        '\\bcognac\\b',
        '\\barmagnac\\b',
        '\\bcalvados\\b',
        '\\bgrappa\\b',
        '\\bschnapps\\b',
        '\\bliqueurs?\\b',
        '\\bliquors?\\b',
        '\\bsake\\b',
        '\\bsoju\\b',
        '\\btequila\\b',
        '\\bmezcal\\b',
        '\\bgin\\b',
        '\\bgenever\\b',
        '\\bjenever\\b',
        '\\babsinthe\\b',
        '\\bvermouth\\b',
        '\\bchampagne\\b',
        '\\bprosecco\\b',
        '\\bcava\\b',
        '\\bsherry\\b',
        '\\bmead\\b',
        '\\bkahlua\\b',
        '\\bpisco\\b',
        '\\baquavit\\b',
        '\\bmoonshine\\b',
        '\\braki\\b',
        '\\bсаке\\b'
      ],
      exceptions: [
        '\\bwine vinegar\\b',
        '\\bsherry vinegar\\b',
        '\\bchampagne vinegar\\b',
        '\\bbeer vinegar\\b',
        '\\bvinagre de vino\\b',
        '\\bvinagre de jerez\\b',
        '\\bvinagre de xerez\\b',
        '\\bvinagre de vinho\\b',
        '\\bvinaigre de vin\\b',
        '\\bvinaigre de xeres\\b',
        '\\bweinessig\\b',
        '\\bwein essig\\b',
        '\\bweinessig\\b',
        '\\baceto di vino\\b',
        '\\baceto di sherry\\b',
        '\\bwijnazijn\\b',
        '\\bocet winny\\b',
        '\\bвинный уксус\\b',
        '\\bвинний оцет\\b',
        '\\broot ?beers?\\b',
        '\\brootbeers?\\b',
        '\\bginger ales?\\b',
        '\\bwine gums?\\b',
        '\\bbeer yeast\\b',
        '\\bwine yeast\\b'
      ],
      reason:
        'Wine, beer, spirits and other intoxicating drinks are forbidden in the Qur’an (5:90). When they appear as ingredients, the product is not halal unless a trusted scholar explains why that particular ingredient is permissible.',
      advice:
        'Avoid this product. Fully formed vinegar (such as wine vinegar) is treated separately because vinegar is widely considered permissible.',
      foundIn: 'Sauces, marinades, desserts, vinegars (listed separately), flavour extracts and some processed foods.'
    },
    {
      id: 'blood',
      name: 'Blood & blood products',
      code: '',
      level: 'haram',
      group: 'Meat & animal derivatives',
      aliases: ['blood', 'blood plasma', 'blood sausage', 'black pudding', 'Blut', 'sang', 'sangre', 'sangue', 'krew', '鸭血', '猪血'],
      patterns: [
        '\\bblood\\b',
        '\\bbloods\\b',
        '\\bblack pudding\\b',
        '\\bblood pudding\\b',
        '\\bblood sausage\\b',
        '\\bblutwurst\\b',
        '\\bboudin noir\\b',
        '\\bmorcilla\\b',
        '\\bsanguinaccio\\b',
        '\\bblut\\b',
        '\\bsang\\b',
        '\\bsangue\\b',
        '\\bsangre\\b',
        '\\bblod\\b',
        '\\bkrew\\b',
        '\\bкровь\\b',
        '\\bкров\\b',
        '鸭血|豬血|猪血|血豆腐|血肠|血腸|血旺'
      ],
      allowContext:
        '\\b(?:vegetarian|vegan|plant based|plantbased|plant|soy|tofu|imitation|mock|faux|vegane|vegetarienne|vegetarische|vegetariano|vegetariana|pflanzlich\\w*|plantaardig\\w*)\\b|نباتي|نباتية|素食|纯素|植物'
      ,
      exceptions: [
        '\\bblood oranges?\\b',
        '\\bblood orange juice\\b',
        '\\bblutorange\\w*\\b',
        '\\bblutorangen\\w*\\b'
      ],
      reason:
        'Flowing or congealed blood is explicitly forbidden in the Qur’an (2:173, 5:3, 6:145).',
      advice: 'Avoid this product.',
      foundIn: 'Black pudding, blood sausages, blood tofu and some soups.'
    },

    /* ------------------------------------------------------------------ *
     * SOURCE-DEPENDENT / MASHBOOH (CHECK)
     * ------------------------------------------------------------------ */
    {
      id: 'gelatin',
      name: 'Gelatin (unspecified source)',
      code: 'INS 428',
      codeNote: 'Sometimes shown as E441 or E428 on older or imported labels.',
      level: 'check',
      group: 'Gelling agents & proteins',
      aliases: ['gelatin', 'gelatine', 'gélatine', 'Gelatine', 'gelatina', 'żelatyna', 'желатин', 'جيلاتين', '明胶', '吉利丁', 'ゼラチン', '젤라틴', 'jelatin', 'E441', 'E428', 'INS 428', 'জেলাটিন', 'জিলেটিন', 'জেলেটিন'],
      patterns: [
        '\\bgelatine?s?\\b',
        '\\bgelatina\\b',
        '\\bzelatyna\\b',
        '\\bжелатин\\w*\\b',
        '\\bجيلاتين\\b',
        '\\bজেলাটিন\\w*\\b',
        '\\bজিলেটিন\\w*\\b',
        '\\bজেলেটিন\\w*\\b',
        '\\bجلاتين\\b',
        '\\bجيلاطين\\b',
        '明胶|明膠|吉利丁|吉利丁片|骨胶|骨膠',
        'ゼラチン',
        '젤라틴',
        'জেলাটিন',
        '\\bjelatin\\w*\\b',
        '\\bins ?428\\b',
        '\\bins ?441\\b',
        '\\be ?428\\b',
        '\\be ?441\\b'
      ],
      allowContext:
        '\\b(?:halal|helal|fish|marine|sea|vegetable|vegetarian|vegan|plant|plants|agar|fruit|' +
        'fisch|meeres|meeresfrüchte|poisson|vegetale|vegetaux|vegetarien|vegetarienne|' +
        'vegetal|vegetariana|vegetariano|vegetarische|vegane|plantaardige|vis|visgelatine|' +
        'rybna|rybia|roslinna|ikan|nabati|sebze|balik|sebze bazli|bitkisel)\\b|' +
        'حلال|سمك|أسماك|نباتي|نباتية|جيلاتين حلال|جيلاتين سمك|جيلاتين نباتي|' +
        '清真|鱼|魚|植物|素食|纯素|ゼラチン|魚|植物性|ハラール|젤라틴|생선|식물성|할랄|' +
        'halal|ikan|nabati|vegetarian|' +
        'হালাল|মাছ|সামুদ্রিক|উদ্ভিজ্জ|উদ্ভিজ|নিরামিষ|ভেগান|ভেজিটেরিয়ান'
      ,
      reason:
        'Gelatin is made by boiling animal skin, bones and connective tissue. Unless the label states a halal, fish or plant source, it may be pork or beef that was not slaughtered correctly.',
      advice:
        'Look for gelatin explicitly marked halal, fish-based or plant-based (agar, pectin, carrageenan), or ask the manufacturer.',
      foundIn: 'Gummy sweets, marshmallows, jellies, yogurts, frosted cereals and capsules.'
    },
    {
      id: 'mono_diglycerides',
      name: 'Mono- & diglycerides (E471, E472)',
      code: 'E471 · E472a–f',
      level: 'check',
      group: 'Emulsifiers & fats',
      aliases: ['E471', 'E472', 'E472a', 'E472b', 'E472c', 'E472d', 'E472e', 'E472f', 'mono- and diglycerides', 'monoglycerides', 'diglycerides', 'mono- et diglycérides', 'Mono- und Diglyceride', 'monoglicéridos', 'mono e digliceridi', 'mono e diglicerídeos', 'mono- en diglyceriden', '单双甘油酯'],
      patterns: [
        '\\bmono ?glycerides?\\b',
        '\\bdi ?glycerides?\\b',
        '\\bmono (?:and|et|y|e|en|und|i|og|ve) di ?glycerides?\\b',
        '\\bmono di ?glycerides?\\b',
        '\\be ?47[12](?: ?[a-f])?\\b',
        '\\bins ?47[12](?: ?[a-f])?\\b',
        '\\bmono ?glyceride\\w*\\b',
        '\\bester(s)? of mono\\b',
        '\\bmonoglicerid\\w*\\b',
        '\\bdiglicerid\\w*\\b',
        '\\bmonogliceryd\\w*\\b',
        '\\bdigliceryd\\w*\\b',
        '\\bmonogliceridi\\b',
        '\\bdigliceridi\\b',
        '\\bmonogliceridos?\\b',
        '\\bdigliceridos?\\b',
        '\\bmono und diglycerid\\w*\\b',
        '\\bmono en diglycerid\\w*\\b',
        '单,?双甘油脂肪酸酯|单双甘油酯|單,?雙甘油脂肪酸酯|單雙甘油酯|脂肪酸单甘油酯|脂肪酸單甘油酯'
      ],
      allowContext: PLANT_CONTEXT,
      reason:
        'Mono- and diglycerides (E471) and their esters (E472a–f) are emulsifiers made from fatty acids and glycerol. They can be plant-based or animal-derived (including from pork); the label often does not say which.',
      advice:
        'Look for “vegetable” or “plant-based”, or a trusted halal certificate. Otherwise ask the manufacturer.',
      foundIn: 'Bread, margarine, ice cream, peanut butter, cakes, biscuits and confectionery.'
    },
    {
      id: 'fatty_acid_emulsifiers',
      name: 'Fatty-acid emulsifiers (E470, E473–E477)',
      code: 'E470 · E473–E477',
      level: 'check',
      group: 'Emulsifiers & fats',
      aliases: ['E470', 'E470a', 'E473', 'E474', 'E475', 'E476', 'E477', 'PGPR', 'polyglycerol polyricinoleate', 'sucrose esters of fatty acids', 'sucroglycerides', 'polyglycerol esters of fatty acids', 'propylene glycol esters of fatty acids', 'salts of fatty acids', 'Zuckerester', 'Polyglycerinpolyricinoleat', 'ésters de sacarosa', 'esteres de sacarosa', 'esteri di saccarosio', 'émulsifiants E476', 'E476 emulsifier'],
      patterns: [
        '\\be ?470(?: ?[abc])?\\b',
        '\\be ?47[3-7]\\b',
        '\\bsalts? of fatty acids\\b',
        '\\bfatty acid salts?\\b',
        '\\bsucrose esters?(?: of fatty acids?)?\\b',
        '\\bsucroesters?\\b',
        '\\bsucroglycerides?\\b',
        '\\bpolyglycerol esters?(?: of fatty acids?)?\\b',
        '\\bpolyglycerol polyricinoleate\\b',
        '\\bpgpr\\b',
        '\\bpropylene glycol esters?(?: of fatty acids?)?\\b',
        '\\bzuckerester\\w*\\b',
        '\\bsucroglycerid\\w*\\b',
        '\\bpolyglycerinester\\w*\\b',
        '\\bpolyglycerinpolyricinoleat\\w*\\b',
        '\\bpropylenglykolester\\w*\\b',
        '\\besteres? de (?:sacarosa|poliglicerol|propilenglicol)\\b',
        '\\bsucrogliceridos?\\b',
        '\\bpolirricinoleato de poliglicerol\\b',
        '\\besters? de (?:sucrose|polyglycerol|propylene glycol)\\b',
        '\\bpolyricinoleate de polyglycerol\\b',
        '\\bsucroglycerides?\\b',
        '\\besteri di (?:saccarosio|poliglicerolo|propilenglicole)\\b',
        '\\bsucrogliceridi\\b',
        '\\bpolirricinoleato di poliglicerolo\\b',
        '\\besteres? de (?:sacarose|poliglicerol|propilenoglicol)\\b',
        '\\bpolirricinoleato de poliglicerol\\b',
        '\\bsucrose-esters?\\b',
        '\\bpolyglycerol-esters?\\b',
        '\\bpolyglycerolpolyricinoleaat\\b',
        '聚甘油聚蓖麻醇酸酯|聚甘油脂肪酸酯|蔗糖脂肪酸酯|丙二醇脂肪酸酯|脂肪酸盐|脂肪酸鈣|脂肪酸钙'
      ],
      allowContext: PLANT_CONTEXT,
      reason:
        'These emulsifiers (E470, E473–E477) are built from fatty acids combined with glycerol, sucrose, polyglycerol or propylene glycol. The fatty acids or carrier can be plant-based or animal-derived (including from pork); the label usually does not say which.',
      advice:
        'Look for “vegetable” or “plant-based”, or a trusted halal certificate. Otherwise ask the manufacturer.',
      foundIn: 'Chocolate (PGPR / E476), margarine, ice cream, whipped toppings, sauces, baked goods and chewing gum.'
    },
    {
      id: 'glycerin',
      name: 'Glycerin / glycerol (E422)',
      code: 'E422',
      level: 'check',
      group: 'Emulsifiers & fats',
      aliases: ['E422', 'glycerin', 'glycerine', 'glycerol', 'glycérine', 'Glycerin', 'glicerina', 'glicerolo', 'gliceryna', 'глицерин', 'غليسرين', '甘油', 'グリセリン', '글리세린', 'gliserin'],
      patterns: [
        '\\bglycerin\\w*\\b',
        '\\bglycerol\\b',
        '\\bglicerin\\w*\\b',
        '\\bglicerol\\b',
        '\\bgliceryn\\w*\\b',
        '\\bglyzerin\\w*\\b',
        '\\bглицерин\\w*\\b',
        '\\bгліцерин\\w*\\b',
        '\\bgliserin\\w*\\b',
        '\\be ?422\\b',
        'غليسرين|جليسرين|جلسرين|غليسيرول|جليسيرول|غليسرول',
        '丙三醇',
        '(?<![单雙双聚])甘油(?!脂肪酸酯|酯|二酯|三酯|单酯|双酯|硬脂酸酯|油酸酯|月桂酸酯)',
        'グリセリン',
        '글리세린',
        '글리세롤'
      ],
      allowContext: PLANT_CONTEXT,
      reason:
        'Glycerin (E422) is used as a humectant, solvent and carrier. It can be made from vegetable oils or animal fats, including pork; the source is not usually stated.',
      advice:
        'Choose products labelled vegetable/plant-derived or halal-certified, or ask the maker.',
      foundIn: 'Cereal bars, icing, chewing gum, low-fat foods, flavourings and medicines.'
    },
    {
      id: 'carmine',
      name: 'Carmine / cochineal (E120)',
      code: 'E120',
      level: 'check',
      group: 'Colours',
      aliases: ['E120', 'carmine', 'carminic acid', 'cochineal', 'cochineal extract', 'Natural Red 4', 'carmin', 'Karmin', 'cochenille', 'cochinilla', 'cocciniglia', 'cochonilha', 'koszenila', 'кармин', 'кошениль', 'قرمز', '胭脂虫红', 'カルミン', '코치닐', 'karmin', 'কারমাইন', 'কোচিনিয়াল', 'কচিনিল'],
      patterns: [
        '\\bcarmines?\\b',
        '\\bcarmin\\b',
        '\\bkarmin\\w*\\b',
        '\\bcarminic\\w*\\b',
        '\\bcarminique\\b',
        '\\bcarminico\\b',
        '\\bcarminica\\b',
        '\\bcarmim\\b',
        '\\bcochineals?\\b',
        '\\bcochineal extract\\b',
        '\\bcochenilles?\\b',
        '\\bcochinillas?\\b',
        '\\bcocciniglia\\b',
        '\\bcochonilha\\w*\\b',
        '\\bkoszenil\\w*\\b',
        '\\bnatural red 4\\b',
        '\\bci ?75470\\b',
        '\\be ?120\\b',
        '\\bкармин\\w*\\b',
        '\\bкошенил\\w*\\b',
        '\\bকারমাইন\\w*\\b',
        '\\bকার্মিন\\w*\\b',
        '\\bকচিনিয়াল\\w*\\b',
        '\\bকোচিনিয়াল\\w*\\b',
        '\\bকচিনিল\\w*\\b',
        'قرمز|كوشينيل|كارمين|کوشینیل|کارمین',
        '胭脂虫红|胭脂蟲紅|胭脂虫提取物|胭脂蟲提取物|洋红|洋紅',
        'コチニール|カルミン',
        '코치닐|카민',
        '\\bkirmiz\\w*\\b'
      ],
      reason:
        'Carmine (E120, cochineal) is a red colour extracted from crushed scale insects. Many scholars and halal certifiers do not accept insect-derived colouring, while some scholars permit it. Check the ruling you follow.',
      advice:
        'Choose products coloured with beetroot (E162), anthocyanins (E163) or synthetic colours, or verify with a scholar or certifier you trust.',
      foundIn: 'Red and pink sweets, yogurts, drinks, ice cream, maraschino cherries and some cosmetics.'
    },
    {
      id: 'shellac',
      name: "Shellac / confectioner's glaze (E904)",
      code: 'E904',
      level: 'check',
      group: 'Glazing agents',
      aliases: ['E904', 'shellac', 'lac resin', "confectioner's glaze", 'confectioners glaze', 'resinous glaze', 'gomme laque', 'Schellack', 'goma laca', 'gommalacca', 'schellak', 'szelak', 'шеллак', 'شيلاك', '虫胶', '紫胶', 'セラック', '셸락', 'শেলাক', 'শেল্যাক', 'লাক্ষা'],
      patterns: [
        '\\bshellac\\b',
        '\\blac resin\\b',
        '\\bconfectioners? glaze\\b',
        '\\bconfectioners? glazing agent\\b',
        '\\bresinous glaze\\b',
        '\\bgomme laque\\b',
        '\\bschellack\\w*\\b',
        '\\bgoma laca\\b',
        '\\bgommalacca\\b',
        '\\bschellak\\b',
        '\\bszelak\\w*\\b',
        '\\bшеллак\\w*\\b',
        '\\bশেলাক\\w*\\b',
        '\\bশেল্যাক\\w*\\b',
        '\\bলাক্ষা\\w*\\b',
        '\\be ?904\\b',
        'شيلاك|شلاك|شيلك',
        '虫胶|蟲膠|紫胶|紫膠|洋干漆',
        'セラック|シェラック',
        '셸락'
      ],
      reason:
        'Shellac (E904) is a resin secreted by lac insects, used to give sweets and pills a shine. Some scholars and certifiers permit insect secretions, while others advise avoiding them; views differ.',
      advice:
        'Follow the ruling you trust. Carnauba wax (E903) is a common plant-based alternative.',
      foundIn: 'Glazed sweets, chocolate-coated candies, fruit coatings and tablet glazes.'
    },
    {
      id: 'l_cysteine',
      name: 'L-cysteine (E920, E921)',
      code: 'E920 · E921',
      level: 'check',
      group: 'Dough conditioners & enzymes',
      aliases: ['E920', 'E921', 'L-cysteine', 'cysteine', 'cysteine hydrochloride', 'Cystein', 'cisteína', 'cistéine', 'cisteina', 'cysteina', 'цистеин', 'سيستين', '半胱氨酸', 'システイン', '시스테인', 'sistein'],
      patterns: [
        '\\bl ?cysteine\\b',
        '\\bcysteine\\b',
        '\\bcystein\\b',
        '\\bcysteines?\\b',
        '\\bcistein\\w*\\b',
        '\\bcystein\\w*\\b',
        '\\bcysteina\\b',
        '\\bцистеин\\w*\\b',
        '\\bцистеїн\\w*\\b',
        '\\bsistein\\w*\\b',
        '\\be ?92[01]\\b',
        'سيستين|سيستايين|سيستئين',
        '半胱氨酸',
        'システイン',
        '시스테인'
      ],
      allowContext: FERMENTATION_CONTEXT,
      reason:
        'L-cysteine (E920/E921) is a dough conditioner used in breads and bagels. It can be made from feathers, pig bristles or human hair, or produced by microbial fermentation; the source matters.',
      advice:
        'Look for “fermentation-derived” or a trusted halal certificate, or ask the baker or manufacturer.',
      foundIn: 'Commercial bread, bagels, pizza dough, dough conditioners and some flavours.'
    },
    {
      id: 'rennet',
      name: 'Rennet, cheese & casein',
      code: '',
      level: 'check',
      group: 'Dough conditioners & enzymes',
      aliases: ['rennet', 'animal rennet', 'microbial rennet', 'vegetable rennet', 'chymosin', 'présure', 'Lab', 'cuajo', 'caglio', 'coalho', 'stremsel', 'quimosina', 'сычужный фермент', 'منفحة', '凝乳酶', 'レンネット', '레넷', 'রেনেট', 'রেনিন', 'cheese', 'casein', 'caseinate', 'fromage', 'Käse', 'queso', 'formaggio', 'queijo', 'kaas', 'ser', 'сыр', 'جبن', 'পনির', 'চিজ', 'peynir', 'keju', '奶酪', '干酪', '芝士', '起司', '乳酪', '酪蛋白', 'チーズ', '치즈'],
      patterns: [
        '\\brennet\\w*\\b',
        '\\bpresure\\b',
        '\\bcuajo\\b',
        '\\bcaglio\\b',
        '\\bcoalho\\b',
        '\\bstremsel\\b',
        '\\bchymosin\\b',
        '\\bquimosina\\b',
        '\\bchimosina\\b',
        '\\bcheeses?\\b',
        '\\bcaseins?\\b',
        '\\bcaseinates?\\b',
        '\\bfromages?\\b',
        '\\bkase\\w*\\b',
        '\\bquesos?\\b',
        '\\bformagg\\w*\\b',
        '\\bqueijos?\\b',
        '\\bkaas\\w*\\b',
        '\\bsery?\\b',
        '\\bсыр\\w*\\b',
        '\\bpeynir\\w*\\b',
        '\\bkeju\\w*\\b',
        '\\blab\\b',
        '\\btierlab\\b',
        '\\bরেনেট\\w*\\b',
        '\\bরেনিন\\w*\\b',
        '\\bপনির\\w*\\b',
        '\\bচিজ\\w*\\b',
        '\\bсычужн\\w* фермент\\w*\\b',
        '\\bреннин\\b',
        '\\bреннет\\b',
        '\\bpeynir mayasi\\b',
        '\\bmaya\\b',
        'منفحة|إنفحة|انفحة|منفحه|جبن',
        '凝乳酶|奶酪|乾酪|干酪|芝士|起司|乳酪|酪蛋白|酪蛋白酸钠|酪蛋白酸钙|干酪素|乾酪素',
        'レンネット|チーズ|カゼイン',
        '레넷|치즈|카제인'
      ],
      allowContext: FERMENTATION_CONTEXT,
      exceptions: ['\\bcheese cultures?\\b'],
      reason:
        'Rennet is used to set cheese and is traditionally taken from the stomach of a calf, lamb or kid. Cheese, casein and caseinate may depend on that rennet; they are only halal if it comes from a properly slaughtered animal or is microbial/vegetable.',
      advice:
        'Look for “microbial rennet”, “vegetable rennet” or a trusted halal certificate.',
      foundIn: 'Cheese, processed cheese, casein/caseinates, whey, some yogurts and desserts.'
    },
    {
      id: 'enzymes',
      name: 'Unspecified enzymes',
      code: '',
      level: 'check',
      group: 'Dough conditioners & enzymes',
      aliases: ['enzymes', 'enzyme', 'animal enzymes', 'microbial enzymes', 'Enzyme', 'enzimas', 'enzimi', 'enzymen', 'enzymy', 'lipase', 'transglutaminase', 'ферменты', 'إنزيمات', '酶', '酵素', '효소', 'enzim', 'এনজাইম'],
      patterns: [
        '\\benzym\\w*\\b',
        '\\blipases?\\b',
        '\\btransglutaminases?\\b',
        '\\bprotein glutaminase\\b',
        '\\bএনজাইম\\w*\\b',
        '\\benzimas?\\b',
        '\\benzimi\\b',
        '\\benzymen\\b',
        '\\benzymer\\b',
        '\\benzymy\\b',
        '\\benzymatical\\w*\\b',
        '\\bфермент\\w*\\b',
        '\\bензим\\w*\\b',
        '\\benzim\\w*\\b',
        'إنزيمات|انزيمات|إنزيم|انزيم',
        '酶制剂|酶製劑|蛋白酶|淀粉酶|脂肪酶',
        '酵素',
        '효소'
      ],
      allowContext: FERMENTATION_CONTEXT,
      exceptions: ['木瓜蛋白酶|木瓜酵素|菠萝蛋白酶|菠蘿蛋白酶|鳳梨蛋白酶|凤梨蛋白酶|无花果蛋白酶|無花果蛋白酶|生姜蛋白酶|薑蛋白酶'],
      reason:
        'Enzymes are used in bread, cheese, juice and many processed foods. They can be plant or microbial, or animal-derived (sometimes from pigs); a generic “enzymes” label does not tell you which.',
      advice:
        'Look for “microbial”, “plant” or “fungal” enzymes or a trusted halal certificate; otherwise ask the manufacturer.',
      foundIn: 'Bread, cheese, fruit juice, wine, baked goods and processed foods.'
    },
    {
      id: 'pepsin',
      name: 'Pepsin',
      code: '',
      level: 'check',
      group: 'Dough conditioners & enzymes',
      aliases: ['pepsin', 'pepsina', 'pepsine', '胃蛋白酶', 'ペプシン', '펩신'],
      patterns: [
        '\\bpepsin\\w*\\b',
        '\\bpepsina\\b',
        '\\bpepsine\\b',
        'ببسين|بيبسين',
        '胃蛋白酶',
        'ペプシン',
        '펩신'
      ],
      allowContext: FERMENTATION_CONTEXT,
      reason:
        'Pepsin is a digestive enzyme traditionally obtained from pig stomachs. Microbial or plant-based versions exist, but a plain “pepsin” label does not identify the source.',
      advice:
        'Check the source before buying; look for microbial, vegetarian or halal-certified pepsin.',
      foundIn: 'Some cheeses, digestive aids and processed proteins.'
    },
    {
      id: 'alcohol',
      name: 'Alcohol / ethanol (unspecified)',
      code: '',
      level: 'check',
      group: 'Alcohol & flavourings',
      aliases: ['alcohol', 'ethanol', 'ethyl alcohol', 'alcool', 'Alkohol', 'alcol', 'etanolo', 'etanol', 'этанол', 'спирт', 'كحول', '酒精', '乙醇', 'アルコール', 'エタノール', '알코올', '에탄올', 'alkol', 'অ্যালকোহল', 'এলকোহল', 'মদ্যজাত'],
      patterns: [
        '\\balcohols?\\b',
        '\\balcools?\\b',
        '\\balkohole?\\b',
        '\\balcol\\b',
        '\\balcoli\\b',
        '\\bethanols?\\b',
        '\\betanols?\\b',
        '\\betanolo\\b',
        '\\bэтанол\\w*\\b',
        '\\bспирт\\w*\\b',
        '\\betil alkol\\w*\\b',
        '\\bঅ্যালকোহল\\w*\\b',
        '\\bএলকোহল\\w*\\b',
        '\\bমদ্যজাত\\w*\\b',
        '\\balkol\\w*\\b',
        '\\balkohol\\w*\\b',
        'كحول|الكحول|كحولي',
        '酒精|乙醇|食用酒精',
        'アルコール|エタノール',
        '알코올|에탄올'
      ],
      allowContext:
        '\\b(?:sugar|fatty|cetyl|stearyl|cetearyl|behenyl|arachidyl|lauryl|myristyl|oleyl|' +
        'isostearyl|isopropyl|benzyl|phenethyl|phenylethyl|terpene|terpenyl|lanolin|wool|' +
        'polyvinyl|polyethylene glycol|peg|propylene glycol|glycol|xylitol|sorbitol|mannitol|' +
        'erythritol|maltitol|lactitol|inositol|ribitol|arabitol|iditol|volemitol|fucitol|' +
        'glycitol|polyol|polyols|wax|monohydric|dihydric|trihydric|polyhydric|' +
        'fatty alcohol|sugar alcohol|sugar alcohols|' +
        'alcohol free|alcoholfree|non alcoholic|nonalcoholic|no alcohol|without alcohol|' +
        'free of alcohol|alcoholvrij|zonder alcohol|alkoholfrei|alkoholfreies|ohne alkohol|' +
        'sans alcool|sans alcool|sin alcohol|senza alcol|sem alcool|non alcolico|analcolico|' +
        'безалкогольн\\w*|не содержит алкоголя|без алкоголя|' +
        'خالي من الكحول|بدون كحول|منزوع الكحول|خال من الكحول|' +
        '无酒精|無酒精|不含酒精|无醇|零酒精|ノンアルコール|アルコールフリー|무알코올|알코올 프리|' +
        'alkolsuz|alkolsüz|без спирта|безалкогольный)\\b|' +
        '\\b(?:alcohol|alcool|alkohol|alcol|alkol)\\s*(?:\\(?\\s*)?0(?:[.,]0+)?\\s*%|' +
        '0(?:[.,]0+)?\\s*%\\s*(?:vol\\s*)?(?:alcohol|alcool|alkohol|alcol|alkol)|' +
        'vol\\s*0(?:[.,]0+)?\\s*%|' +
        'خالي من الكحول|بدون كحول|منزوع الكحول|خال من الكحول|' +
        '无酒精|無酒精|不含酒精|无醇|零酒精|ノンアルコール|アルコールフリー|무알코올|알코올 프리|' +
        'alkolsuz|alkolsüz|' +
        'অ্যালকোহলমুক্ত|অ্যালকোহলহীন|অ্যালকোহল ছাড়া|অ্যালকোহল নেই|অ্যালকোহল ফ্রি',
      reason:
        '“Alcohol” in a flavour, extract or carrier usually means ethanol. Its source may be synthetic or from an intoxicating drink, and scholars discuss the difference; sugar alcohols and fatty alcohols are not ethanol.',
      advice:
        'Ask the manufacturer what kind of alcohol is used, or choose a product labelled alcohol-free.',
      foundIn: 'Vanilla and other extracts, flavourings, colours, low-fat foods and some sweets.'
    },
    {
      id: 'flavorings',
      name: 'Natural & artificial flavourings',
      code: '',
      level: 'check',
      group: 'Alcohol & flavourings',
      aliases: ['natural flavor', 'natural flavour', 'artificial flavor', 'artificial flavour', 'flavoring', 'flavouring', 'aroma', 'arôme', 'Aroma', 'aromi', 'aromas', 'saborizante', 'aromat', '香精', '香料', 'perisa', 'منكهات', 'ফ্লেভার', 'স্বাদগন্ধ'],
      patterns: [
        '\\bflavou?rings?\\b',
        '\\bflavou?rs?\\b',
        '\\baromes?\\b',
        '\\baromi\\b',
        '\\baromas?\\b',
        '\\baromat\\w*\\b',
        '\\bsaborizantes?\\b',
        '\\bsabor artificial\\b',
        '\\bsabores artificiales\\b',
        '\\baromatizantes?\\b',
        '\\baromatizzant\\w*\\b',
        '\\bperisa\\b',
        '\\bpenambah perisa\\b',
        '\\bফ্লেভার\\w*\\b',
        '\\bস্বাদগন্ধ\\w*\\b',
        '香精',
        '香料',
        '향료',
        'منكهات|منكه|نكهة|نكهات',
        '\\baroma\\b'
      ],
      exceptions: [
        '\\bflavou?r enhancers?\\b',
        '\\bflavour enhancer\\b',
        '\\bflavour enhancers\\b'
      ],
      reason:
        'Natural and artificial flavourings are complex mixtures. They may contain animal-derived carriers or alcohol that do not have to be named on the label; many halal guides therefore list generic flavourings as mashbooh (doubtful).',
      advice:
        'Ask the manufacturer about the carrier and animal source, or look for a trusted halal certificate that covers flavourings.',
      foundIn: 'Crisps, sweets, soft drinks, baked goods, ice cream and almost any flavoured processed food.'
    },
    {
      id: 'vanilla_extract',
      name: 'Vanilla extract / essence',
      code: '',
      level: 'check',
      group: 'Alcohol & flavourings',
      aliases: ['vanilla extract', 'vanilla essence', 'extrait de vanille', 'Vanilleextrakt', 'extracto de vainilla', 'estratto di vaniglia', 'extrato de baunilha', 'экстракт ванили', 'خلاصة الفانيليا', '香草精', 'バニラエキス', '바닐라 익스트랙트', 'ekstrak vanila'],
      patterns: [
        '\\bvanilla extract\\b',
        '\\bvanilla essence\\b',
        '\\bvanilla bean extract\\b',
        '\\bnatural vanilla extract\\b',
        '\\b(?:extrait|essence) (?:naturel |naturelle )?de vanille\\b',
        '\\bvanille ?(?:extrakt|essenz)\\b',
        '\\b(?:extracto|esencia) (?:natural |naturales )?de vainilla\\b',
        '\\b(?:estratto|essenza) (?:naturale )?di vaniglia\\b',
        '\\b(?:extrato|essencia) (?:natural )?de baunilha\\b',
        '\\bvanille ?(?:extract|essence)\\b',
        '\\b(?:ekstrakt|esencja) z wanilii\\b',
        '\\bvanilya (?:ozutu|esansi|ekstrakti)\\b',
        '\\bэкстракт ванили\\b',
        '\\bванильн\\w* экстракт\\b',
        'خلاصة الفانيليا|مستخلص الفانيليا|روح الفانيليا|فانيليا مركزة',
        '香草精|香草提取物|香草萃取物',
        'バニラエキス|バニラエッセンス',
        '바닐라 익스트랙트|바닐라 엑기스|바닐라 추출물',
        '\\bekstrak vani(?:la|li)\\b',
        '\\besens vani(?:la|li)\\b'
      ],
      allowContext:
        '\\b(?:alcohol free|alcoholfree|non ?alcoholic|sans alcool|alkoholfrei|alkoholfreies|' +
        'sin alcohol|senza alcol|sem alcool|alcoholvrij|zonder alcohol|ohne alkohol|' +
        'glycerin based|glycerine based|vegetable glycerin|propylene glycol based|' +
        'oil based|water based)\\b|' +
        'خالي من الكحول|بدون كحول|منزوع الكحول|خال من الكحول|' +
        '无酒精|無酒精|不含酒精|无醇|零酒精|ノンアルコール|アルコールフリー|무알코올|알코올 프리|' +
        'alkolsuz|alkolsüz',
      reason:
        'Vanilla extract and essence are usually made by soaking vanilla beans in alcohol (often ethanol). Many scholars advise avoiding alcohol-based extracts unless the alcohol source is known to be permissible; alcohol-free versions exist.',
      advice:
        'Look for alcohol-free vanilla extract or vanilla powder, or ask the manufacturer.',
      foundIn: 'Cakes, cookies, ice cream, chocolate, custards and desserts.'
    },
    {
      id: 'whey',
      name: 'Whey (rennet source unclear)',
      code: '',
      level: 'check',
      group: 'Dairy derivatives',
      aliases: ['whey', 'whey protein', 'whey powder', 'lactosérum', 'petit-lait', 'Molke', 'suero de leche', 'siero di latte', 'soro de leite', 'wei', 'serwatka', 'сыворотка', 'مصل اللبن', '乳清', 'ホエイ', '유청', 'হুই পাউডার', 'হোয়ে'],
      patterns: [
        '\\bwhey\\b',
        '\\blactoserum\\b',
        '\\bpetit lait\\b',
        '\\bহুই পাউডার\\b',
        '\\bহুই প্রোটিন\\w*\\b',
        '\\bহোয়ে\\w*\\b',
        '\\bmolke\\b',
        '\\bsuero (?:de leche|lacteo)\\b',
        '\\bsiero di latte\\b',
        '\\bsoro de leite\\b',
        '\\bwei\\b',
        '\\bweipoeder\\b',
        '\\bserwatk\\w*\\b',
        '\\bсыворотк\\w*\\b',
        '\\bсироватк\\w*\\b',
        '\\bpeynir alti suyu\\b',
        'مصل اللبن|مصل الحليب|شرش اللبن|شرش الحليب',
        '乳清',
        'ホエイ|乳清',
        '유청'
      ],
      allowContext:
        '\\b(?:halal|helal|microbial|microbially|microbial rennet|vegetable rennet|plant rennet|' +
        'microbial enzymes|microbien|microbienne|microbiano|microbiana|microbico|mikrobiell\\w*|' +
        'vegetable|plant|vegetal\\w*|vegetale|pflanzlich\\w*|plantaardig\\w*|' +
        'without animal rennet|no animal rennet|rennet free|animal rennet free|' +
        'mikrobiyal|bitkisel|fermentation)\\b|' +
        'حلال|نباتي|نباتية|ميكروبي|' +
        '清真|植物|微生物|素食|ハラール|植物性|微生物|할랄|식물성|미생물|' +
        'helal|mikrobiyal|bitkisel|' +
        'হালাল|মাইক্রোবিয়াল|উদ্ভিজ্জ|উদ্ভিজ|অণুজীব|ছত্রাক|গাঁজন',
      reason:
        'Whey is the liquid left after cheese-making. If animal rennet was used, its status is doubtful; whey made with microbial or vegetable rennet is generally accepted.',
      advice:
        'Look for a trusted halal certificate or confirmation that microbial/vegetable rennet was used.',
      foundIn: 'Milk chocolate, ice cream, yogurt drinks, biscuits, protein powders and processed snacks.'
    },
    {
      id: 'lecithin',
      name: 'Lecithin (source not stated)',
      code: 'E322',
      level: 'check',
      group: 'Emulsifiers & fats',
      aliases: ['E322', 'lecithin', 'soya lecithin', 'soy lecithin', 'sunflower lecithin', 'egg lecithin', 'lécithine', 'Lecithin', 'lecitina', 'lecitina di soia', 'lecytyna', 'лецитин', 'ليسيثين', '卵磷脂', 'レシチン', '레시틴', 'lesitin', 'লেসিথিন'],
      patterns: [
        '\\blecithin\\w*\\b',
        '\\blecitin\\w*\\b',
        '\\blecytyn\\w*\\b',
        '\\bлецитин\\w*\\b',
        '\\blesitin\\w*\\b',
        '\\bলেসিথিন\\w*\\b',
        '\\be ?322(?: ?[ivx]+)?\\b',
        'ليسيثين|ليسيتين|ليسيثين الصويا',
        '卵磷脂',
        'レシチン',
        '레시틴'
      ],
      allowContext:
        '\\b(?:soy|soya|soja|sojabohne|sojabohnen|soybean|sunflower|tournesol|girasol|sonnenblume|' +
        'egg|eggs|egg yolk|oeuf|oeufs|jaune d oeuf|huevo|yema|uovo|tuorlo|ovo|gema|ei|eigelb|' +
        'rapeseed|canola|colza|safflower|saflor|saflore|cottonseed|corn|maize|' +
        'vegetable|plant|vegetal|vegetale|vegetarien|vegetarian|vegan|pflanzlich\\w*|' +
        'plantaardig\\w*|vegetarisch\\w*|масличный|соевый|подсолнечный|яичный|' +
        'halal|helal)\\b|' +
        'صويا|فول الصويا|عباد الشمس|بيض|صفار البيض|حلال|' +
        '大豆|黄豆|卵磷脂|向日葵|葵花|蛋黄|蛋黃|卵|植物|清真|' +
        '大豆|ひまわり|卵黄|卵|植物性|ハラール|' +
        '대두|해바라기|난황|계란|식물성|할랄|' +
        'soya|aycicek|yumurta|bitkisel|helal|kedelai|bunga matahari|telur|nabati|halal|' +
        'হালাল|সয়া|সোয়া|সূর্যমুখী|ডিম|উদ্ভিজ্জ|উদ্ভিজ|ভেজিটেরিয়ান',
      reason:
        'Lecithin (E322) is usually made from soy, sunflower or egg, which are halal, but it can also come from animal tissue. If the plant or egg source is named, it is not flagged.',
      advice:
        'Prefer products that name soy, sunflower or egg lecithin; otherwise ask the manufacturer.',
      foundIn: 'Chocolate, biscuits, bread, margarine and instant mixes.'
    },
    {
      id: 'stearates',
      name: 'Stearic acid & stearates (E570, E572)',
      code: 'E570 · E572',
      level: 'check',
      group: 'Emulsifiers & fats',
      aliases: ['E570', 'E572', 'stearic acid', 'magnesium stearate', 'calcium stearate', 'sodium stearate', 'stearate', 'acide stéarique', 'Stearinsäure', 'ácido esteárico', 'acido stearico', 'ácido esteárico', 'стеариновая кислота', 'стеарат магния', '硬脂酸', '硬脂酸镁', 'ステアリン酸', '스테아르산', 'stearik asit'],
      patterns: [
        '\\bstearic acid\\b',
        '\\bstearates?\\b',
        '\\bstearat\\w*\\b',
        '\\bestearat\\w*\\b',
        '\\bstearynian\\w*\\b',
        '\\bстеаринов\\w* кислот\\w*\\b',
        '\\bстеарат\\w*\\b',
        '\\bстеаринова\\w* кислот\\w*\\b',
        '\\bacid(?:e|o) (?:stearique|estearico|stearico)\\b',
        '\\basam stearat\\b',
        '\\bstearik asit\\b',
        '\\be ?57[02]\\b',
        'حمض الستيريك|حمض الاستيريك|ستيرات|ستيارات',
        '硬脂酸|硬脂酸镁|硬脂酸钙|硬脂酸镁|硬脂酸锌',
        'ステアリン酸|ステアリン酸マグネシウム|ステアリン酸カルシウム',
        '스테아르산|스테아르산마그네슘|스테아린산',
        '\\bmagnesiumstearat\\w*\\b',
        '\\bcalciumstearat\\w*\\b'
      ],
      allowContext: PLANT_CONTEXT,
      reason:
        'Stearic acid and stearates (E570, E572) are fatty substances used as emulsifiers and flow agents. They may be plant-derived or animal-derived (including from pork); the source is often unstated.',
      advice:
        'Look for “vegetable” or “plant-based”, or a trusted halal certificate.',
      foundIn: 'Chewing gum, chocolate, baked goods, seasonings and supplement tablets.'
    },
    {
      id: 'polysorbates',
      name: 'Polysorbates (E432–E436)',
      code: 'E432–E436',
      level: 'check',
      group: 'Emulsifiers & fats',
      aliases: ['E432', 'E433', 'E434', 'E435', 'E436', 'polysorbate 20', 'polysorbate 40', 'polysorbate 60', 'polysorbate 65', 'polysorbate 80', 'polyoxyethylene sorbitan', 'Polysorbat', 'polisorbato', 'полисорбат', 'بوليسوربات', '聚山梨酯', 'ポリソルベート', '폴리소르베이트'],
      patterns: [
        '\\bpolysorbates?\\b',
        '\\bpolysorbate ?\\d{0,2}\\b',
        '\\bpolysorbat\\w*\\b',
        '\\bpolisorbat\\w*\\b',
        '\\bpolysorbato\\w*\\b',
        '\\bpolysorbat\\w*\\b',
        '\\bpolyoxyethylene sorbitan\\b',
        '\\bполисорбат\\w*\\b',
        '\\be ?43[2-6]\\b',
        'بوليسوربات|بولي سوربات|بوليسوربيت',
        '聚山梨酯|聚山梨醇酯',
        'ポリソルベート',
        '폴리소르베이트',
        '\\bpolisorbat\\w*\\b'
      ],
      allowContext: PLANT_CONTEXT,
      reason:
        'Polysorbates (E432–E436) are emulsifiers made from sorbitan and fatty acids such as stearic acid. Those fatty acids can be plant- or animal-derived.',
      advice:
        'Look for “vegetable” or “plant-based” or a trusted halal certificate; otherwise ask the manufacturer.',
      foundIn: 'Ice cream, whipped toppings, sauces, soups, cakes and some drinks.'
    },
    {
      id: 'sorbitan_esters',
      name: 'Sorbitan esters / Spans (E491–E495)',
      code: 'E491–E495',
      level: 'check',
      group: 'Emulsifiers & fats',
      aliases: ['E491', 'E492', 'E493', 'E494', 'E495', 'sorbitan monostearate', 'sorbitan monolaurate', 'sorbitan monooleate', 'sorbitan monopalmitate', 'Span 20', 'Span 40', 'Span 60', 'Span 80', 'sorbitan', 'sorbitane', 'сорбитан', 'سوربيتان', '山梨醇酐', 'ソルビタン', '소르비탄'],
      patterns: [
        '\\bsorbitan\\w*\\b',
        '\\be ?49[1-5]\\b',
        '\\bсорбитан\\w*\\b',
        'سوربيتان|سوربيتان',
        '山梨醇酐|山梨糖醇酐|司盘',
        'ソルビタン',
        '소르비탄'
      ],
      allowContext: PLANT_CONTEXT,
      reason:
        'Sorbitan esters (E491–E495) are emulsifiers made with fatty acids such as stearic acid, which can be plant- or animal-derived.',
      advice:
        'Look for “vegetable” or “plant-based” or a trusted halal certificate; otherwise ask the manufacturer.',
      foundIn: 'Chocolate, creams, cakes, shortenings and some beverages.'
    },
    {
      id: 'stearoyl_lactylates',
      name: 'Stearoyl lactylates (E481–E482)',
      code: 'E481–E482',
      level: 'check',
      group: 'Emulsifiers & fats',
      aliases: ['E481', 'E482', 'sodium stearoyl lactylate', 'calcium stearoyl lactylate', 'stearoyl lactylate', 'SSL', 'CSL', 'stéaroyl lactylate', 'stearoyllactylat', 'estearoil lactilato', 'стеароиллактилат', 'ستيرويل لاكتيلات', '硬脂酰乳酸钠', 'ステアロイル乳酸塩', '스테아로일락틸레이트'],
      patterns: [
        '\\bstearoyl ?lactylates?\\b',
        '\\bstearoyllactylat\\w*\\b',
        '\\bestearoil ?lactilat\\w*\\b',
        '\\bстеароиллактилат\\w*\\b',
        '\\be ?48[12]\\b',
        'ستيرويل لاكتيلات|ستيارويل لاكتيلات',
        '硬脂酰乳酸钠|硬脂酰乳酸钙|硬脂醯乳酸鈉|硬脂醯乳酸鈣|硬脂酰乳酸',
        'ステアロイル乳酸',
        '스테아로일락틸레이트|스테아로일 젖산'
      ],
      allowContext: PLANT_CONTEXT,
      reason:
        'Stearoyl lactylates (E481–E482) are dough conditioners and emulsifiers made from stearic acid and lactic acid. The stearic acid can be plant- or animal-derived.',
      advice:
        'Look for “vegetable” or “plant-based” or a trusted halal certificate; otherwise ask the manufacturer.',
      foundIn: 'Bread, buns, tortillas, cakes and instant mixes.'
    },
    {
      id: 'meat_unverified',
      name: 'Meat, poultry & stocks (slaughter not shown)',
      code: '',
      level: 'check',
      group: 'Meat & animal derivatives',
      skipIfHalalClaim: true,
      aliases: ['chicken', 'beef', 'lamb', 'mutton', 'veal', 'turkey', 'duck', 'poultry', 'meat', 'broth', 'stock', 'bouillon', 'gelatin-free meat', 'poulet', 'boeuf', 'Huhn', 'Rindfleisch', 'pollo', 'carne', 'manzo', 'frango', 'kip', 'kurczak', 'курица', 'говядина', 'دجاج', 'لحم', '鸡肉', '牛肉', '鶏肉', '牛肉', '닭고기', '소고기', 'tavuk', 'daging', 'ayam', 'মুরগির মাংস', 'গরুর মাংস', 'খাসির মাংস', 'মেষের মাংস', 'মাংস'],
      patterns: [
        // English
        '\\bchickens?\\b',
        '\\bbeef\\b',
        '\\bveal\\b',
        '\\blamb\\b',
        '\\bmutton\\b',
        '\\bchevon\\b',
        '\\bturkey\\b',
        '\\bduck\\b',
        '\\bducklings?\\b',
        '\\bpoultry\\b',
        '\\bmeats?\\b',
        '\\bmeatballs?\\b',
        '\\bsausages?\\b',
        '\\bbroth\\b',
        '\\bbroths\\b',
        '\\bstock\\b',
        '\\bbouillon\\b',
        '\\bconsomme\\b',
        '\\bfoie gras\\b',
        // French
        '\\bboeuf\\b',
        '\\bveau\\b',
        '\\bagneau\\b',
        '\\bmouton\\b',
        '\\bvolaille\\b',
        '\\bpoulet\\b',
        '\\bcanard\\b',
        '\\bdinde\\b',
        '\\bviande\\b',
        '\\bbouillon\\b',
        '\\bconsomme\\b',
        '\\bfoie gras\\b',
        // German
        '\\brind(?:er|s)?fleisch\\b',
        '\\bkalbfleisch\\b',
        '\\blammfleisch\\b',
        '\\bhuhnerfleisch\\b',
        '\\bhahnchenfleisch\\b',
        '\\bputenfleisch\\b',
        '\\btruthahnfleisch\\b',
        '\\benten\\w*\\b',
        '\\bgeflugel\\w*\\b',
        '\\bfleisch\\b',
        // Spanish
        '\\bpollo\\b',
        '\\bcarne\\b',
        '\\bternera\\b',
        '\\bcordero\\b',
        '\\bpavo\\b',
        '\\bpato\\b',
        '\\bcaldo\\b',
        '\\bconsome\\b',
        '\\bembutidos?\\b',
        // Italian
        '\\bmanzo\\b',
        '\\bvitello\\b',
        '\\bagnello\\b',
        '\\btacchino\\b',
        '\\banatra\\b',
        '\\bcame\\b',
        '\\bbrodo\\b',
        '\\bsalame\\b',
        // Portuguese
        '\\bfrango\\b',
        '\\bvitela\\b',
        '\\bperu\\b',
        '\\bcaldo\\b',
        '\\bcarne\\b',
        // Dutch
        '\\bkip\\w*\\b',
        '\\brundvlees\\b',
        '\\bkalfsvlees\\b',
        '\\blamsvlees\\b',
        '\\bkalkoen\\w*\\b',
        '\\beenden\\w*\\b',
        '\\bgevogelte\\b',
        '\\bvlees\\b',
        '\\bbouillon\\b',
        // Polish
        '\\bkurczak\\w*\\b',
        '\\bwolowin\\w*\\b',
        '\\bcielecin\\w*\\b',
        '\\bjagniecin\\w*\\b',
        '\\bindyk\\w*\\b',
        '\\bkaczk\\w*\\b',
        '\\brosol\\w*\\b',
        '\\bwywar\\w*\\b',
        // Russian / Ukrainian
        '\\bкуриц\\w*\\b',
        '\\bкурин\\w*\\b',
        '\\bговядин\\w*\\b',
        '\\bтелятин\\w*\\b',
        '\\bбаранин\\w*\\b',
        '\\bиндейк\\w*\\b',
        '\\bбульон\\w*\\b',
        '\\bмяс\\w*\\b',
        // Arabic
        'دجاج',
        'لحم بقر|بقري',
        'لحم غنم|لحم ضأن|ضأن|خروف',
        'لحم',
        'مرق',
        'ديك رومي|ديك هندي|حبش',
        'لحم البط',
        // Turkish
        '\\btavuk\\w*\\b',
        '\\bsigir\\w*\\b',
        '\\bdana\\b',
        '\\bkuzu\\b',
        '\\bkoyun\\b',
        '\\bhindi\\b',
        '\\bordek\\w*\\b',
        '\\bet\\b',
        '\\bet suyu\\b',
        '\\bcorba\\b',
        // Indonesian / Malay
        '\\bayam\\b',
        '\\bsapi\\b',
        '\\bkambing\\b',
        '\\bbebek\\b',
        '\\bkalkun\\b',
        '\\bdaging\\b',
        '\\bkaldu\\b',
        // Chinese
        '鸡肉|雞肉|鸡胸|雞胸|鸡汤|雞湯|鸡精|雞精|鸡粉|雞粉|鸡油|雞油',
        '牛肉|牛骨|牛脂',
        '羊肉|羊油|羊骨',
        '鸭肉|鴨肉|鸭油|鴨油',
        '火鸡肉|火雞肉|火鸡',
        '肉汤|肉湯|肉汁|肉松|肉鬆|肉丸|肉干|肉乾|肉排|肉酱|肉醬|肉肠|肉腸|肉骨',
        '高汤|高湯|上汤|上湯|浓汤宝|濃湯寶',
        '水解动物蛋白|水解動物蛋白|动物蛋白|動物蛋白',
        // Japanese
        '鶏肉|チキン|牛肉|ビーフ|羊肉|ラム肉|マトン|七面鳥|ターキー|鴨肉|アヒル|鶏ガラ|チキンブイヨン|ビーフブイヨン|コンソメ|ミート',
        // Korean
        '닭고기|치킨|소고기|쇠고기|비프|양고기|램|칠면조|오리고기|육수|미트',
        // Bengali
        '\\bমুরগি\\w*\\b',
        '\\bমুরগীর\\w*\\b',
        '\\bচিকেন\\w*\\b',
        '\\bগরুর মাংস\\w*\\b',
        '\\bগোমাংস\\w*\\b',
        '\\bগরুর চর্বি\\w*\\b',
        '\\bখাসির মাংস\\w*\\b',
        '\\bছাগলের মাংস\\w*\\b',
        '\\bভেড়ার মাংস\\w*\\b',
        '\\bমেষের মাংস\\w*\\b',
        '\\bমাংস\\w*\\b'
      ],
      allowContext: MEAT_PLANT_CONTEXT,
      exceptions: [
        '\\b(?:chicken|duck|quail|goose|turkey|hen) eggs?\\b',
        '\\blambs? lettuce\\b',
        '\\bgraham\\b',
        '\\bvegetable stock\\b',
        '\\bvegetable broth\\b',
        '\\bmushroom stock\\b',
        '\\bmushroom broth\\b',
        '\\bchicken of the woods\\b',
        '\\bbeefsteak\\w*\\b',
        '\\bcarne de tomate\\b',
        '\\bcarne de soja\\b',
        '\\bcarne vegetal\\b',
        '\\bcarne de coco\\b',
        '\\bpate de tomate\\b',
        '\\bমুরগি\\w* ডিম\\w*\\b',
        '\\bহাঁস\\w* ডিম\\w*\\b'
      ],
      reason:
        'Meat, poultry and meat stocks are only halal when the animal was slaughtered correctly and the product is certified. An ingredient list alone cannot confirm zabiha slaughter.',
      advice:
        'Look for a trusted halal certificate covering meat and poultry, or choose a certified plant-based alternative.',
      foundIn: 'Ready meals, soups, sauces, stocks, sausages, burgers, deli slices and snacks with meat powder.'
    },
    {
      id: 'ambiguous_pork_cuts',
      name: 'Bacon, ham & deli meats',
      code: '',
      level: 'check',
      group: 'Meat & animal derivatives',
      skipIfHalalClaim: true,
      aliases: ['bacon', 'ham', 'prosciutto', 'jambon', 'jamon', 'Schinken', 'Speck', 'pepperoni', 'salami', 'chorizo', 'bratwurst', 'hot dog', 'frankfurter', 'mortadella', 'lardons', 'gammon', 'salame', 'parma ham', 'bacon de pavo', 'bacon de pollo'],
      patterns: [
        '\\bbacons?\\b',
        '\\bhams?\\b',
        '\\bprosciutto\\b',
        '\\bjamon\\b',
        '\\bjambon\\b',
        '\\bschinken\\b',
        '\\bspeck\\b',
        '\\bpepperoni\\b',
        '\\bsalami\\b',
        '\\bchorizo\\b',
        '\\bbratwurst\\b',
        '\\bhot ?dogs?\\b',
        '\\bfrankfurters?\\b',
        '\\bmortadella\\b',
        '\\blardons\\b',
        '\\bgammon\\b',
        '\\bsalame\\b',
        '\\bparma ham\\b',
        '\\bparmaham\\b',
        '\\bwiener\\b',
        '\\bwieners\\b',
        '\\bcervelat\\b',
        '\\blandjager\\b',
        '\\bbratwurstchen\\b'
      ],
      allowContext:
        '\\b(?:beef|turkey|chicken|lamb|veal|duck|goose|pork|porcine|pig|boeuf|veau|agneau|dinde|' +
        'poulet|canard|porc|beef bacon|turkey bacon|chicken bacon|beef ham|turkey ham|' +
        'vegan|vegetarian|plant|plant based|plantbased|veggie|soy|soya|tofu|seitan|tempeh|' +
        'mushroom|coconut|egg|eggs|halal|helal|' +
        'vegetal\\w*|vegetarien\\w*|vegetarienne|pflanzlich\\w*|vegetarisch\\w*|plantaardig\\w*|' +
        'de origen vegetal|di origine vegetale|de origem vegetal|' +
        'без мяса|растительн\\w*|вегетарианск\\w*)\\b|' +
        'حلال|نباتي|نباتية|دجاج|لحم بقر|لحم غنم|ديك رومي|بط|' +
        '清真|植物|素食|纯素|鸡肉|雞肉|牛肉|羊肉|火鸡|火雞|鸭肉|鴨肉|' +
        'ハラール|植物性|ベジタリアン|鶏肉|牛肉|羊肉|七面鳥|' +
        '할랄|식물성|채식|닭고기|소고기|양고기|칠면조|' +
        'helal|bitkisel|vejetaryen|vegetarian|tavuk|sigir|kuzu|hindi|' +
        'halal|nabati|vegetarian|ayam|sapi|kambing|kalkun'
      ,
      reason:
        'Bacon, ham, salami and many deli meats are normally made from pork. If the label names beef, chicken or turkey, those meats still need halal slaughter and certification.',
      advice:
        'Avoid pork versions; for beef or turkey versions, look for a trusted halal certificate.',
      foundIn: 'Pizza toppings, sandwiches, pasta dishes, salads, ready meals and party snacks.'
    },
    {
      id: 'animal_fats',
      name: 'Animal fats, tallow & shortening',
      code: '',
      level: 'check',
      group: 'Emulsifiers & fats',
      aliases: ['animal fat', 'tallow', 'suet', 'shortening', 'vegetable shortening', 'beef fat', 'lamb fat', 'chicken fat', 'duck fat', 'goose fat', 'graisse animale', 'Tierfett', 'grasa animal', 'grassi animali', 'gordura animal', 'dierlijk vet', 'tłuszcz zwierzęcy', 'животный жир', 'دهن حيواني', '动物脂肪', '動物性油脂', '動物油脂', '动物油', '牛脂', 'ヘット', '동물성 지방', 'hayvansal yağ', 'lemak hewani', 'চর্বি', 'উদ্ভিজ্জ চর্বি'],
      patterns: [
        '\\banimal fats?\\b',
        '\\banimal shortening\\b',
        '\\btallow\\w*\\b',
        '\\bsuet\\b',
        '\\bbeef fat\\b',
        '\\blamb fat\\b',
        '\\bmutton fat\\b',
        '\\bgoose fat\\b',
        '\\bduck fat\\b',
        '\\bchicken fat\\b',
        '\\bshortening\\b',
        '\\bschmalz\\b',
        '\\b\\w*schmalz\\b',
        '\\bচর্বি\\b',
        '\\bgraisse (?:animale|de boeuf|de veau|d agneau|de mouton|de volaille|de poulet|de canard|d oie)\\b',
        '\\bgrasa (?:animal|de res|de ternera|de cordero|de pollo|de pavo|de pato|de oca)\\b',
        '\\bgrass[oi] (?:animale|di manzo|di vitello|di agnello|di pollo|di anatra|di oca)\\b',
        '\\bgordura (?:animal|de vaca|de boi|de vitela|de cordeiro|de frango|de peru|de pato|de ganso)\\b',
        '\\bdierlijk vet\\b',
        '\\bdierlijke vetten\\b',
        '\\btluszcz zwierzecy\\b',
        '\\bживотн\\w* жир\\w*\\b',
        '\\bговяжий жир\\b',
        '\\bбараний жир\\b',
        '\\bкуриный жир\\b',
        '\\bгусиный жир\\b',
        '\\bутиный жир\\b',
        '\\bтоплений жир\\b',
        '\\bhayvansal yag\\w*\\b',
        '\\blemak hewani\\b',
        '\\bminyak hewani\\b',
        'دهن حيواني|شحم حيواني|دهن بقري|دهن غنمي|دهن الدجاج|دهن البط',
        '动物脂肪|動物脂肪|动物油|動物油|牛脂|羊脂|猪油|豬油|牛油|鸡油|雞油|鸭油|鴨油|鹅油|鵝油|起酥油',
        'ヘット|動物性油脂|動物油脂|牛脂|ラード|ショートニング',
        '동물성 지방|동물성 유지|우지|라드|쇼트닝'
      ],
      allowContext: PLANT_CONTEXT,
      exceptions: ['牛油果'],
      reason:
        'Shortening, tallow and animal fats may come from beef, lamb, poultry or pigs. They are only halal if from properly slaughtered animals, while vegetable shortening is fine. The label should name the source.',
      advice:
        'Choose products that say vegetable shortening/oil or carry a trusted halal certificate.',
      foundIn: 'Pastries, biscuits, cakes, frying fats, instant noodles and some snacks.'
    },
    {
      id: 'collagen',
      name: 'Collagen (animal source)',
      code: '',
      level: 'check',
      group: 'Gelling agents & proteins',
      aliases: ['collagen', 'collagen peptides', 'hydrolyzed collagen', 'collagène', 'Kollagen', 'colágeno', 'collagene', 'colagénio', 'colageno', 'kolagen', 'коллаген', 'كولاجين', '胶原蛋白', 'コラーゲン', '콜라겐', 'kolajen'],
      patterns: [
        '\\bcollagen\\w*\\b',
        '\\bcollagene\\b',
        '\\bcolageno\\b',
        '\\bcolagenio\\b',
        '\\bkollagen\\w*\\b',
        '\\bkolagen\\w*\\b',
        '\\bkolajen\\w*\\b',
        '\\bколлаген\\w*\\b',
        '\\bколаген\\w*\\b',
        'كولاجين|كوللاجين|كولاجين',
        '胶原蛋白|膠原蛋白|胶原|膠原',
        'コラーゲン',
        '콜라겐'
      ],
      allowContext:
        '\\b(?:marine|fish|sea|vegetable|plant|vegan|vegetarian|fungal|microbial|algae|algal|' +
        'fisch|meeres|poisson|marin|marina|marino|marinha|vegetal|vegetale|vegetarien|' +
        'pflanzlich\\w*|plantaardig\\w*|vegetarisch\\w*|halal|helal|' +
        'de origen vegetal|di origine vegetale|de origem vegetal|' +
        'рыбн\\w*|морск\\w*|растительн\\w*)\\b|' +
        'حلال|سمك|بحري|نباتي|نباتية|' +
        '清真|鱼|魚|海洋|植物|素食|ハラール|魚|海洋|植物性|할랄|생선|해양|식물성|' +
        'deniz|balik|bitkisel|helal|ikan|nabati|halal|vegetarian',
      reason:
        'Collagen is usually extracted from animal skin, bones or connective tissue (often bovine or porcine). Marine collagen is different; the source should be stated.',
      advice:
        'Look for marine collagen or a trusted halal certificate; otherwise ask the manufacturer.',
      foundIn: 'Protein powders, gummy supplements, marshmallows, sausages and “beauty” drinks.'
    },
    {
      id: 'bone_phosphate',
      name: 'Bone phosphate (E542)',
      code: 'E542',
      level: 'check',
      group: 'Minerals & anticaking agents',
      aliases: ['E542', 'bone phosphate', 'edible bone phosphate', 'phosphate osseux', "phosphate d'os", 'Knochenphosphat', 'fosfato de hueso', 'fosfato óseo', 'fosfato di ossa', 'fosfato de ossos', 'fosforan kostny', 'костный фосфат', 'فوسفات العظام', '骨磷酸盐', 'リン酸骨', '골인산', 'kemik fosfatı'],
      patterns: [
        '\\bbone phosphate\\b',
        '\\bedible bone phosphate\\b',
        '\\bphosphate (?:osseux|dos|de os)\\b',
        '\\bknochenphosphat\\w*\\b',
        '\\bfosfato (?:de hueso|oseo|de ossos|osseo)\\b',
        '\\bfosfato (?:di ossa|osseo)\\b',
        '\\bfosforan\\w* kostn\\w*\\b',
        '\\bкостн\\w* фосфат\\w*\\b',
        '\\bkemik fosfati\\b',
        '\\be ?542\\b',
        'فوسفات العظام|فوسفات عظمي|فوسفات العظم',
        '骨磷酸盐|骨磷酸鈣|骨磷酸钙',
        'リン酸骨|骨リン酸',
        '골인산|뼈 인산'
      ],
      reason:
        'Edible bone phosphate (E542) is made from animal bones, most often cattle. It is only halal if the bones come from properly slaughtered animals; the source is usually not stated.',
      advice:
        'Avoid unless the manufacturer confirms a halal source; mineral phosphates are common alternatives.',
      foundIn: 'Some powdered foods, anticaking blends, supplements and processed meat products.'
    },
    {
      id: 'inosinates',
      name: 'Disodium inosinate / guanylate (E627, E631, E635)',
      code: 'E627 · E631 · E635',
      level: 'check',
      group: 'Flavour enhancers',
      aliases: ['E627', 'E631', 'E635', 'disodium inosinate', 'disodium guanylate', 'disodium ribonucleotides', 'inosinate', 'guanylate', 'inosinato', 'guanylat', 'inosynian', 'инозинат', 'гуанилат', 'إينوزينات', '肌苷酸', '鸟苷酸', 'イノシン酸', 'グアニル酸', '이노신산', '구아닐산'],
      patterns: [
        '\\bdisodium (?:5 )?inosinate\\b',
        '\\bdisodium (?:5 )?guanylate\\b',
        '\\bdisodium (?:5 )?ribonucleotides?\\b',
        '\\b(?:5 )?ribonucleotides?\\b',
        '\\binosinates?\\b',
        '\\bguanylates?\\b',
        '\\binosinat\\w*\\b',
        '\\bguanylat\\w*\\b',
        '\\bguanilat\\w*\\b',
        '\\binosynian\\w*\\b',
        '\\bguanylan\\w*\\b',
        '\\bинозинат\\w*\\b',
        '\\bгуанилат\\w*\\b',
        '\\bиносонат\\w*\\b',
        '\\be ?627\\b',
        '\\be ?63[15]\\b',
        'إينوزينات|اينوزينات|غوانيلات|جوانيلات|ريبونوكليوتيدات',
        '肌苷酸|鸟苷酸|鳥苷酸|呈味核苷酸|核苷酸',
        'イノシン酸|グアニル酸|リボヌクレオチド',
        '이노신산|구아닐산|리보뉴클레오티드',
        '\\bdisodyum inosinat\\b',
        '\\bdisodyum guanilat\\b',
        '\\bdisodium inosinat\\b',
        '\\bdisodium guanilat\\b'
      ],
      allowContext: FERMENTATION_CONTEXT,
      reason:
        'Disodium inosinate and guanylate (E631, E635) and related flavour enhancers can be made from meat or fish extracts, or by fermentation. The label usually does not show which.',
      advice:
        'Look for “fermentation-derived” or “yeast-derived” or a trusted halal certificate; otherwise ask the manufacturer.',
      foundIn: 'Instant noodles, crisps, stock cubes, savoury snacks, sauces and ready meals.'
    }
  ];

  RULES.forEach(function (rule) {
    if (!rule.exceptions) rule.exceptions = [];
  });

  const CERTIFIERS = [
    {
      name: 'IFANCA',
      fullName: 'Islamic Food and Nutrition Council of America',
      region: 'United States & Canada',
      note: 'Widely recognised North American halal certifier; its Crescent-M mark is common on packaged foods and supplements. Listed as a recognised foreign body by Malaysia’s JAKIM.'
    },
    {
      name: 'AHF',
      fullName: 'American Halal Foundation',
      region: 'United States',
      note: 'US-based certifier recognised by JAKIM. Look for the AHF halal mark and verify the certificate scope.'
    },
    {
      name: 'HFA',
      fullName: 'Halal Food Authority',
      region: 'United Kingdom',
      note: 'One of the UK’s best-known certifiers and recognised by JAKIM. Standards on stunning and other issues differ from other UK bodies, so check what your local community accepts.'
    },
    {
      name: 'HMC',
      fullName: 'Halal Monitoring Committee',
      region: 'United Kingdom',
      note: 'UK-based certifier with a strong focus on zabiha standards; acceptance varies by community. Confirm the specific product and standard.'
    },
    {
      name: 'JAKIM',
      fullName: 'Department of Islamic Development Malaysia',
      region: 'Malaysia / global reference',
      note: 'Issues Malaysia’s halal certification and publishes a directory of recognised foreign halal certification bodies. Its list is a useful cross-check, not a universal ruling.'
    },
    {
      name: 'BPJPH / MUI',
      fullName: 'Halal Product Assurance Agency / Indonesian Ulema Council',
      region: 'Indonesia',
      note: 'Indonesia’s official halal certification system (BPJPH) works with fatwa from MUI. The Indonesian halal logo is widely seen across ASEAN.'
    },
    {
      name: 'UAE halal system',
      fullName: 'Ministry of Industry & Advanced Technology (formerly ESMA)',
      region: 'United Arab Emirates / GCC',
      note: 'The UAE runs a national halal scheme and recognises approved foreign certifiers. The UAE halal mark is common on products exported to the Gulf.'
    }
  ];

  const SOURCES = [
    {
      id: 'ifanca-guide',
      title: 'IFANCA — Halal Shopper’s Guide to Ingredients',
      publisher: 'Islamic Food and Nutrition Council of America',
      url: 'https://ifanca.org/resources/halal-shoppers-guide-to-ingredients',
      note: 'Ingredient examples classed as haram or “investigate further” (mashbooh), including gelatin, mono- and diglycerides, carmine, alcohol, enzymes, whey and stearates.'
    },
    {
      id: 'ifanca-mdg',
      title: 'IFANCA — Are mono- and diglycerides halal?',
      publisher: 'IFANCA',
      url: 'https://ifanca.org/faqs/are-mono-and-diglycerides-halal',
      note: 'Explains that mono- and diglycerides are halal when vegetable-derived and questionable when animal-derived unless certified.'
    },
    {
      id: 'ifanca-dairy',
      title: 'IFANCA — Halal Dairy Ingredients',
      publisher: 'IFANCA',
      url: 'https://ifanca.org/resources/halal-dairy-ingredients-now-available-for-muslim-food',
      note: 'Explains whey, rennet and enzyme concerns in cheese-making and notes that most US whey uses microbial rennet.'
    },
    {
      id: 'off-api',
      title: 'Open Food Facts — API documentation',
      publisher: 'Open Food Facts',
      url: 'https://openfoodfacts.github.io/openfoodfacts-server/api/',
      note: 'Open, keyless product API used for barcode lookups. Always send a custom User-Agent and respect rate limits.'
    },
    {
      id: 'off-terms',
      title: 'Open Food Facts — Terms of use',
      publisher: 'Open Food Facts',
      url: 'https://world.openfoodfacts.org/terms-of-use',
      note: 'Open Food Facts data is available under the Open Database License (ODbL); individual contents under Database Contents License.'
    },
    {
      id: 'jakim',
      title: 'Halal Malaysia Official Portal (JAKIM)',
      publisher: 'Department of Islamic Development Malaysia',
      url: 'https://www.halal.gov.my/',
      note: 'Official Malaysian halal portal, including recognised foreign halal certification bodies.'
    },
    {
      id: 'hfa',
      title: 'Halal Food Authority (HFA)',
      publisher: 'Halal Food Authority, UK',
      url: 'https://www.halalfoodauthority.com/',
      note: 'UK halal certifier. Accepted by many UK retailers and listed as a recognised foreign body by JAKIM.'
    },
    {
      id: 'ahf',
      title: 'American Halal Foundation (AHF)',
      publisher: 'American Halal Foundation',
      url: 'https://americanhalalfoundation.org/',
      note: 'US halal certifier recognised by JAKIM.'
    },
    {
      id: 'bpjph',
      title: 'BPJPH — Badan Penyelenggara Jaminan Produk Halal',
      publisher: 'Ministry of Religious Affairs, Indonesia',
      url: 'https://bpjph.halal.go.id/',
      note: 'Indonesia’s official halal product assurance agency.'
    },
    {
      id: 'quran-halal-tayyib',
      title: 'Qur’an 2:168 — eat what is lawful and good',
      publisher: 'Quran.com',
      url: 'https://quran.com/2/168',
      note: 'The primary text behind the halal-and-tayyib framing: what is permitted must also be good and wholesome.'
    },
    {
      id: 'quran-pork',
      title: 'Qur’an 2:173, 5:3, 6:145, 16:115 — prohibition of pork and blood',
      publisher: 'Quran.com',
      url: 'https://quran.com/2/173',
      note: 'Primary religious text cited for the explicit prohibitions.'
    },
    {
      id: 'quran-intoxicants',
      title: 'Qur’an 5:90 — prohibition of intoxicants',
      publisher: 'Quran.com',
      url: 'https://quran.com/5/90',
      note: 'Primary religious text cited for the explicit prohibition of wine and intoxicants.'
    }
  ];

  return {
    META: META,
    RULES: RULES,
    CERTIFIERS: CERTIFIERS,
    SOURCES: SOURCES
  };
});
