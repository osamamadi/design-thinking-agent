// Sample specs in Hebrew for the dev page and the tests. Model-style input: no ids, no version
// (the validator adds both). Invalid samples live in samples.invalid.ts.

/** Exactly `n` code points of `seed`, repeated (long unbroken words when the seed has no space). */
export function fill(seed: string, n: number): string {
  const chars = Array.from(seed);
  return Array.from({ length: n }, (_, i) => chars[i % chars.length]).join("");
}

export const SAMPLE_IDS = ["form", "list", "cards", "worst"] as const;
export type SampleId = (typeof SAMPLE_IDS)[number];

const form = {
  title: "הרשמה לסדנה",
  components: [
    { type: "header", text: "נרשמים לסדנת Design Thinking" },
    { type: "text", text: "מלאו את הפרטים ונחזור אליכם עם מועד המפגש הראשון." },
    { type: "input", label: "שם מלא", inputType: "text", placeholder: "למשל: נועה כהן" },
    { type: "input", label: "מה הכי מעניין אתכם?", inputType: "multiline" },
    { type: "input", label: "פקולטה", inputType: "select", placeholder: "בחרו מהרשימה" },
    { type: "input", label: "אני מסכים/ה לקבל עדכונים", inputType: "checkbox" },
    {
      type: "row",
      children: [
        { type: "button", label: "שליחה", variant: "primary" },
        { type: "button", label: "ביטול", variant: "secondary" },
      ],
    },
  ],
};

const list = {
  title: "מסך משימות",
  components: [
    { type: "header", text: "המשימות שלנו השבוע" },
    { type: "input", label: "חיפוש משימה", inputType: "search", placeholder: "מה מחפשים?" },
    {
      type: "list",
      title: "לביצוע",
      items: [
        "לראיין שלושה סטודנטים",
        "לסכם את התובנות מהראיונות",
        "לנסח שאלת HMW אחת",
        "לבחור רעיון אחד לאב־טיפוס",
      ],
    },
    { type: "image", caption: "תרשים התקדמות השבוע" },
    { type: "button", label: "משימה חדשה", variant: "primary" },
    { type: "nav_bar", items: ["בית", "משימות", "צוות", "פרופיל"], activeIndex: 1 },
  ],
};

const cards = {
  title: "בחירת מסלול",
  components: [
    { type: "header", text: "איזה מסלול מתאים לכם?" },
    {
      type: "row",
      children: [
        { type: "card", title: "מסלול בוקר", text: "שלושה מפגשים קצרים", buttonLabel: "בחירה" },
        { type: "card", title: "מסלול ערב", text: "מפגש ארוך אחד בשבוע", buttonLabel: "בחירה" },
        { type: "card", title: "מסלול מקוון", buttonLabel: "בחירה" },
      ],
    },
    {
      type: "row",
      children: [
        { type: "image", caption: "תמונת הקמפוס" },
        { type: "text", text: "כל המסלולים מסתיימים בהצגת אב־טיפוס מול הצוות." },
      ],
    },
    { type: "card", title: "לא בטוחים?", text: "דברו עם המנחה לפני שבוחרים." },
  ],
};

// Every limit at once: 20 top-level components, 30 counting row children, every string at its
// maximum, long unbroken Hebrew and English words, and mixed Hebrew/English text.
const LONG_HE = "אבגדהוזחטיכלמנסעפצקרשת";
const LONG_EN = "Supercalifragilistic";
const MIXED = "Onboarding לסטודנטים חדשים עם User Research ";
const worst = {
  title: fill(LONG_HE, 60),
  components: [
    { type: "header", text: fill(MIXED, 60) },
    { type: "text", text: fill(LONG_HE + LONG_EN, 280) },
    { type: "input", label: fill(LONG_HE, 40), inputType: "text", placeholder: fill(LONG_EN, 60) },
    { type: "input", label: fill(MIXED, 40), inputType: "multiline", placeholder: fill(MIXED, 60) },
    {
      type: "input",
      label: fill(LONG_EN, 40),
      inputType: "search",
      placeholder: fill(LONG_HE, 60),
    },
    { type: "input", label: fill(LONG_HE, 40), inputType: "select", placeholder: fill(MIXED, 60) },
    { type: "input", label: fill(LONG_HE, 40), inputType: "checkbox" },
    { type: "button", label: fill(LONG_HE, 30), variant: "primary" },
    { type: "button", label: fill(LONG_EN, 30), variant: "secondary" },
    {
      type: "list",
      title: fill(MIXED, 60),
      items: Array.from({ length: 6 }, (_, i) => fill(i % 2 ? LONG_EN : LONG_HE, 80)),
    },
    {
      type: "card",
      title: fill(LONG_HE, 60),
      text: fill(MIXED, 200),
      buttonLabel: fill(LONG_HE, 30),
    },
    { type: "image", caption: fill(LONG_EN, 60) },
    {
      type: "row",
      children: [
        {
          type: "card",
          title: fill(LONG_HE, 60),
          text: fill(LONG_HE, 200),
          buttonLabel: fill(LONG_EN, 30),
        },
        { type: "button", label: fill(LONG_HE, 30), variant: "primary" },
        { type: "image", caption: fill(LONG_HE, 60) },
      ],
    },
    {
      type: "row",
      children: [
        {
          type: "input",
          label: fill(LONG_HE, 40),
          inputType: "text",
          placeholder: fill(LONG_HE, 60),
        },
        { type: "list", items: [fill(LONG_HE, 80), fill(MIXED, 80)] },
        { type: "header", text: fill(LONG_EN, 60) },
      ],
    },
    {
      type: "row",
      children: [
        { type: "text", text: fill(LONG_HE, 280) },
        { type: "button", label: fill(MIXED, 30), variant: "secondary" },
      ],
    },
    {
      type: "row",
      children: [
        { type: "image", caption: fill(MIXED, 60) },
        { type: "card", title: fill(LONG_EN, 60) },
      ],
    },
    { type: "text", text: "<script>alert(1)</script> <b>לא מודגש</b> {{code}}" },
    { type: "header", text: fill(LONG_HE, 60) },
    { type: "list", items: [fill(LONG_HE, 80)] },
    {
      type: "nav_bar",
      items: Array.from({ length: 5 }, (_, i) => fill(i % 2 ? LONG_EN : LONG_HE, 20)),
      activeIndex: 4,
    },
  ],
};

export const SAMPLES: Record<SampleId, unknown> = { form, list, cards, worst };
