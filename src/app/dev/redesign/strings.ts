// Mock-only strings for the /dev/redesign dev bar and index (not product copy, never shipped).
export const dev = {
  barLabel: "סרגל פיתוח, לא חלק מהעיצוב",
  state: "מצב",
  states: { default: "רגיל", loading: "טעינה", empty: "ריק", error: "שגיאה" },
  back: "כל המסכים",
  indexTitle: "עיצוב חדש: מסכי דוגמה",
  indexBody:
    "כל מסך כאן בנוי על נתונים מדומים ולא פונה לשרת. בכל מסך יש סרגל קטן למעלה כדי לראות טעינה, מצב ריק ושגיאה.",
  pages: {
    join: { title: "הצטרפות לסדנה", body: "קוד בן 6 ספרות, ואז אישור שזו הסדנה הנכונה." },
    rooms: { title: "בחירת חדר", body: "חדרים פתוחים, מלאים ושעוד לא נפתחו, סיסמה וחדר חדש." },
    chat: { title: "הצ׳אט של הצוות", body: "שיחה עם המלווה, והעבודה שלנו בצד או מלמטה." },
    admin: { title: "ניהול סדנה", body: "שם הסדנה, הצוותים לפי שלב, קוד ההצטרפות וייצוא." },
    icon: {
      title: "אייקון הלשונית",
      body: "בועת הדיבור נשארת האייקון, כמו הלוגו והאייקון של המלווה. כך היא נראית בלשונית דפדפן בהיר וכהה, בשלושה גדלים.",
    },
  },
  joinStep: "שלב",
  joinSteps: { code: "קוד", wrong: "קוד שגוי", found: "נמצאה" },
  roomsView: "תצוגה",
  roomsViews: { list: "רשימה", open: "סיסמה פתוחה", wrong: "סיסמה שגויה", create: "חדר חדש" },
  work: "העבודה שלנו",
  workStates: { closed: "סגור", open: "פתוח" },
  adminTab: "לשונית",
  outcome: "תוצאת פעולה",
  outcomes: { ok: "הצלחה", fail: "שגיאה" },
  icon: {
    title: "אייקון הלשונית",
    light: "דפדפן בהיר",
    dark: "דפדפן כהה",
    px: (n: number) => `${n}px`,
    tabTitle: "Design Thinking Agent",
    otherTab: "Moodle",
  },
} as const;
