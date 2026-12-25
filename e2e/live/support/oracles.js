import { expect } from "@playwright/test";
import { SHARED_SOURCE_TEXT } from "../../fixtures/sharedText.js";

const words = (text) => text.match(/[\p{L}\p{N}]+/gu) || [];
const sourceTokens = SHARED_SOURCE_TEXT.split(/\s+/).filter(Boolean);
const sourceWords = words(SHARED_SOURCE_TEXT);
const sourceWordSet = new Set(sourceWords.map((word) => word.toLowerCase()));

function assertNonEmptyString(result) {
  expect(typeof result).toBe("string");
  expect(result.length).toBeGreaterThan(0);
}

function assertSourceSelection(result, minimumUnique = 1) {
  assertNonEmptyString(result);
  const selected = words(result);
  expect(selected.length).toBeGreaterThan(0);
  for (const word of selected) {
    expect(sourceWordSet.has(word.toLowerCase()), `Unexpected generated word: ${word}`).toBe(true);
  }
  expect(new Set(selected.map((word) => word.toLowerCase())).size).toBeGreaterThanOrEqual(minimumUnique);
}

function assertSnowball(result, live) {
  assertNonEmptyString(result);
  const lengths = [];
  for (const line of result.trim().split("\n")) {
    const match = line.match(/^(\S+) \[(\d+)]$/);
    expect(match, `Invalid Snowball line: ${line}`).not.toBeNull();
    expect(match[1]).toHaveLength(Number(match[2]));
    lengths.push(Number(match[2]));
  }
  const sorted = [...lengths].sort((a, b) => live.order === "asc" ? a - b : b - a);
  expect(lengths).toEqual(sorted);
  expect(lengths.length).toBeGreaterThan(20);
}

function assertAnagram(result) {
  const outputWords = words(result);
  expect(outputWords).toHaveLength(sourceWords.length);
  outputWords.forEach((word, index) => {
    const sort = (value) => [...value.toLowerCase()].sort().join("");
    expect(sort(word), `${word} is not an anagram of ${sourceWords[index]}`).toBe(sort(sourceWords[index]));
  });
}

function assertLetterFilter(result, letter) {
  assertSourceSelection(result, 3);
  for (const word of words(result)) {
    expect(word.toLowerCase().includes(letter), `${word} contains ${letter}`).toBe(false);
  }
  expect(result.toLowerCase()).not.toBe(SHARED_SOURCE_TEXT.toLowerCase());
}

function assertAlphabeticalWords(result) {
  assertSourceSelection(result, 3);
  for (const word of words(result)) {
    const letters = [...word.toLowerCase()];
    expect(letters, `${word} is not alphabetical`).toEqual([...letters].sort());
  }
  expect(result.toLowerCase()).toContain("almost");
}

function assertAlternatingWords(result) {
  assertSourceSelection(result, 3);
  const vowels = new Set([..."aeiou"]);
  for (const word of words(result)) {
    const letters = [...word.toLowerCase()];
    for (let index = 1; index < letters.length; index += 1) {
      expect(
        vowels.has(letters[index - 1]) !== vowels.has(letters[index]),
        `${word} does not alternate vowels and consonants`
      ).toBe(true);
    }
  }
}

function assertLineOrdering(result, getKey) {
  assertNonEmptyString(result);
  for (const line of result.split("\n")) {
    const lineWords = words(line);
    const keys = lineWords.map(getKey);
    expect(keys).toEqual([...keys].sort());
  }
}

function levenshtein(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const previous = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      diagonal = previous;
    }
  }
  return row[b.length];
}

function assertEditDistance(result, live) {
  assertNonEmptyString(result);
  const pairs = result.trim().split("\n").map((line) => line.split(/\s+/));
  expect(pairs.length).toBeGreaterThan(10);
  for (const pair of pairs) {
    expect(pair).toHaveLength(2);
    expect(sourceTokens).toContain(pair[0]);
    expect(sourceTokens).toContain(pair[1]);
    expect(levenshtein(pair[0].toLowerCase(), pair[1].toLowerCase())).toBeLessThanOrEqual(live.maxDistance);
  }
}

function assertMarkov(result, live) {
  expect(result).toHaveLength(live.length + live.order);
  expect(SHARED_SOURCE_TEXT).toContain(result.slice(0, live.order));
  for (let index = live.order; index < result.length; index += 1) {
    const sequence = result.slice(index - live.order, index + 1);
    expect(SHARED_SOURCE_TEXT.includes(sequence), `Invalid Markov transition: ${sequence}`).toBe(true);
  }
}

function assertSestina(result) {
  const blocks = result.trim().split(/\n\s*\n/);
  expect(blocks).toHaveLength(7);
  const stanzas = blocks.map((block) => block.split("\n").map((line) => line.trim()));
  stanzas.slice(0, 6).forEach((stanza) => expect(stanza).toHaveLength(6));
  expect(stanzas[6]).toHaveLength(3);

  const firstEndWords = stanzas[0];
  const permutation = [5, 0, 4, 1, 3, 2];
  for (let index = 1; index < 6; index += 1) {
    const previous = index === 1 ? firstEndWords : stanzas[index - 1];
    expect(stanzas[index]).toEqual(permutation.map((position) => previous[position]));
  }
}

function assertPantoum(result) {
  const blocks = result.trim().split(/\n\s*\n/);
  expect(blocks).toHaveLength(4);
  const stanzas = blocks.map((block) => block.split("\n"));
  stanzas.forEach((stanza) => expect(stanza).toHaveLength(4));
  expect(stanzas[0]).toEqual(SHARED_SOURCE_TEXT.split("\n").slice(0, 4));
  for (let index = 1; index < stanzas.length; index += 1) {
    expect(stanzas[index][0]).toBe(stanzas[index - 1][1]);
    expect(stanzas[index][2]).toBe(stanzas[index - 1][3]);
  }
}

function assertTriolet(result) {
  const lines = result.trim().split("\n");
  expect(lines).toHaveLength(8);
  expect(lines[3]).toBe(lines[0]);
  expect(lines[6]).toBe(lines[0]);
  expect(lines[7]).toBe(lines[1]);
}

function assertNthWords(result, live) {
  const expected = SHARED_SOURCE_TEXT.split("\n").map((line) =>
    line.split(/\s+/).filter(Boolean).filter((_, index) => (index + 1) % live.n === 0)
  );
  const actual = result.split("\n").map((line) => line.split(/\s+/).filter(Boolean));
  expect(actual).toEqual(expected);
}

function assertExactLengthWords(result, live) {
  assertNonEmptyString(result);
  const selected = result.split(/\s+/).filter(Boolean);
  expect(selected.length).toBeGreaterThan(3);
  selected.forEach((word) => expect(word).toHaveLength(live.n));
}

function assertSentences(result, live) {
  const expected = SHARED_SOURCE_TEXT.split("\n").filter((line) => {
    return live.terms.some((term) => {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`\\b${escaped}\\b`, "i").test(line);
    });
  });
  expect(result.split("\n").filter((line) => line.trim().length > 0)).toEqual(expected);
}

export function assertLiveResult(fixture, result) {
  const { live } = fixture;
  expect(live?.oracle, `Missing live oracle for ${fixture.id}`).toBeTruthy();

  switch (live.oracle) {
    case "exact":
      expect(result).toBe(live.expected);
      return;
    case "words-excluding-letter":
      assertLetterFilter(result, live.letter);
      return;
    case "words-starting-with":
      assertSourceSelection(result, 4);
      expect(result.toLowerCase()).toContain(live.letter);
      return;
    case "sorted-word-lengths":
      assertSnowball(result, live);
      return;
    case "consonant-skeleton":
      assertSourceSelection(result);
      return;
    case "words-containing-letters": {
      assertNonEmptyString(result);
      const allowed = new Set(live.letters.toLowerCase().split(""));
      for (const letter of result.replace(/[^\p{L}]/gu, "").toLowerCase()) {
        expect(allowed.has(letter), `Unexpected letter: ${letter}`).toBe(true);
      }
      return;
    }
    case "words-excluding-letters":
      assertLetterFilter(result, live.letters[0]);
      return;
    case "fibonacci-word-positions":
      assertSourceSelection(result, 10);
      expect(result.split("\n")).toHaveLength(8);
      return;
    case "no-descender-words":
      assertSourceSelection(result, 3);
      words(result).forEach((word) => expect(word.toLowerCase()).not.toMatch(/[gjpqy]/));
      return;
    case "word-letter-multisets":
      assertAnagram(result);
      return;
    case "concordance":
      assertNonEmptyString(result);
      expect(result).toContain(live.word);
      expect(result).toContain("changes.\" A rule removes a\nletter; another rule restores it.");
      return;
    case "alphabetical-word-letters":
      assertAlphabeticalWords(result);
      return;
    case "hexwords":
      assertNonEmptyString(result);
      words(result).forEach((word) => expect(word).toMatch(/^[0-9a-f]+$/i));
      expect(result).toMatch(/[0-9]/);
      return;
    case "alternating-letter-words":
      assertAlternatingWords(result);
      return;
    case "linked-word-chain":
      assertNonEmptyString(result);
      result.split("\n").forEach((line) => {
        const chain = words(line);
        for (let index = 1; index < chain.length; index += 1) {
          expect(chain[index - 1].at(-1).toLowerCase()).toBe(chain[index][0].toLowerCase());
        }
      });
      return;
    case "alphabetical-first-letters":
      assertLineOrdering(result, (word) => word[0].toLowerCase());
      return;
    case "part-of-speech":
      assertSourceSelection(result, 10);
      ["text", "chance", "writer", "rule", "letter"].forEach((word) => {
        expect(result.toLowerCase()).toContain(word);
      });
      expect(result.toLowerCase()).not.toContain("removes");
      return;
    case "quoted-passages":
      assertNonEmptyString(result);
      live.expected.forEach((passage) => expect(result).toContain(passage));
      expect(result).not.toContain("the writer said");
      return;
    case "punctuation-only": {
      assertNonEmptyString(result);
      const sourcePunctuation = SHARED_SOURCE_TEXT.match(/[^\p{L}\p{N}\s]/gu).join("");
      expect(result.replace(/\s/g, "")).toBe(sourcePunctuation);
      return;
    }
    case "edit-distance":
      assertEditDistance(result, live);
      return;
    case "color-field":
      expect(result).toBe("red lime blue");
      return;
    case "markov-chain":
      assertMarkov(result, live);
      return;
    case "sestina-form":
      assertSestina(result);
      return;
    case "pantoum-form":
      assertPantoum(result);
      return;
    case "triolet-form":
      assertTriolet(result);
      return;
    case "nth-word-selection":
      assertNthWords(result, live);
      return;
    case "pi-word-lengths":
      expect(result).toMatch(/^3\.14159265358979323846/);
      expect(result).toHaveLength(80);
      return;
    case "exact-word-length":
      assertExactLengthWords(result, live);
      return;
    case "phone-word-mapping":
      assertSourceSelection(result, 10);
      expect(result.length).toBeLessThan(SHARED_SOURCE_TEXT.length);
      expect(result).toContain("poem");
      return;
    case "birthdate-word-selection": {
      assertSourceSelection(result, 10);
      const outputWords = words(result).map((word) => word.toLowerCase());
      expect(outputWords.length).toBeGreaterThanOrEqual(sourceWords.length);
      expect(new Set(outputWords).size).toBeLessThan(new Set(sourceWords.map((word) => word.toLowerCase())).size);
      return;
    }
    case "powerball-source-selection":
      assertSourceSelection(result, 10);
      return;
    case "sentences-containing-terms":
      assertSentences(result, live);
      return;
    case "external-document":
      assertNonEmptyString(result);
      if (live.source === "Project Gutenberg") {
        expect(result.length).toBeGreaterThan(1000);
        expect(result).toContain(live.expectedPhrase);
        expect(result).toContain("Four score and seven years ago");
      } else {
        expect(result.length).toBeGreaterThan(200);
        expect(result).toContain(live.expectedPhrase);
        expect(result).toContain("constrained writing");
      }
      return;
    case "delimited-fragments":
      expect(result).toBe(live.expected ?? "");
      return;
    case "single-vowel-words":
      expect(result).toBe(live.expected);
      return;
    default:
      throw new Error(`No live validator registered for oracle: ${live.oracle}`);
  }
}
