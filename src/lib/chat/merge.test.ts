import { describe, expect, it } from "vitest";
import type { ChatMessage, Message } from "@/lib/types";
import { mergeMessages } from "./merge";

const persisted: Message[] = [
  { id: "a", role: "student", text: "q1", createdAt: 100, status: "complete" },
  { id: "a_r", role: "companion", text: "r1", createdAt: 110, status: "complete" },
];

describe("mergeMessages", () => {
  it("adds an optimistic student message and a streaming reply after it", () => {
    const local: ChatMessage[] = [
      { id: "b", role: "student", text: "q2", createdAt: 50, status: "sending" },
      { id: "b_r", role: "companion", text: "par", createdAt: 10, status: "streaming" },
    ];
    expect(mergeMessages(persisted, local).map((m) => `${m.id}:${m.status}`)).toEqual([
      "b:sending",
      "b_r:streaming",
      "a:complete",
      "a_r:complete",
    ]);
  });

  it("persisted copy wins over a local sending copy", () => {
    const local: ChatMessage[] = [
      { id: "a", role: "student", text: "q1", createdAt: 1, status: "sending" },
    ];
    expect(mergeMessages(persisted, local)[0]).toEqual(persisted[0]);
  });

  it("a local failed status overrides the persisted student message", () => {
    const local: ChatMessage[] = [
      { id: "a", role: "student", text: "q1", createdAt: 1, status: "failed" },
    ];
    expect(mergeMessages(persisted, local)[0]).toMatchObject({
      id: "a",
      status: "failed",
      createdAt: 100,
    });
  });

  it("does not duplicate a reply once it is persisted", () => {
    const local: ChatMessage[] = [
      { id: "a_r", role: "companion", text: "r1", createdAt: 999, status: "complete" },
    ];
    expect(mergeMessages(persisted, local)).toHaveLength(2);
  });
});
