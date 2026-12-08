// Test data for the Prototype / Test tools (used by tests only; not a test file).
import type { Artifacts, StageId } from "@/lib/types";
import type { ToolState } from "./apply";

/** One student message that describes the screen, the test goal and the success sign. */
export const PLAN_MSG =
  "נבנה מסך הרשמה פשוט לחדר לימוד שקט בערב. ינסו אותו שלושה סטודנטים שעובדים בערב. המשימה שלהם היא להזמין חדר לשעה שמונה. אנחנו רוצים לבדוק אם ההזמנה ברורה בלי עזרה. נדע שזה עבד אם יסיימו את ההזמנה תוך דקה.";

export const PLAN_ARGS = {
  type: "prototype_plan",
  description: "מסך הרשמה פשוט לחדר לימוד שקט בערב",
  users: "שלושה סטודנטים שעובדים בערב",
  task: "להזמין חדר לשעה שמונה",
  testGoal: "לבדוק אם ההזמנה ברורה בלי עזרה",
  successSignal: "יסיימו את ההזמנה תוך דקה",
};

export const SPEC = {
  components: [
    { type: "header", text: "הזמנת חדר" },
    { type: "input", label: "שעה", inputType: "select" },
    { type: "button", label: "להזמין", variant: "primary" },
  ],
};

export const RENDER_ARGS = {
  title: "הזמנת חדר לימוד",
  spec: JSON.stringify(SPEC),
  change_note: "גרסה ראשונה לפי התיאור שלכם",
};

export const SIMULATION_ARGS = {
  stakeholder: "סטודנט שעובד בערב",
  design_decision: "בחירת השעה מתוך רשימה",
  reaction: "אולי יחפש קודם את החדר ולא את השעה",
  check_question: "מה הדבר הראשון שאתם מחפשים כשאתם מזמינים חדר?",
};

export const QUESTION_MSG = "השאלה שלנו לרכזת: איך את מחליטה היום איזה חדר לתת לסטודנט שמבקש בערב?";
export const QUESTION = "איך את מחליטה היום איזה חדר לתת לסטודנט שמבקש בערב?";

export const FEEDBACK_MSG =
  "פגשנו את רכזת המלגות. היא אמרה: אני לא רואה איפה בוחרים שעה, חיפשתי את זה שלוש פעמים ובסוף ויתרתי.";
export const FEEDBACK = "אני לא רואה איפה בוחרים שעה, חיפשתי את זה שלוש פעמים ובסוף ויתרתי";

export const VAGUE_MSG = "דיברנו עם רכזת המלגות, היה בסדר";

export const DECISION_MSG =
  "החלטנו להעביר את בחירת השעה לראש המסך, כי הרכזת חיפשה אותה שלוש פעמים ולא מצאה.";
export const DECISION_ARGS = {
  type: "change_decision",
  feedbackId: "f1",
  change: "להעביר את בחירת השעה לראש המסך",
  decision: "accepted",
  reason: "הרכזת חיפשה אותה שלוש פעמים ולא מצאה",
};

export const SAVED_PLAN: NonNullable<Artifacts["prototypePlan"]> = {
  description: PLAN_ARGS.description,
  users: PLAN_ARGS.users,
  task: PLAN_ARGS.task,
  testGoal: PLAN_ARGS.testGoal,
  successSignal: PLAN_ARGS.successSignal,
  updatedAt: 10,
  version: 1,
};

export const savedWireframes = (
  n: number,
  createdAt = 20,
): NonNullable<Artifacts["wireframes"]> => ({
  items: Array.from({ length: n }, (_, i) => ({
    id: `w${i + 1}`,
    number: i + 1,
    spec: {
      version: 1 as const,
      title: "הזמנת חדר",
      components: [
        { id: "c1", type: "header" as const, text: "הזמנת חדר" },
        { id: "c2", type: "button" as const, label: "להזמין", variant: "primary" as const },
      ],
    },
    author: "companion" as const,
    changeNote: "גרסה",
    createdAt,
  })),
  updatedAt: createdAt,
  version: n,
});

export const PROBLEM: NonNullable<Artifacts["problem"]> = {
  hmw: "איך נוכל לעזור לסטודנטים שעובדים בערב למצוא מקום שקט ללמוד בקמפוס?",
  mainValue: "שקט",
  stakeholder: "סטודנטים שעובדים בערב",
  updatedAt: 1,
  version: 1,
};

export const toolState = (stage: StageId, artifacts: Artifacts = {}): ToolState => ({
  stage,
  stageHistory: [],
  completedStages: [],
  questionsAnsweredInStage: 3,
  messagesInStage: 6,
  artifacts,
  evidence: { source: "interviews", recordedAt: 1 },
  shortcutRequests: 0,
});

export const update = (args: Record<string, unknown>) => ({ name: "update_artifact", args });
export const ctx = (...texts: string[]) => ({
  recentStudentTexts: texts,
  recentStudentMessages: texts.map((text) => ({ text, authorName: "Dana Levi" })),
});
