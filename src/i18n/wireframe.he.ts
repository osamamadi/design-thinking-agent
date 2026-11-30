// Hebrew strings for the wireframe sketch, editor and dev page (docs/wireframe-contract.md).
// Kept apart from he.ts while other work edits it; same voice: plural "you", short, plain verbs.

import type { ButtonVariant, ComponentType, InputType } from "@/lib/wireframe/types";

export const wf = {
  sketchName: (title: string) => `סקיצת מסך: ${title}`,

  /** Component names, as the editor lists them. */
  types: {
    header: "כותרת",
    text: "טקסט",
    input: "שדה",
    button: "כפתור",
    list: "רשימה",
    card: "כרטיס",
    image: "תמונה",
    nav_bar: "סרגל ניווט",
    row: "שורה",
  } satisfies Record<ComponentType, string>,
  /** Types whose Hebrew name above is feminine (verb agreement: "עברה"). */
  feminine: ["header", "row", "list", "image"] as readonly ComponentType[],

  /** Read before each sketch control by screen readers (the sketch has no real controls). */
  inputTypes: {
    text: "שדה טקסט",
    multiline: "שדה טקסט ארוך",
    search: "שדה חיפוש",
    select: "רשימה נפתחת",
    checkbox: "תיבת סימון",
  } satisfies Record<InputType, string>,
  buttonVariants: {
    primary: "כפתור ראשי",
    secondary: "כפתור משני",
  } satisfies Record<ButtonVariant, string>,
  imageBox: "מקום לתמונה",
  navBar: "סרגל ניווט",
  navCurrent: "(הלשונית הפעילה)",
  card: "כרטיס",
  list: "רשימה",

  fields: {
    title: "שם המסך",
    text: "טקסט",
    label: "תווית",
    placeholder: "טקסט עזר בתוך השדה",
    caption: "כיתוב",
    buttonLabel: "כפתור בכרטיס",
    cardTitle: "כותרת הכרטיס",
    listTitle: "כותרת הרשימה",
    item: (n: number) => `פריט ${n}`,
    navItem: (n: number) => `לשונית ${n}`,
  },
  optional: "לא חובה",
  counter: (used: number, max: number) => `${used} מתוך ${max} תווים`,
  fieldErrors: {
    empty: "צריך למלא את השדה הזה.",
    tooLong: (max: number) => `אפשר עד ${max} תווים. קצרו קצת.`,
    other: "הערך הזה לא מתאים לסקיצה.",
  },

  editor: {
    heading: "עריכת הסקיצה",
    hint: "משנים כאן טקסטים וסדר. רכיבים לא מוסיפים ולא מוחקים בעריכה.",
    editTab: "עריכה",
    previewTab: "תצוגה מקדימה",
    preview: "תצוגה מקדימה",
    position: (n: number) => `מקום ${n}`,
    inRow: "זה לצד זה בשורה",
    navFixed: "תמיד בתחתית המסך",
    // Move labels carry the place (and the row's place), so no two buttons share a name.
    moveUp: (name: string, place: number) => `הזזת ${name}, מקום ${place}, למעלה`,
    moveDown: (name: string, place: number) => `הזזת ${name}, מקום ${place}, למטה`,
    moveEarlier: (name: string, place: number, row: number) =>
      `הזזת ${name}, מקום ${place} בשורה שבמקום ${row}, מקום אחד קודם`,
    moveLater: (name: string, place: number, row: number) =>
      `הזזת ${name}, מקום ${place} בשורה שבמקום ${row}, מקום אחד אחר כך`,
    /** `feminine`: the component's Hebrew name is feminine (see `wf.feminine`). */
    moved: (name: string, pos: number, total: number, feminine: boolean) =>
      `${name} ${feminine ? "עברה" : "עבר"} למקום ${pos} מתוך ${total}`,
    name: (type: string, snippet: string) => (snippet ? `${type} „${snippet}”` : type),
    unsaved: "יש שינויים שעוד לא נשמרו",
    noChanges: "אין שינויים לשמור",
    fixFirst: "תקנו את השדות המסומנים כדי לשמור",
    save: "שמירת הסקיצה",
    saving: "שומרים…",
    discard: "ביטול השינויים",
    saveError: "השמירה לא הצליחה. השינויים עדיין כאן, נסו שוב.",
    replaced:
      "בזמן שערכתם הגיעה גרסה חדשה של הסקיצה. השינויים שלכם נשארו כאן: שמירה תחליף את הגרסה החדשה, וביטול השינויים יטען אותה.",
  },

  states: {
    loading: "טוענים את הסקיצה…",
    emptyTitle: "עוד אין סקיצה למסך",
    emptyBody: "כשתבקשו מהמלווה לשרטט מסך, הסקיצה תופיע כאן.",
    errorTitle: "לא הצלחנו לטעון את הסקיצה",
    errorBody: "בדקו את החיבור ונסו שוב.",
    invalidTitle: "הסקיצה השמורה לא תקינה",
    invalidBody: "אי אפשר להציג אותה כמו שהיא. בקשו מהמלווה לשרטט את המסך מחדש.",
  },

  dev: {
    title: "מעבדת סקיצות",
    sample: "דוגמה",
    samples: {
      form: "טופס הרשמה",
      list: "רשימה וניווט",
      cards: "כרטיסים בשורה",
      worst: "הכול בקצה",
    },
    width: "רוחב",
    widths: { full: "מלא", narrow: "375px" },
    mode: "מצב",
    modes: { view: "תצוגה", edit: "עורך" },
    state: "מצב טעינה",
    states: {
      ready: "מוכן",
      loading: "טוען",
      empty: "ריק",
      error: "שגיאה",
      invalid: "לא תקין",
    },
    saving: "שמירה איטית",
    saveFails: "שמירה נכשלת",
    sent: "מה onSave שולח",
    nothingSent: "עוד לא נשמר כלום. ערכו משהו ולחצו על שמירה.",
  },
} as const;
