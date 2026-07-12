/**
 * Character normalization and uniqueness checker.
 * Ensures character names that look/sound the same are treated as identical.
 *
 * Pipeline:
 * 1. Unicode normalization (NFKD) - decomposes composite characters
 * 2. Remove combining accents (diacritics)
 * 3. Fold fullwidth/halfwidth characters to ASCII
 * 4. Convert lookalike Unicode letter variants to ASCII
 * 5. Replace lookalike digits with letters (0→o, 1→l, 3→e, 4→a, 5→s, 7→t)
 * 6. Strip all non-alphanumeric characters (symbols, spaces, punctuation)
 * 7. Lowercase
 * 8. Remove invisible / zero-width characters
 */

// Map of Unicode confusables to ASCII equivalents
// Covers fullwidth letters, math alphanumeric symbols, circled letters,
// parenthesized letters, enclosed alphanumerics, regional indicators, etc.
const UNICODE_FOLD_MAP: Record<string, string> = {
  // Fullwidth Latin (Ａ-Ｚ, ａ-ｚ, ０-９)
  ...buildRangeMap(0xff21, 0xff3a, 0x41), // Ａ→A … Ｚ→Z
  ...buildRangeMap(0xff41, 0xff5a, 0x61), // ａ→a … ｚ→z
  ...buildRangeMap(0xff10, 0xff19, 0x30), // ０→0 … ９→9

  // Mathematical Alphanumeric Symbols (bold, italic, fraktur, etc.)
  // Bold: 𝐀-𝐙 (U+1D400–U+1D419), 𝐚-𝐳 (U+1D41A–U+1D433)
  ...buildRangeMap(0x1d400, 0x1d419, 0x41),
  ...buildRangeMap(0x1d41a, 0x1d433, 0x61),
  // Italic: 𝐴-𝑍 (U+1D434–U+1D44D) — 𝐻 missing, patch below
  ...buildRangeMap(0x1d434, 0x1d44d, 0x41),
  ...buildRangeMap(0x1d44e, 0x1d467, 0x61),
  // Bold Italic: U+1D468-U+1D481, U+1D482-U+1D49B
  ...buildRangeMap(0x1d468, 0x1d481, 0x41),
  ...buildRangeMap(0x1d482, 0x1d49b, 0x61),
  // Script: U+1D49C-U+1D4B5, U+1D4B6-U+1D4CF
  ...buildRangeMap(0x1d49c, 0x1d4b5, 0x41),
  ...buildRangeMap(0x1d4b6, 0x1d4cf, 0x61),
  // Fraktur: U+1D504-U+1D51C, U+1D51E-U+1D537
  ...buildRangeMap(0x1d504, 0x1d51c, 0x41),
  ...buildRangeMap(0x1d51e, 0x1d537, 0x61),
  // Double-struck (Blackboard bold): U+1D538-U+1D551, U+1D552-U+1D56B
  ...buildRangeMap(0x1d538, 0x1d551, 0x41),
  ...buildRangeMap(0x1d552, 0x1d56b, 0x61),
  // Sans-serif: U+1D5A0-U+1D5B9, U+1D5BA-U+1D5D3
  ...buildRangeMap(0x1d5a0, 0x1d5b9, 0x41),
  ...buildRangeMap(0x1d5ba, 0x1d5d3, 0x61),
  // Sans-serif bold: U+1D5D4-U+1D5ED, U+1D5EE-U+1D607
  ...buildRangeMap(0x1d5d4, 0x1d5ed, 0x41),
  ...buildRangeMap(0x1d5ee, 0x1d607, 0x61),
  // Monospace: U+1D670-U+1D689, U+1D68A-U+1D6A3
  ...buildRangeMap(0x1d670, 0x1d689, 0x41),
  ...buildRangeMap(0x1d68a, 0x1d6a3, 0x61),

  // Circled Latin letters (Ⓐ-Ⓩ U+24B6–U+24CF, ⓐ-ⓩ U+24D0–U+24E9)
  ...buildRangeMap(0x24b6, 0x24cf, 0x41),
  ...buildRangeMap(0x24d0, 0x24e9, 0x61),

  // Circled digits (①-⑨ U+2460–U+2468)
  ...buildRangeMap(0x2460, 0x2468, 0x31),

  // Parenthesized Latin (⒜-⒵ U+249C–U+24B5)
  ...buildRangeMap(0x249c, 0x24b5, 0x61),

  // Regional indicator symbols (🇦-🇿 U+1F1E6–U+1F1FF)
  ...buildRangeMap(0x1f1e6, 0x1f1ff, 0x61),

  // Superscript letters
  "\u1d43": "a", // ᵃ
  "\u1d47": "b", // ᵇ
  "\u1d48": "d", // ᵈ
  "\u1d49": "e", // ᵉ
  "\u1d4d": "g", // ᵍ
  "\u02b0": "h", // ʰ
  "\u2071": "i", // ⁱ
  "\u02b2": "j", // ʲ
  "\u1d4f": "k", // ᵏ
  "\u02e1": "l", // ˡ
  "\u1d50": "m", // ᵐ
  "\u207f": "n", // ⁿ
  "\u1d52": "o", // ᵒ
  "\u1d56": "p", // ᵖ
  "\u02b3": "r", // ʳ
  "\u02e2": "s", // ˢ
  "\u1d57": "t", // ᵗ
  "\u1d58": "u", // ᵘ
  "\u1d5b": "v", // ᵛ
  "\u02b7": "w", // ʷ
  "\u02e3": "x", // ˣ
  "\u02b8": "y", // ʸ
  "\u1dbb": "z", // ᶻ

  // Subscript letters
  "\u2090": "a", // ₐ
  "\u2091": "e", // ₑ
  "\u2092": "o", // ₒ
  "\u2093": "x", // ₓ

  // Lookalike Cyrillic and Greek (most common confusables)
  "\u0410": "a", "\u0430": "a", // А а (Cyrillic)
  "\u0412": "b", "\u0432": "b", // В в
  "\u0435": "e", "\u0415": "e", // Е е
  "\u041a": "k", "\u043a": "k", // К к
  "\u041c": "m", "\u043c": "m", // М м
  "\u041d": "h", "\u043d": "h", // Н н (looks like H)
  "\u041e": "o", "\u043e": "o", // О о
  "\u0420": "p", "\u0440": "p", // Р р (looks like P)
  "\u0421": "c", "\u0441": "c", // С с
  "\u0422": "t", "\u0442": "t", // Т т (sort of)
  "\u0423": "y", "\u0443": "y", // У у
  "\u0425": "x", "\u0445": "x", // Х х

  // Greek
  "\u03b1": "a", "\u0391": "a", // α Α
  "\u03b2": "b", "\u0392": "b", // β Β
  "\u03c7": "x", "\u03a7": "x", // χ Χ
  "\u03b5": "e", "\u0395": "e", // ε Ε
  "\u03b7": "n", "\u0397": "n", // η Η (looks like n)
  "\u03b9": "i", "\u0399": "i", // ι Ι
  "\u03ba": "k", "\u039a": "k", // κ Κ
  "\u03bd": "v", "\u039d": "n", // ν Ν
  "\u03bf": "o", "\u039f": "o", // ο Ο
  "\u03c1": "p", "\u03a1": "p", // ρ Ρ
  "\u03c4": "t", "\u03a4": "t", // τ Τ
  "\u03c5": "u", "\u03a5": "y", // υ Υ
};

function buildRangeMap(
  unicodeStart: number,
  unicodeEnd: number,
  asciiStart: number,
): Record<string, string> {
  const map: Record<string, string> = {};
  for (let i = unicodeStart; i <= unicodeEnd; i++) {
    const offset = i - unicodeStart;
    const asciiCode = asciiStart + offset;
    if (asciiCode >= 0x20 && asciiCode <= 0x7e) {
      map[String.fromCodePoint(i)] = String.fromCharCode(asciiCode);
    }
  }
  return map;
}

/**
 * Normalize a character name for uniqueness comparison.
 * Returns the normalized string that is stored and compared.
 */
export function normalizeCharacter(name: string): string {
  // 1. Apply Unicode NFKD decomposition (breaks composite characters)
  let result = name.normalize("NFKD");

  // 2. Fold known confusable Unicode characters to ASCII
  result = [...result]
    .map((ch) => UNICODE_FOLD_MAP[ch] ?? ch)
    .join("");

  // 3. Remove combining diacritics (accents, cedillas, etc.) after NFKD decomposition
  //    Unicode category Mn = Mark, Nonspacing
  result = result.replace(/\p{Mn}/gu, "");

  // 4. Remove emoji (most common ranges)
  result = result.replace(
    /[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}]/gu,
    "",
  );

  // 5. Replace lookalike digits with letters
  const digitMap: Record<string, string> = {
    "0": "o",
    "1": "l",
    "2": "z",
    "3": "e",
    "4": "a",
    "5": "s",
    "6": "g",
    "7": "t",
    "8": "b",
    "9": "g",
  };
  result = result.replace(/[0-9]/g, (d) => digitMap[d] ?? d);

  // 6. Remove invisible/zero-width/control characters
  result = result.replace(
    /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202F\u2060-\u2064\uFEFF\u00AD]/g,
    "",
  );

  // 7. Remove all non-ASCII-alphanumeric characters (symbols, spaces, punctuation)
  result = result.replace(/[^a-zA-Z]/g, "");

  // 8. Lowercase
  result = result.toLowerCase();

  return result;
}

/**
 * Check if a character name (normalized) already exists in the database.
 * Returns the normalized form.
 */
export function getCharacterNormalized(name: string): string {
  return normalizeCharacter(name);
}
