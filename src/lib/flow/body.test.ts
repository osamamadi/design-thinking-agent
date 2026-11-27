// Request-body parsing of the student-flow routes (docs/rooms-contract.md v2: digits-only workshop codes, room passwords).
import { describe, expect, it } from "vitest";
import {
  BodyError,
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
    const pw = { password: "  Lions-42 " };
    expect(parseTeamActionBody({ action: "create", name: "  The   Lions ", ...pw })).toEqual({
      action: "create",
      name: "The Lions",
      password: "Lions-42",
    });
    expect(parseTeamActionBody({ action: "create", name: "x".repeat(41), ...pw })).toBeNull();
    expect(parseTeamActionBody({ action: "create", name: "Lions" })).toBeNull(); // no password
    expect(parseTeamActionBody({ action: "create", name: "Lions", password: 1234 })).toBeNull();
    expect(parseTeamActionBody({ action: "join", teamId: "t1", ...pw })).toEqual({
      action: "join",
      teamId: "t1",
      password: "Lions-42",
    });
    expect(parseTeamActionBody({ action: "join", ...pw })).toBeNull();
    expect(parseTeamActionBody({ action: "join", teamId: "a/b", ...pw })).toBeNull();
    expect(parseTeamActionBody({ action: "join", teamId: "t1", teamCode: "0420" })).toBeNull();
    expect(parseTeamActionBody({ action: "set_password", ...pw })).toEqual({
      action: "set_password",
      password: "Lions-42",
    });
    // Too short / too long (after trim) is its own error, never invalid_request.
    for (const password of ["abc", "  abc  ", "x".repeat(65)]) {
      for (const body of [
        { action: "create", name: "Lions", password },
        { action: "join", teamId: "t1", password },
        { action: "set_password", password },
      ]) {
        expect(parseTeamActionBody(body)).toEqual(new BodyError("invalid_password"));
      }
    }
    // A malformed body stays invalid_request whatever the password.
    expect(parseTeamActionBody({ action: "join", teamId: "a/b", password: "abc" })).toBeNull();
    expect(parseTeamActionBody({ action: "leave" })).toEqual({ action: "leave" });
    expect(parseTeamActionBody({ action: "delete" })).toBeNull();
    expect(FLOW_ERROR_STATUS).toMatchObject({
      team_full: 409,
      name_taken: 409,
      not_found: 404,
      forbidden: 403,
      wrong_password: 403,
      invalid_password: 400,
      room_not_open: 409,
      not_in_team: 409,
      too_many_attempts: 429,
    });
  });
});
