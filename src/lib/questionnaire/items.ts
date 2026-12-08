// The reflection questionnaire of the paper (docs/must-list-contract.md A3).
//
// ============================== PLACEHOLDER: NOT THE PAPER'S ITEMS ==============================
// The three items below are INVENTED stand-ins so the screens and the server can be built and
// tested. `verified: false` keeps them out of production: with NODE_ENV=production the server
// answers "not available", refuses every submission, and the end screen does not show the card.
//
// How to swap in the owner's file (THIS file only, nothing else changes):
//  1. Replace `items` with the paper's items (closed agree / disagree items in four sections:
//     Empathy 4, Ideation-Divergent 5, Ideation-Convergent 3, Prototype 3; 15 in all), in the
//     paper's order. For each item:
//     - `id`: a short stable ASCII id (letters, digits, "_" or "-", for example "q01"); never
//       reuse or renumber an id once students have answered: stored answers and the export
//       columns are keyed by it.
//     - `section`: the section heading in the paper's ORIGINAL English wording. The Hebrew
//       heading comes from src/i18n/end.he.ts `questionnaire.sections` by this exact string
//       (an unknown section shows the English only).
//     - `text`: the item in its ORIGINAL English wording, EXACT (no rewording, no shortening).
//     - `he`: the Hebrew translation shown under it.
//  2. Set `answerLabels` to the paper's two answer words exactly (agree / disagree).
//  3. Set `source` to the full citation of the paper (and the page or table of the items).
//  4. Set `verified: true`.
//  5. Run `npm test` (src/lib/questionnaire/questionnaire.test.ts checks the shape).
// ================================================================================================
import type { QuestionnaireDefinition } from "@/lib/types";

export const QUESTIONNAIRE: QuestionnaireDefinition = {
  source: "PLACEHOLDER: invented items, not from Unkelos-Shpigel et al. (2026). Replace before use.",
  verified: false,
  answerLabels: {
    agree: "PLACEHOLDER agree",
    disagree: "PLACEHOLDER disagree",
  },
  items: [
    {
      id: "placeholder_1",
      section: "Empathy",
      text: "PLACEHOLDER item 1: the companion's questions made us think.",
      he: "PLACEHOLDER פריט 1: השאלות של המלווה גרמו לנו לחשוב.",
    },
    {
      id: "placeholder_2",
      section: "Empathy",
      text: "PLACEHOLDER item 2: we wrote our own answers before asking for help.",
      he: "PLACEHOLDER פריט 2: כתבנו תשובות משלנו לפני שביקשנו עזרה.",
    },
    {
      id: "placeholder_3",
      section: "Prototype",
      text: "PLACEHOLDER item 3: the summary shows our team's own work.",
      he: "PLACEHOLDER פריט 3: הסיכום מציג את העבודה של הצוות שלנו.",
    },
  ],
};
