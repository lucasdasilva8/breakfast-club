/** Clean Open Library blurbs for display. */

export type BlurbResult = {
  text: string;
  languageLabel: string | null;
  isEnglish: boolean;
};

const ENGLISH_HINTS =
  /\b(the|and|of|to|in|a|is|that|for|on|with|as|was|are|this|from|by|or|an|be|has|have|not|but|they|his|her|she|he|it|at|which|their)\b/gi;

function stripMarkdown(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    // images / links
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    // headings / quotes / lists
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    // bold / italic / code
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/~~(.*?)~~/g, "$1")
    // leftover emphasis markers
    .replace(/(^|\s)[*_]{1,3}(?=\s|$)/g, "$1")
    .replace(/(^|\s)[*_]{1,3}(\S)/g, "$1$2")
    .replace(/(\S)[*_]{1,3}(?=\s|$|[.,;:!?])/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function paragraphScore(p: string): { english: number; letters: number } {
  const letters = (p.match(/\p{L}/gu) || []).length;
  if (!letters) return { english: 0, letters: 0 };
  const hints = p.match(ENGLISH_HINTS)?.length || 0;
  const latin = (p.match(/[A-Za-z]/g) || []).length;
  const latinRatio = latin / letters;
  return {
    english: hints * 2 + latinRatio * 10,
    letters,
  };
}

function detectLanguageLabel(text: string): string | null {
  if (/[\u0400-\u04FF]/.test(text)) return "Russian";
  if (/[\u4E00-\u9FFF]/.test(text)) return "Chinese";
  if (/[\u3040-\u30FF]/.test(text)) return "Japanese";
  if (/[\uAC00-\uD7AF]/.test(text)) return "Korean";
  if (/[\u0600-\u06FF]/.test(text)) return "Arabic";
  if (/[\u0590-\u05FF]/.test(text)) return "Hebrew";

  const letters = (text.match(/\p{L}/gu) || []).length;
  if (!letters) return null;
  const hints = text.match(ENGLISH_HINTS)?.length || 0;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  if (latin / letters < 0.55) return "Other language";
  if (hints < 2 && text.length > 80) return "Other language";
  return null;
}

/** Prefer an English-looking paragraph when the blurb mixes languages. */
export function formatBlurb(
  raw: string | null | undefined,
  max = 280
): BlurbResult {
  if (!raw?.trim()) {
    return { text: "", languageLabel: null, isEnglish: true };
  }

  const cleaned = stripMarkdown(raw);
  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  let chosen = paragraphs[0] || cleaned.replace(/\s+/g, " ").trim();
  if (paragraphs.length > 1) {
    let best = paragraphs[0];
    let bestScore = -1;
    for (const p of paragraphs) {
      const { english, letters } = paragraphScore(p);
      if (letters < 40) continue;
      if (english > bestScore) {
        bestScore = english;
        best = p;
      }
    }
    chosen = best;
  }

  const languageLabel = detectLanguageLabel(chosen);
  const isEnglish = !languageLabel;

  let text = chosen;
  if (text.length > max) {
    const cut = text.slice(0, max);
    const lastSpace = cut.lastIndexOf(" ");
    text = `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim()}…`;
  }

  return { text, languageLabel, isEnglish };
}

/** Back-compat helper used by cards/pages. */
export function shortSummary(
  text: string | null | undefined,
  max = 280
): string {
  return formatBlurb(text, max).text;
}
