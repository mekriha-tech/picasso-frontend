import { describe, expect, it } from "vitest";
import { ApiError, parseDetail } from "./errors";

describe("parseDetail", () => {
  it("handles a plain string", () => {
    expect(parseDetail("Current password is incorrect")).toEqual({
      message: "Current password is incorrect",
      fields: {},
    });
  });

  it("handles an object keyed by field name, with arrays or strings", () => {
    const { message, fields } = parseDetail({
      primary_medium: ["Tell us your primary medium."],
      location: "Where are you based?",
      non_field_errors: ["You can reapply on 2026-10-05."],
    });
    expect(fields).toEqual({
      primary_medium: "Tell us your primary medium.",
      location: "Where are you based?",
    });
    expect(message).toBe("You can reapply on 2026-10-05.");
  });

  it("handles FastAPI's validation array", () => {
    const { message, fields } = parseDetail([
      { loc: ["body", "new_password"], msg: "Value error, too weak", type: "value_error" },
      { loc: ["body"], msg: "Field required" },
    ]);
    expect(fields).toEqual({ new_password: "too weak" });
    expect(message).toBe("Field required");
  });

  it("copes with null, empty and odd payloads", () => {
    expect(parseDetail(null)).toEqual({ message: null, fields: {} });
    expect(parseDetail({})).toEqual({ message: null, fields: {} });
    expect(parseDetail(42)).toEqual({ message: null, fields: {} });
  });
});

describe("ApiError", () => {
  it("always has a readable message", () => {
    expect(new ApiError(400, "Nope").message).toBe("Nope");
    expect(new ApiError(422, { title: ["Required"] }).message).toBe("Required");
    expect(new ApiError(500, null).message).toBe("Something went wrong. Please try again.");
  });

  it("keeps the raw detail and parsed fields", () => {
    const err = new ApiError(403, "password_change_required");
    expect(err.status).toBe(403);
    expect(err.detail).toBe("password_change_required");
    const err2 = new ApiError(422, { year: ["Enter a year."] });
    expect(err2.fields).toEqual({ year: "Enter a year." });
  });
});
