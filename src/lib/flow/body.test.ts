// Request-body parsing of the student-flow routes (docs/rooms-contract.md: digits-only codes).
import { describe, expect, it } from "vitest";
import {
  FLOW_ERROR_STATUS,
  parseConsentBody,
  parseJoinWorkshopBody,
  parseTeamActionBody,
} from "./body";

describe("request bodies", () => {
  it("parses and normalises", () => {
    expect(parseConsentBody({ agreed: false })).toEqual({ agreed: false });
    expect(parseConsentBody({ agreed: "yes" })).toBeNull();
    expect(parseJoinWorkshopBody({ joinCode: " 012-345 " })).toEqual({ joinCode: "012345" });
    const arabic = Array.from("012345", (d) => String.fromCodePoint(0x0660 + Number(d))).join("");
    expect(parseJoinWorkshopBody({ joinCode: arabic })).toEqual({ joinCode: "012345" });
    for (const joinCode of ["", "12345", "1234567", "ABCDEF", 123456, "1".repeat(21)]) {
      expect(parseJoinWorkshopBody({ joinCode })).toBeNull();
    }
    expect(parseTeamActionBody({ action: "create", name: "  The   Lions " })).toEqual({
      action: "create",
      name: "The Lions",
    });
    expect(parseTeamActionBody({ action: "create", name: "x".repeat(41) })).toBeNull();
    expect(parseTeamActionBody({ action: "join", teamId: "t1", teamCode: " 04-20 " })).toEqual({
      action: "join",
      teamId: "t1",
      teamCode: "0420",
    });
    expect(parseTeamActionBody({ action: "join", teamCode: "0420" })).toBeNull();
    expect(parseTeamActionBody({ action: "join", teamId: "a/b", teamCode: "0420" })).toBeNull();
    expect(parseTeamActionBody({ action: "join", teamId: "t1", teamCode: "abcde" })).toBeNull();
    expect(parseTeamActionBody({ action: "join", teamId: "t1", teamCode: "12345" })).toBeNull();
    expect(parseTeamActionBody({ action: "leave" })).toEqual({ action: "leave" });
    expect(parseTeamActionBody({ action: "delete" })).toBeNull();
    expect(FLOW_ERROR_STATUS).toMatchObject({
      team_full: 409,
      not_found: 404,
      forbidden: 403,
      wrong_code: 403,
      not_in_team: 409,
      too_many_attempts: 429,
    });
  });
});
