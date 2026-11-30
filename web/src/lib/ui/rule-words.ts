// "Simples" view of a persona rule: the trigger words, without regex syntax.
// Inflections like diretor(a|es|as)? become "diretor"; lookarounds are dropped, and a rule with a
// condition elsewhere in the text (e.g. "only if it mentions operations") is flagged.

const LOOKAROUND = /\(\?<?[=!](?:[^()]|\([^()]*\))*\)/g;

export function ruleWords(pattern: string): { words: string[]; conditional: boolean } {
  const conditional = /\(\?=\.\*/.test(pattern);
  const s = pattern
    .replace(LOOKAROUND, "")
    .replace(/\\b/g, "")
    .replace(/\^|\$|\.\*/g, "")
    .replace(/([a-z])\((?:[a-z]+\|)*[a-z]+\)\??/g, "$1") // inflection groups
    .replace(/[a-z]\?/g, (m) => m[0])                   // optional letter: "presidentes?" → "presidente"
    .replace(/[()?]/g, "");
  const words = [...new Set(s.split("|").map((w) => w.trim()).filter(Boolean))];
  return { words, conditional };
}
