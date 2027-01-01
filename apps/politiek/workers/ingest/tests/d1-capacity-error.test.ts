import { describe, expect, it } from "vitest";
import { isD1CapacityError } from "../src/index.js";

describe("isD1CapacityError", () => {
  it("classifies the storage-cap message seen 01-01-2027", () => {
    const err = new Error("D1_ERROR: Exceeded maximum DB size");
    expect(isD1CapacityError(err)).toBe(true);
  });

  it("classifies the daily row-write limit message", () => {
    const err = new Error(
      "D1_ERROR: Your account has exceeded D1's free tier daily row write limit.",
    );
    expect(isD1CapacityError(err)).toBe(true);
  });

  it("does not classify a constraint violation as a capacity issue", () => {
    const err = new Error(
      "D1_ERROR: NOT NULL constraint failed: motions.raw_json",
    );
    expect(isD1CapacityError(err)).toBe(false);
  });

  it("does not classify a non-D1 error", () => {
    const err = new Error("ECONNRESET: socket hang up");
    expect(isD1CapacityError(err)).toBe(false);
  });

  it("handles non-Error throwables by stringifying", () => {
    expect(isD1CapacityError("D1_ERROR: Exceeded daily write limit")).toBe(true);
    expect(isD1CapacityError("random string with no match")).toBe(false);
  });
});
