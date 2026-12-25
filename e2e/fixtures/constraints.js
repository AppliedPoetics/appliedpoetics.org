import { SHARED_SOURCE_TEXT } from "./sharedText.js";

export const GENERATED_RGB_IMAGE = "{{generated:rgb-grid}}";

function defineFixture({ id, endpoint, params = {}, expectedParams = params, live }) {
  return {
    id,
    endpoint,
    params,
    expectedParams,
    mockResult: `Mock result for ${id}: the rule keeps what chance returns.`,
    live,
  };
}

export const CONSTRAINT_FIXTURES = {
  lipogram: defineFixture({
    id: "lipogram",
    endpoint: "oulipean/lipogram",
    params: { letters: "e" },
    live: { oracle: "words-excluding-letter", letter: "e" },
  }),
  univocalism: defineFixture({
    id: "univocalism",
    endpoint: "oulipean/univocalism",
    params: { letters: "i" },
    live: {
      oracle: "exact",
      expected: "  a text to chance,  the    ,   read what changes. \nA rule removes a letter; another rule restores  .\nThe text turns, and each turn makes a strange shape.\nRed   crosses the page; blue clouds gather above  .\nA green coat hangs   a     and a dark dress.\n  art   almost by  , then     form.\n  words  : text, rule, chance, letter, poem, change.\nWhat   the  ? What becomes the poem?",
    },
  }),
  tautogram: defineFixture({
    id: "tautogram",
    endpoint: "oulipean/tautogram",
    params: { letters: "s" },
    live: {
      oracle: "exact",
      expected: "said, changes.\"\nremoves restores\nturns, makes strange shape.\ncrosses clouds\nhangs beside silk shirt dress.\nSilent begins almost finds its\nSix words\nsurvives constraint? becomes",
    },
  }),
  snowball: defineFixture({
    id: "snowball",
    endpoint: "oulipean/snowball",
    params: { order: "asc" },
    live: { oracle: "sorted-word-lengths", order: "asc" },
  }),
  homoconsonantism: defineFixture({
    id: "homoconsonantism",
    endpoint: "oulipean/homoconsonantism",
    live: { oracle: "exact", expected: "\n\n\n\n\nby\n\n" },
  }),
  "beau-presente": defineFixture({
    id: "beau-presente",
    endpoint: "oulipean/beau_presente",
    params: { letters: "aeiou" },
    live: { oracle: "words-containing-letters", letters: "aeiou" },
  }),
  "belle-absente": defineFixture({
    id: "belle-absente",
    endpoint: "oulipean/belle_absente",
    params: { letters: "e" },
    live: { oracle: "words-excluding-letters", letters: "e" },
  }),
  fibonacci: defineFixture({
    id: "fibonacci",
    endpoint: "oulipean/fibonacci",
    live: { oracle: "fibonacci-word-positions" },
  }),
  prisoner: defineFixture({
    id: "prisoner",
    endpoint: "oulipean/prisoner",
    live: { oracle: "no-descender-words" },
  }),
  anagram: defineFixture({
    id: "anagram",
    endpoint: "syntax/anagram",
    live: { oracle: "word-letter-multisets" },
  }),
  concordance: defineFixture({
    id: "concordance",
    endpoint: "syntax/concordance",
    params: { word: "rule", context: "2" },
    expectedParams: { word: "rule", context: 2 },
    live: { oracle: "concordance", word: "rule", context: 2 },
  }),
  abcquence: defineFixture({
    id: "abcquence",
    endpoint: "syntax/abcquence",
    live: { oracle: "alphabetical-word-letters" },
  }),
  hexwords: defineFixture({
    id: "hexwords",
    endpoint: "syntax/hexwords",
    live: { oracle: "hexwords" },
  }),
  alternator: defineFixture({
    id: "alternator",
    endpoint: "syntax/alternator",
    live: { oracle: "alternating-letter-words" },
  }),
  "chain-reaction": defineFixture({
    id: "chain-reaction",
    endpoint: "syntax/chain_reaction",
    live: { oracle: "linked-word-chain" },
  }),
  abecedarian: defineFixture({
    id: "abecedarian",
    endpoint: "syntax/abecedarian",
    live: { oracle: "alphabetical-first-letters" },
  }),
  "parts-of-speech": defineFixture({
    id: "parts-of-speech",
    endpoint: "grammar/parts_of_speech",
    params: { tag: "nouns" },
    live: { oracle: "part-of-speech", tag: "nouns" },
  }),
  quotations: defineFixture({
    id: "quotations",
    endpoint: "grammar/quotations",
    live: {
      oracle: "quoted-passages",
      expected: ["Put a text to chance,", "and read what changes."],
    },
  }),
  isolator: defineFixture({
    id: "isolator",
    endpoint: "grammar/isolator",
    params: { punctuation: "?" },
    live: {
      oracle: "exact",
      punctuation: "?",
      expected: "\n\n\n\n\n\n\n",
    },
  }),
  punctuator: defineFixture({
    id: "punctuator",
    endpoint: "grammar/punctuator",
    live: { oracle: "punctuation-only" },
  }),
  "edit-distance": defineFixture({
    id: "edit-distance",
    endpoint: "algorithmic/levenshtein",
    params: { distance: "2" },
    expectedParams: { distance: 2 },
    live: { oracle: "edit-distance", maxDistance: 2 },
  }),
  "color-field": defineFixture({
    id: "color-field",
    endpoint: "algorithmic/color_field",
    params: { image: GENERATED_RGB_IMAGE, mode: "list" },
    live: {
      oracle: "color-field",
      generatedInput: GENERATED_RGB_IMAGE,
      colors: ["red", "green", "blue"],
      mode: "list",
    },
  }),
  markov: defineFixture({
    id: "markov",
    endpoint: "algorithmic/markov",
    params: { order: "3", length: "64" },
    expectedParams: { order: 3, length: 64 },
    live: { oracle: "markov-chain", order: 3, length: 64 },
  }),
  sestina: defineFixture({
    id: "sestina",
    endpoint: "formic/sestina",
    live: { oracle: "sestina-form", stanzas: 6, envoi: true },
  }),
  pantoum: defineFixture({
    id: "pantoum",
    endpoint: "formic/pantoum",
    live: { oracle: "pantoum-form", repeatedLines: true },
  }),
  triolet: defineFixture({
    id: "triolet",
    endpoint: "formic/triolet",
    live: { oracle: "triolet-form", lineCount: 8, pattern: "ABaAabAB" },
  }),
  "nth-word": defineFixture({
    id: "nth-word",
    endpoint: "numerology/nth",
    params: { n: "3" },
    expectedParams: { n: 3 },
    live: { oracle: "nth-word-selection", n: 3 },
  }),
  pithon: defineFixture({
    id: "pithon",
    endpoint: "numerology/pithon",
    live: { oracle: "pi-word-lengths" },
  }),
  "at-length": defineFixture({
    id: "at-length",
    endpoint: "numerology/length",
    params: { n: "5" },
    expectedParams: { n: 5 },
    live: { oracle: "exact-word-length", n: 5 },
  }),
  phonewords: defineFixture({
    id: "phonewords",
    endpoint: "numerology/phonewords",
    params: { phone: "1234567" },
    live: { oracle: "phone-word-mapping", phone: "1234567" },
  }),
  birthday: defineFixture({
    id: "birthday",
    endpoint: "numerology/birthday",
    params: { birthdate: "01-01-2000" },
    live: { oracle: "birthdate-word-selection", birthdate: "01-01-2000" },
  }),
  powerball: defineFixture({
    id: "powerball",
    endpoint: "pop/powerball",
    live: { oracle: "powerball-source-selection" },
  }),
  sartorializer: defineFixture({
    id: "sartorializer",
    endpoint: "pop/sartorializer",
    live: { oracle: "sentences-containing-terms", terms: ["coat", "shirt", "dress"] },
  }),
  colorizer: defineFixture({
    id: "colorizer",
    endpoint: "pop/colorizer",
    live: { oracle: "sentences-containing-terms", terms: ["red", "blue", "green"] },
  }),
  weatherizer: defineFixture({
    id: "weatherizer",
    endpoint: "pop/weatherizer",
    live: { oracle: "sentences-containing-terms", terms: ["rain", "clouds"] },
  }),
  gutenberg: defineFixture({
    id: "gutenberg",
    endpoint: "operation/gutenberg",
    params: { url: "https://www.gutenberg.org/cache/epub/4/pg4.txt" },
    live: {
      oracle: "external-document",
      source: "Project Gutenberg",
      expectedPhrase: "Gettysburg Address",
    },
  }),
  wikipedia: defineFixture({
    id: "wikipedia",
    endpoint: "operation/wikipedia",
    params: { title: "Oulipo" },
    live: { oracle: "external-document", source: "Wikipedia", expectedPhrase: "Oulipo" },
  }),
};

export function getConstraintFixture(id) {
  const fixture = CONSTRAINT_FIXTURES[id];
  if (!fixture) throw new Error(`Missing constraint fixture: ${id}`);
  return fixture;
}

export function getExpectedConstraintRequest(fixtureOrId) {
  const fixture = typeof fixtureOrId === "string"
    ? getConstraintFixture(fixtureOrId)
    : fixtureOrId;
  return { text: SHARED_SOURCE_TEXT, ...fixture.expectedParams };
}
