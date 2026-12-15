// Lowercase syllables without look-alikes: easy to dictate and type on a phone.
const CONSONANTS = "bcdfgjkmnprstvz";
const VOWELS = "aeiou";
const DIGITS = "23456789";

const pick = (from: string) => {
  // Discard the uneven tail so every character is equally likely.
  for (;;) {
    const [value] = crypto.getRandomValues(new Uint8Array(1));
    if (value < 256 - (256 % from.length)) return from[value % from.length];
  }
};
const word = () =>
  Array.from({ length: 2 }, () => pick(CONSONANTS) + pick(VOWELS)).join("");

/** Random but readable password, e.g. "bamo-tiru-4829". */
export const generatePassword = () =>
  `${word()}-${word()}-${Array.from({ length: 4 }, () => pick(DIGITS)).join("")}`;
