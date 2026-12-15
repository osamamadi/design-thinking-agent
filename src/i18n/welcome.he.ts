// Hebrew strings for the welcome-back card (docs/simplify-contract.md, "Later in this round").
// Kept apart from he.ts while other work edits it. Texts approved by the owner on 2026-12-14/15.
import type { ArtifactType, NextStepKey, WelcomeCheckKey } from "@/lib/types";

export const welcome = {
  title: "ברוכים השבים",
  stagesLabel: "השלבים של הסדנה",
  checksLabel: "מה כבר יש לנו",
  done: "יש",
  notDone: "עוד אין",
  sincePrefix: "מאז שהייתם כאן:",
  nextLabel: "השלב הבא:",
  continue: "ממשיכים",
  /** Header button (icon + tooltip). */
  open: "איפה אנחנו?",
  openHint: "מה כבר עשינו ומה השלב הבא",

  checks: {
    persona: "פרסונה",
    problem: "בעיה",
    ideas: "רעיונות",
    chosen: "רעיון נבחר",
    wireframe: "שרטוט",
  } satisfies Record<WelcomeCheckKey, string>,

  /** One line per key: the first missing step of the current stage. */
  next: {
    empathy_source: "לספר מאיפה המידע",
    empathy_persona: "לכתוב פרסונה מראיון אמיתי",
    empathy_move_on: "לעבור להגדרה",
    define_value: "להוסיף ערך ולמי הוא חשוב",
    define_hmw: "לנסח ״איך נוכל…״",
    define_move_on: "לעבור לרעיונות",
    divergent_more_ideas: (missing: number) => `עוד ${missing} רעיונות`,
    divergent_move_on: "לעבור לבחירה",
    convergent_rate: "לדרג את הרעיונות",
    convergent_choose: "לבחור רעיון ולהסביר למה",
    convergent_move_on: "לעבור לאב טיפוס",
    prototype_describe: "לתאר את המסך",
    prototype_wireframe: "לבקש מהמלווה שרטוט לפי התיאור",
    prototype_what_to_test: "להחליט מה בודקים עם הלקוח",
    test_questions: "להכין שאלות ללקוח האמיתי",
    test_feedback: "לספר מה הלקוח ענה",
    test_finish: "לסיים ולראות סיכום",
  } satisfies Record<NextStepKey, string | ((n: number) => string)>,

  /** "Since you were here" phrases, one per saved artifact type (exhaustive over ArtifactType). */
  saved: {
    persona: "נשמרה הפרסונה",
    problem: "נשמרה הבעיה",
    values: "נשמרו ערכים",
    ideas: (count: number) => (count === 1 ? "נשמר רעיון אחד" : `נשמרו ${count} רעיונות`),
    ratings: "נשמרו דירוגים",
    chosenIdea: "נבחר רעיון",
    prototypePlan: null,
    wireframes: null,
    simulations: null,
    testQuestions: null,
    testFeedback: null,
    changeDecisions: null,
  } satisfies Record<ArtifactType, string | ((count: number) => string) | null>,
  /** Artifact types without their own phrase (null above), and unknown types. */
  savedOther: "נשמר תוצר חדש",
  stageMoved: (label: string) => `הצוות עבר לשלב ${label}`,
};
