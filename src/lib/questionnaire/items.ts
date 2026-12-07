// The reflection questionnaire of the paper (docs/must-list-contract.md A3).
//
// ============================== PLACEHOLDER: NOT THE PAPER'S ITEMS ==============================
// The three items below are INVENTED stand-ins so the screens and the server can be built and
// tested. `verified: false` keeps them out of production: with NODE_ENV=production the server
// answers "not available", refuses every submission, and the end screen does not show the card.
//
// How to swap in the owner's file (one file, nothing else changes):
//  1. Replace `items` with the paper's items, in their ORIGINAL language and EXACT wording
//     (no translation, no rewording, no shortening). Give each a short stable ASCII `id`
//     (letters, digits, "_" or "-", for example "q01"); never reuse or renumber an id once
//     students have answered, because stored answers and the export are keyed by it.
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
    { id: "placeholder_1", text: "PLACEHOLDER item 1: the companion's questions made us think." },
    { id: "placeholder_2", text: "PLACEHOLDER item 2: we wrote our own answers before asking for help." },
    { id: "placeholder_3", text: "PLACEHOLDER item 3: the summary shows our team's own work." },
  ],
};
