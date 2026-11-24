// All UI strings live here (Hebrew). Add src/i18n/ar.ts / en.ts later with the same shape.
// Ownership: ui-designer owns everything except the `errors` namespace (developer).
// Keep English product terms (Design Thinking, Prototype...) inside the Hebrew strings as-is;
// render them with <bdi> / dir="auto" where they sit next to user text.

export const he = {
  app: {
    name: "Design Thinking Agent",
    tagline: "TODO(ui-designer): one-line Hebrew tagline",
  },
  auth: {},
  onboarding: {},
  shell: {},
  home: {},
  chat: {},
  gamification: {},
  stages: {},
  badges: {},
  errors: {
    unauthorized: "פג תוקף ההתחברות. התחברו שוב ונסו שוב.",
    rate_limited: "יש כרגע עומס. נסו שוב בעוד רגע.",
    model_unavailable: "המלווה לא זמין כרגע. ההודעה שלכם נשמרה, אפשר לנסות שוב.",
    invalid_request: "לא הצלחנו לשלוח את ההודעה. בדקו אותה ונסו שוב.",
    network: "אין חיבור לשרת. ההודעה שלכם נשמרה, אפשר לנסות שוב.",
    unknown: "משהו השתבש. ההודעה שלכם נשמרה, אפשר לנסות שוב.",
  },
} as const;

export type Strings = typeof he;
