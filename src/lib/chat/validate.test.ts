import { describe, expect, it } from "vitest";
import { parseChatRequestBody } from "./validate";

describe("parseChatRequestBody", () => {
  it("needs a projectId and messageId; trims the text; paste fields default to none", () => {
    expect(parseChatRequestBody({ projectId: "p1", messageId: "m1", text: "  hi " })).toEqual({
      projectId: "p1",
      messageId: "m1",
      text: "hi",
      pasted: false,
      pastedLength: 0,
    });
    expect(parseChatRequestBody({ conversationId: "c1", messageId: "m1", text: "hi" })).toBeNull();
    expect(parseChatRequestBody({ projectId: "../p", messageId: "m1", text: "hi" })).toBeNull();
    expect(parseChatRequestBody({ projectId: "p1", messageId: "m1", text: "   " })).toBeNull();
  });

  it("caps pastedLength to the text length and zeroes it when nothing was pasted", () => {
    const body = { projectId: "p1", messageId: "m1", text: "hello" };
    expect(parseChatRequestBody({ ...body, pasted: true, pastedLength: 999 })).toMatchObject({
      pasted: true,
      pastedLength: 5,
    });
    expect(parseChatRequestBody({ ...body, pasted: true, pastedLength: -3 })).toMatchObject({
      pastedLength: 0,
    });
    expect(parseChatRequestBody({ ...body, pasted: false, pastedLength: 4 })).toMatchObject({
      pasted: false,
      pastedLength: 0,
    });
    expect(parseChatRequestBody({ ...body, pasted: "yes" })).toBeNull();
  });
});
