import { describe, expect, it } from "vitest";
import { LookupError, toFailure } from "./lookupError";

describe("LookupError", () => {
  it("carries the kind, a message for people and the detail for the log", () => {
    const error = new LookupError("blocked", "HTTP 429 for https://kobo");

    expect(error).toBeInstanceOf(Error);
    expect(error.kind).toBe("blocked");
    expect(error.message).toBe(
      "Kobo is limiting lookups, try again in a few minutes",
    );
    expect(error.detail).toBe("HTTP 429 for https://kobo");
  });

  it("has a plain message for every kind, with no technical terms", () => {
    const kinds = [
      "timeout",
      "network",
      "blocked",
      "server",
      "parse",
      "rates",
    ] as const;

    for (const kind of kinds) {
      expect(new LookupError(kind).message).not.toMatch(
        /http|429|abort|fetch|error|exception/i,
      );
    }
  });
});

describe("toFailure", () => {
  it("describes a lookup error", () => {
    expect(toFailure(new LookupError("timeout", "slow"))).toEqual({
      kind: "timeout",
      message: "Kobo took too long to answer",
    });
  });

  it("doesn't leak the details of an unexpected error", () => {
    expect(toFailure(new TypeError("x is not a function"))).toEqual({
      kind: "unknown",
      message: "Something went wrong",
    });
    expect(toFailure("boom")).toEqual({
      kind: "unknown",
      message: "Something went wrong",
    });
  });
});
