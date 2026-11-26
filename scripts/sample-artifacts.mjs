#!/usr/bin/env node
// One-off TEST helper (not app code): fills ONE team project with sample artifacts so the
// "העבודה שלנו" panel can be checked without Gemini. It writes only what the panel reads:
//   persona, problem (HMW + main value + stakeholder), 2 values, 8 ideas (5 team, 3 companion),
//   ratings for 3 ideas, a chosen idea with a justification, and " (בדיקה)" after the title.
// It does NOT change the stage, messages, events, badges, XP or the project's activity time.
//
//   node scripts/sample-artifacts.mjs --email you@example.com          fill it
//   node scripts/sample-artifacts.mjs --email you@example.com --undo   remove exactly that
//   node scripts/sample-artifacts.mjs --project <projectId> [--undo]   when you know the id
//   add --dry to only print what would happen (nothing is written)
//
// How the target is found: --project wins; otherwise --email (default: the first email in
// ADMIN_EMAILS) -> that user's team (the one of the active workshop) -> its project. If there is
// more than one candidate the script lists them and stops: pass --project.
//
// Safety:
//  - Refuses to run if the project already has any of the six artifacts (it never overwrites
//    real work) or is already marked "(בדיקה)".
//  - The original title and a fingerprint of everything it added are saved in the doc
//    devSampleData/{projectId} (server only; the security rules deny all client access to it).
//  - --undo deletes only the artifacts that are still exactly what the script wrote (anything the
//    team changed since is kept and reported), restores the title if it is still the marked one,
//    and removes devSampleData/{projectId}.
//
// Reads FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY from .env.local (or the
// environment). Plain Node 20+, Windows / macOS / Linux. Never calls Gemini.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { cert, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";

const ENV_FILE = fileURLToPath(new URL("../.env.local", import.meta.url));
export const TITLE_MARK = " (בדיקה)";
export const ARTIFACT_KEYS = ["persona", "problem", "values", "ideas", "ratings", "chosenIdea"];
const BACKUP_COLLECTION = "devSampleData";

// ---------------------------------------------------------------- sample data (Hebrew)

/** The six artifacts as the server would store them (epoch ms; see toFirestore for timestamps). */
export function buildSample(now, authorName) {
  const minute = 60_000;
  const at = (n) => now - (20 - n) * minute;
  const team = authorName || "הצוות";
  const idea = (n, author, text) => ({
    id: `i${n}`,
    text,
    author,
    ...(author === "team" ? { authorName: team } : {}),
    createdAt: at(n),
  });
  return {
    persona: {
      content:
        "נועה, סטודנטית שנה ב' להנדסת תעשייה וניהול, גרה אצל ההורים ונוסעת שעה לקמפוס. היא מגיעה לספרייה כדי ללמוד לקראת מבחנים, אבל מבזבזת כמעט רבע שעה בכל ביקור בחיפוש שולחן פנוי. בראיונות שערכנו עם חמישה סטודנטים כולם תיארו את אותו התסכול, ואמרו שהם מגיעים ללימוד כבר לחוצים.",
      updatedAt: at(1),
      version: 1,
    },
    problem: {
      hmw: "איך נוכל לעזור לסטודנטים למצוא מקום שקט ללמוד בספרייה בלי לבזבז זמן ולהגיע רגועים ללימודים?",
      mainValue: "חיסכון בזמן ורוגע לפני הלימוד",
      stakeholder: "סטודנטים שלומדים בספרייה לקראת מבחנים",
      updatedAt: at(3),
      version: 1,
    },
    values: {
      items: [
        { value: "חיסכון בזמן", stakeholder: "הסטודנטים", priority: 1 },
        { value: "פחות עומס ופניות בדלפק", stakeholder: "צוות הספרייה", priority: 2 },
      ],
      updatedAt: at(2),
      version: 1,
    },
    ideas: {
      items: [
        idea(1, "team", "לוח תפוסה דיגיטלי בכניסה לספרייה שמראה אילו קומות ואילו שולחנות פנויים"),
        idea(2, "team", "הזמנת שולחן מראש באפליקציה לשעתיים של לימוד"),
        idea(3, "companion", "חיישן קטן על כל שולחן שמעדכן לבד אם הוא תפוס"),
        idea(4, "team", "התראה בטלפון כשמתפנה שולחן בקומה שהסטודנט אוהב"),
        idea(5, "companion", "לפתוח כיתות ריקות ללימוד בערב כשהספרייה מלאה"),
        idea(6, "team", "שולחנות בצבעים לפי רמת שקט: שקט מוחלט, שקט יחסי וקבוצתי"),
        idea(7, "team", "חברים שבאים יחד נרשמים כקבוצה ומקבלים חדר לימוד קטן"),
        idea(8, "companion", "שעות שמורות מראש למי שמגיע מרחוק, כדי שלא יחכה בתור"),
      ],
      updatedAt: at(8),
      version: 1,
    },
    ratings: {
      items: [
        rating("i1", "high", "medium", "medium", "medium", "low"),
        rating("i4", "high", "high", "medium", "high", "medium"),
        rating("i7", "medium", "low", "medium", "high", "high"),
      ],
      updatedAt: at(14),
      version: 1,
    },
    chosenIdea: {
      ideaId: "i4",
      justification:
        "בחרנו בהתראה בטלפון כי בראיונות כל הסטודנטים אמרו שהם מבזבזים זמן בחיפוש, והתסכול הכי גדול הוא ללכת בין הקומות בלי למצוא מקום. התראה פותרת את זה בלי לשנות את הספרייה ובלי עלות גבוהה בשביל הלקוח.",
      updatedAt: at(18),
      version: 1,
    },
  };
}

function rating(ideaId, desirability, feasibility, viability, innovation, complexity) {
  return { ideaId, desirability, feasibility, viability, innovation, complexity, ratedBy: "team" };
}

/** Same convention as the app's Admin store: "*At" numbers inside maps become Timestamps;
 *  arrays are left as they are (their createdAt stays epoch ms). */
export function toFirestore(value) {
  if (Array.isArray(value) || typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => [
      key,
      key.endsWith("At") && typeof v === "number" ? Timestamp.fromMillis(v) : toFirestore(v),
    ]),
  );
}

/** Stable text of a stored artifact (Timestamps -> ms, sorted keys) to compare "still ours". */
export function fingerprint(value) {
  const normal = (v) => {
    if (v instanceof Timestamp) return v.toMillis();
    if (Array.isArray(v)) return v.map(normal);
    if (v && typeof v === "object") {
      return Object.fromEntries(
        Object.keys(v)
          .sort()
          .map((k) => [k, normal(v[k])]),
      );
    }
    return v;
  };
  return JSON.stringify(normal(value));
}

// ---------------------------------------------------------------- environment / Firestore

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  const text = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const pattern =
    /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*("(?:[^"\\]|\\[\s\S])*"|'[^']*'|[^\n]*)/gm;
  for (const match of text.matchAll(pattern)) {
    const [, key, raw] = match;
    if (process.env[key] !== undefined) continue;
    let value = raw.trim();
    if (value.startsWith('"') || value.startsWith("'")) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    process.env[key] = value;
  }
}

const normalizePrivateKey = (raw) =>
  raw
    .trim()
    .replace(/^"([\s\S]*)"$/, "$1")
    .replace(/\\n/g, "\n");

function adminDb() {
  const { FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL: clientEmail } = process.env;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  const missing = [
    !projectId && "FIREBASE_PROJECT_ID",
    !clientEmail && "FIREBASE_CLIENT_EMAIL",
    !privateKey && "FIREBASE_PRIVATE_KEY",
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new Error(`Missing ${missing.join(", ")} (in .env.local or the environment).`);
  }
  const app = initializeApp({
    projectId,
    credential: cert({ projectId, clientEmail, privateKey: normalizePrivateKey(privateKey) }),
  });
  return { db: getFirestore(app), projectId };
}

function argValue(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

// ---------------------------------------------------------------- finding the target

/** Returns { projectId, user } (user is null with --project). Throws with a clear message. */
async function findTarget(db) {
  const explicit = argValue("--project");
  if (explicit) return { projectId: explicit, user: null };

  const email = (
    argValue("--email") ??
    (process.env.ADMIN_EMAILS ?? "").split(",")[0] ??
    ""
  ).trim();
  if (!email) throw new Error("Pass --email <your email> (or --project <projectId>).");

  let users = await db.collection("users").where("email", "==", email).limit(2).get();
  if (users.empty && email !== email.toLowerCase()) {
    users = await db.collection("users").where("email", "==", email.toLowerCase()).limit(2).get();
  }
  if (users.empty) throw new Error(`No user with that email in Firestore (${email}).`);
  if (users.size > 1) throw new Error("More than one user with that email: pass --project.");
  const userDoc = users.docs[0];
  const user = { uid: userDoc.id, ...userDoc.data() };

  const teams = await db.collection("teams").where("memberIds", "array-contains", user.uid).get();
  let candidates = teams.docs.map((d) => ({ id: d.id, ...d.data() }));
  const activeId = user.activeWorkshop?.id;
  if (candidates.length > 1 && activeId) {
    const inActive = candidates.filter((t) => t.workshopId === activeId);
    if (inActive.length > 0) candidates = inActive;
  }
  if (candidates.length === 0) {
    throw new Error(
      "This user is not in any team yet. Create or join a team in Student view first.",
    );
  }
  if (candidates.length > 1) {
    const lines = candidates.map((t) => `  - project ${t.projectId}  team "${t.name}"`).join("\n");
    throw new Error(`More than one team found. Pass --project <id>:\n${lines}`);
  }
  return { projectId: candidates[0].projectId, user };
}

// ---------------------------------------------------------------- apply / undo

async function apply(db, target, dry) {
  const ref = db.doc(`projects/${target.projectId}`);
  const backupRef = db.doc(`${BACKUP_COLLECTION}/${target.projectId}`);
  await db.runTransaction(async (t) => {
    const [snap, backup] = await Promise.all([t.get(ref), t.get(backupRef)]);
    if (!snap.exists) throw new Error(`No project ${target.projectId}.`);
    const project = snap.data();
    if (target.user && !(project.memberIds ?? []).includes(target.user.uid)) {
      throw new Error("That user is not a member of the project. Nothing changed.");
    }
    const title = String(project.title ?? "");
    const existing = ARTIFACT_KEYS.filter((k) => project.artifacts?.[k] !== undefined);
    if (backup.exists || title.endsWith(TITLE_MARK)) {
      throw new Error("The sample data is already applied here. Run with --undo first.");
    }
    if (existing.length > 0) {
      throw new Error(
        `The project already has real artifacts (${existing.join(", ")}). Nothing changed.`,
      );
    }
    const firstName = String(target.user?.displayName ?? "")
      .trim()
      .split(/\s+/)[0];
    const sample = buildSample(Date.now(), firstName);
    console.log(`Project: ${target.projectId}  title: "${title}" -> "${title}${TITLE_MARK}"`);
    console.log(
      `Adds: ${ARTIFACT_KEYS.join(", ")} (8 ideas: 5 team by "${firstName || "הצוות"}", 3 companion)`,
    );
    if (dry) return;

    const update = { title: `${title}${TITLE_MARK}` };
    for (const key of ARTIFACT_KEYS) update[`artifacts.${key}`] = toFirestore(sample[key]);
    t.update(ref, update);
    t.set(backupRef, {
      originalTitle: title,
      markedTitle: `${title}${TITLE_MARK}`,
      keys: ARTIFACT_KEYS,
      fingerprints: Object.fromEntries(ARTIFACT_KEYS.map((k) => [k, fingerprint(sample[k])])),
      createdAt: Timestamp.now(),
    });
  });
  console.log(dry ? "Dry run: nothing was written." : "Done. Open the team chat (Student view).");
  if (!dry) console.log("To remove it again: add --undo to the same command.");
}

async function undo(db, target, dry) {
  const ref = db.doc(`projects/${target.projectId}`);
  const backupRef = db.doc(`${BACKUP_COLLECTION}/${target.projectId}`);
  await db.runTransaction(async (t) => {
    const [snap, backup] = await Promise.all([t.get(ref), t.get(backupRef)]);
    if (!backup.exists)
      throw new Error("Nothing to undo: no sample data was added to this project.");
    if (!snap.exists) throw new Error(`No project ${target.projectId}.`);
    const saved = backup.data();
    const project = snap.data();
    const update = {};
    const removed = [];
    const kept = [];
    for (const key of saved.keys) {
      const current = project.artifacts?.[key];
      if (current === undefined) continue;
      if (fingerprint(current) === saved.fingerprints[key]) {
        update[`artifacts.${key}`] = FieldValue.delete();
        removed.push(key);
      } else kept.push(key);
    }
    const titleBack = project.title === saved.markedTitle;
    if (titleBack) update.title = saved.originalTitle;
    console.log(`Project: ${target.projectId}`);
    console.log(`Removes: ${removed.join(", ") || "(none)"}`);
    if (kept.length > 0) console.log(`Kept (changed since, so not ours): ${kept.join(", ")}`);
    console.log(
      titleBack
        ? `Title back to: "${saved.originalTitle}"`
        : "Title was changed since: left as it is.",
    );
    if (dry) return;
    if (Object.keys(update).length > 0) t.update(ref, update);
    t.delete(backupRef);
  });
  console.log(dry ? "Dry run: nothing was written." : "Done. The sample data is removed.");
}

async function main() {
  loadEnvFile(ENV_FILE);
  const { db, projectId } = adminDb();
  const dry = process.argv.includes("--dry");
  const doUndo = process.argv.includes("--undo");
  console.log(`Firebase project: ${projectId}`);
  console.log(`Mode: ${doUndo ? "UNDO" : "FILL"}${dry ? " (dry run)" : ""}`);
  const target = await findTarget(db);
  await (doUndo ? undo : apply)(db, target, dry);
}

// Run only as a script (tests import the builders without touching Firestore).
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
