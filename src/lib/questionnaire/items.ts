// The reflection questionnaire of the paper (docs/must-list-contract.md A3).
//
// Source: "Reflection on DT Workshop" (the owner's file, linked from section 3.1 of Unkelos-Shpigel et al.,
// Media and Communication, 2026). Only the closed Agree / Disagree items are used (Empathy 4,
// Ideation-Divergent 5, Ideation-Convergent 3, Prototype 3; 15 in all). The paper's open questions
// (project topic, GenAI tool, prompts, how GenAI changed coping, other insights) are NOT included, and
// there is no Define or Test section. `text` is the ORIGINAL English wording, word for word (including
// "arrive to"); `he` is the owner-approved Hebrew translation (docs/QUESTIONNAIRE-ITEMS.md).
// Answers and the export are keyed by `id`, which maps to the original English item: never reuse or
// renumber an id once students have answered.
import type { QuestionnaireDefinition } from "@/lib/types";

export const QUESTIONNAIRE: QuestionnaireDefinition = {
  source:
    "Reflection on DT Workshop (the owner's file), linked from section 3.1 of Unkelos-Shpigel et al. (2026), Media and Communication.",
  verified: true,
  answerLabels: {
    agree: "Agree",
    disagree: "Disagree",
  },
  items: [
    {
      id: "empathy_1",
      section: "The Empathy Phase",
      text: "The Empathy Phase allowed me to better understand and define the challenge",
      he: "שלב האמפתיה איפשר לי להבין ולהגדיר טוב יותר את האתגר",
    },
    {
      id: "empathy_2",
      section: "The Empathy Phase",
      text: "The Empathy Phase allowed me to better understand the customer functional needs",
      he: "שלב האמפתיה איפשר לי להבין טוב יותר את הצרכים התפקודיים של הלקוח",
    },
    {
      id: "empathy_3",
      section: "The Empathy Phase",
      text: "The Empathy Phase allowed me to better understand the customer emotional needs",
      he: "שלב האמפתיה איפשר לי להבין טוב יותר את הצרכים הרגשיים של הלקוח",
    },
    {
      id: "empathy_4",
      section: "The Empathy Phase",
      text: "The Empathy Phase allowed me to better understand the contribution of my system to the customer",
      he: "שלב האמפתיה איפשר לי להבין טוב יותר את התרומה של המערכת שלי ללקוח",
    },
    {
      id: "divergent_1",
      section: "The Ideation Phase - Divergent Thinking",
      text: "The Ideation - Divergent Phase allowed me to better understand my teammates' solutions",
      he: "שלב הרעיונות (חשיבה מתפצלת) איפשר לי להבין טוב יותר את הפתרונות של חברי הצוות שלי",
    },
    {
      id: "divergent_2",
      section: "The Ideation Phase - Divergent Thinking",
      text: "The Ideation - Divergent Phase improved my listening skills",
      he: "שלב הרעיונות (חשיבה מתפצלת) שיפר את כישורי ההקשבה שלי",
    },
    {
      id: "divergent_3",
      section: "The Ideation Phase - Divergent Thinking",
      text: "The Ideation - Divergent Phase improved my intuitive thinking skills",
      he: "שלב הרעיונות (חשיבה מתפצלת) שיפר את כישורי החשיבה האינטואיטיבית שלי",
    },
    {
      id: "divergent_4",
      section: "The Ideation Phase - Divergent Thinking",
      text: "The Ideation - Divergent Phase improved my initial solutions",
      he: "שלב הרעיונות (חשיבה מתפצלת) שיפר את הפתרונות הראשוניים שלי",
    },
    {
      id: "divergent_5",
      section: "The Ideation Phase - Divergent Thinking",
      text: "The Ideation - Divergent Phase improved my creative skills",
      he: "שלב הרעיונות (חשיבה מתפצלת) שיפר את הכישורים היצירתיים שלי",
    },
    {
      id: "convergent_1",
      section: "The Ideation Phase - Convergent Thinking",
      text: "The Ideation - Convergent Phase allowed my team to arrive to agreed solutions",
      he: "שלב הרעיונות (חשיבה מתכנסת) איפשר לצוות שלי להגיע לפתרונות מוסכמים",
    },
    {
      id: "convergent_2",
      section: "The Ideation Phase - Convergent Thinking",
      text: "The Ideation - Convergent Phase improved my argumentation skills",
      he: "שלב הרעיונות (חשיבה מתכנסת) שיפר את כישורי הטיעון שלי",
    },
    {
      id: "convergent_3",
      section: "The Ideation Phase - Convergent Thinking",
      text: "The Ideation - Convergent Phase improved my analytic thinking skills",
      he: "שלב הרעיונות (חשיבה מתכנסת) שיפר את כישורי החשיבה האנליטית שלי",
    },
    {
      id: "prototype_1",
      section: "The Prototype Phase",
      text: "The Prototype Phase allowed my team to better realize the agreed solution",
      he: "שלב אב הטיפוס איפשר לצוות שלי לממש טוב יותר את הפתרון המוסכם",
    },
    {
      id: "prototype_2",
      section: "The Prototype Phase",
      text: "The Prototype Phase improved my design skills",
      he: "שלב אב הטיפוס שיפר את כישורי העיצוב שלי",
    },
    {
      id: "prototype_3",
      section: "The Prototype Phase",
      text: "The Prototype Phase improved my creative skills",
      he: "שלב אב הטיפוס שיפר את הכישורים היצירתיים שלי",
    }
  ],
};
