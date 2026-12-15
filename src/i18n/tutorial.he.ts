// Hebrew strings for the tutorial (first time + replay from the app) and the rooms list
// (docs/simplify-contract.md, Track C). Kept apart from he.ts while other work edits it.
// Same voice as he.ts: plural "you", short, plain verbs.

export const tutorial = {
  regionLabel: "איך עובדים עם המלווה",
  skip: "דילוג",
  start: "יוצאים לדרך",
  next: "הבא",
  prev: "הקודם",
  saving: "רגע…",
  saveError: "לא הצלחנו לשמור. נסו שוב.",
  goTo: (n: number) => `מעבר לשקופית ${n}`,
  slideOf: (n: number, total: number) => `שקופית ${n} מתוך ${total}`,

  /** At most 7 slides, one idea each (texts approved in the contract). */
  slides: [
    {
      title: "הכירו את המלווה",
      body: "המלווה הוא שותף לחשיבה של הצוות. הוא לא נותן תשובות מוכנות, הוא שואל שאלות.",
    },
    {
      title: "אתם חושבים קודם",
      body: "כתבו את הניסיון שלכם במילים שלכם, גם אם הוא חלקי. המלווה ישאל מאיפה המידע, אז הביאו ראיונות ונתונים אמיתיים.",
    },
    {
      title: "שישה שלבים",
      body: "אמפתיה, הגדרה, פתיחת רעיונות, בחירת רעיון, אב טיפוס ובדיקה עם אנשים אמיתיים.",
    },
    {
      title: "צוות אחד, חדר אחד",
      body: "אחד פותח חדר ובוחר סיסמה, והשאר מצטרפים. עד 4 בחדר, וכולם כותבים באותה שיחה.",
    },
    {
      title: "העבודה שלנו",
      body: "מה שכתבתם נשמר כאן במילים שלכם. כדי לשנות משהו, כתבו למלווה.",
    },
    {
      title: "עוברים שלב",
      body: "כשאתם מוכנים, המלווה מציע לעבור ואתם מאשרים. תמיד אפשר לחזור לשלב קודם.",
    },
    {
      title: "הסיום",
      body: "בשלב הבדיקה לוחצים ״סיום וצפייה בסיכום״. אם המרצה מסיימת את המפגש לכולם, כולם עוברים מיד לסיכום ולשאלון (לא חובה).",
    },
  ],

  /** Replay from the app (/how-it-works). */
  replay: {
    title: "איך זה עובד",
    backToChat: "חזרה לשיחה",
    close: "סגירה וחזרה לשיחה",
  },

  /** The way back to the tutorial: sidebar/drawer item and the chat header icon. */
  link: "איך זה עובד",
  linkHint: "ההסבר הקצר: המלווה, השלבים והחדר",
};

/** The rooms list on /team (the old "new room or join" choice is merged into it). */
export const roomsText = {
  title: "בוחרים חדר",
  body: "כל צוות עובד בחדר משלו, עד 4 אנשים. בחרו את החדר של הצוות שלכם והקלידו את הסיסמה, או פתחו חדר חדש.",
  newRoom: "חדר חדש",
  emptyTitle: "עוד אין חדרים",
  emptyBody: "אתם הראשונים. פתחו חדר, בחרו לו סיסמה ושתפו אותה עם הצוות.",
  emptyAction: "פתיחת החדר הראשון",
};
