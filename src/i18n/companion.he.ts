// Fixed companion questions (docs/simplify-contract.md, Track B 2). When the model calls tools but
// writes no text, the chat shows ONE of these instead of making a second model call. Each one
// follows the companion rules: short, gender-neutral (team plural), exactly one open question at
// the end, never claims that something was saved, never writes the team's work.

/** What the turn just did, most important first (src/lib/chat/fallback-reply.ts picks one). */
export type FallbackKey =
  | "shortcut"
  | "transition"
  | "persona"
  | "problem"
  | "values"
  | "idea"
  | "ratings"
  | "chosen_idea"
  | "prototype_plan"
  | "wireframe"
  | "simulation"
  | "test_question"
  | "test_feedback"
  | "change_decision"
  | "evidence"
  | "generic";

export const companionFallback: Record<FallbackKey, string> = {
  shortcut: "את זה חשוב שתכתבו בעצמכם. מה הצעד הכי קטן שאתם יכולים לכתוב עכשיו במילים שלכם?",
  transition:
    "נראה שאתם מוכנים להמשיך, ואפשר לאשר בכרטיס או להמשיך לעבוד כאן. מה עוד חסר לכם לפני שממשיכים?",
  persona: "יש לכם תיאור במילים שלכם. איזה חלק בפרסונה עוד לא מבוסס על משהו ששמעתם או ראיתם?",
  problem: "יש לכם משפט ״איך נוכל״ משלכם. מה במשפט הזה משתמש אמיתי היה מתקן?",
  values: "הערך הזה במילים שלכם. מי עוד מושפע מהבעיה, ואיזה ערך הוא היה מקבל?",
  idea: "הרעיון שלכם בפנים. מה עוד אפשר לנסות, גם אם הוא נשמע פרוע?",
  ratings: "הדירוג במילים שלכם. איזה רעיון עוד לא דירגתם, ואיך הייתם מדרגים אותו?",
  chosen_idea: "בחרתם רעיון. מה הדבר הראשון שתרצו לבדוק כדי לדעת שהבחירה נכונה?",
  prototype_plan: "התוכנית במילים שלכם. מה המשתמש יעשה ראשון כשיראה את המסך?",
  wireframe: "הנה שרטוט לפי מה שתיארתם. מה במסך הזה הייתם משנים לפני שמראים אותו למשתמש?",
  simulation: "זו רק תגובה מדומיינת, לא משוב אמיתי. איך תבדקו אותה מול אדם אמיתי?",
  test_question: "השאלה במילים שלכם. איזו שאלה הכי חשוב לכם לשאול ראשונה, ולמה?",
  test_feedback: "המשוב ששמעתם בפנים. מה הכי הפתיע אתכם במה שהמשתמש אמר או עשה?",
  change_decision: "ההחלטה שלכם בפנים. איך תדעו בסבב הבא שהשינוי באמת עזר?",
  evidence: "טוב לדעת מאיפה המידע. מה שמעתם או ראיתם שם שהכי הפתיע אתכם?",
  generic: "המשיכו מכאן. מה הצעד הבא שלכם?",
};
