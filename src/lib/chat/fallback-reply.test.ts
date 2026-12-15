import { describe, expect, it } from "vitest";
import { companionFallback } from "@/i18n/companion.he";
import { fallbackKey, fallbackReply } from "./fallback-reply";

describe("fallback reply (tools but no text)", () => {
  it("matches what was applied, most important first", () => {
    expect(fallbackKey([])).toBe("generic");
    expect(fallbackKey([{ name: "record_evidence", source: "interviews" }])).toBe("evidence");
    expect(
      fallbackKey([
        { name: "record_evidence", source: "interviews" },
        { name: "update_artifact", type: "persona", content: "נועה" },
      ]),
    ).toBe("persona");
    expect(
      fallbackKey([
        {
          name: "update_artifact",
          type: "values",
          value: "זמן",
          stakeholder: "סטודנטים",
          priority: 1,
        },
        { name: "suggest_stage_transition", to: "ideate-divergent", reason: "מוכנים" },
      ]),
    ).toBe("transition");
    expect(fallbackKey([{ name: "flag_shortcut_request", kind: "ideas" }])).toBe("shortcut");
  });

  it("every fixed reply asks exactly one question, at the end", () => {
    for (const reply of Object.values(companionFallback)) {
      expect(reply.split("?")).toHaveLength(2);
      expect(reply.trim().endsWith("?")).toBe(true);
    }
    expect(fallbackReply([])).toBe(companionFallback.generic);
  });
});
