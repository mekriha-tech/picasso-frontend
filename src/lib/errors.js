// The API reports errors in three shapes (see docs/API_REFERENCE.md "Error shape"):
//   {"detail": "message"}                         plain string
//   {"detail": {"field": ["msg"], "non_field_errors": ["msg"]}}   keyed by field name
//   {"detail": [{"loc": ["body", "field"], "msg": "..."}]}        FastAPI validation array
// parseDetail turns any of them into { message, fields } where `fields` maps a field name to one
// user-facing string and `message` is everything that is not tied to a field (or null).

export const PASSWORD_CHANGE_REQUIRED = "password_change_required";
const NON_FIELD = "non_field_errors";
const FALLBACK = "Something went wrong. Please try again.";

function asText(value) {
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join(" ");
  if (value === null || value === undefined) return "";
  return typeof value === "string" ? value : String(value);
}

export function parseDetail(detail) {
  const fields = {};
  const general = [];

  if (typeof detail === "string") {
    general.push(detail);
  } else if (Array.isArray(detail)) {
    for (const item of detail) {
      if (typeof item === "string") {
        general.push(item);
        continue;
      }
      const msg = asText(item?.msg).replace(/^Value error, /, "");
      if (!msg) continue;
      const loc = Array.isArray(item.loc) ? item.loc.filter((p) => p !== "body" && p !== "query") : [];
      const name = loc.length ? String(loc[loc.length - 1]) : null;
      if (name && typeof loc[loc.length - 1] === "string") fields[name] = fields[name] ? `${fields[name]} ${msg}` : msg;
      else general.push(msg);
    }
  } else if (detail && typeof detail === "object") {
    for (const [key, value] of Object.entries(detail)) {
      const text = asText(value);
      if (!text) continue;
      if (key === NON_FIELD) general.push(text);
      else fields[key] = text;
    }
  }

  const message = general.join(" ").trim() || null;
  return { message, fields };
}

// Error thrown by the API client. `message` is always a readable string; `detail` is the raw
// payload (so callers can match codes like "password_change_required"); `fields` is the parsed
// per-field map.
export class ApiError extends Error {
  constructor(status, detail) {
    const { message, fields } = parseDetail(detail);
    const text = message ?? (Object.values(fields).join(" ") || FALLBACK);
    super(text);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.fields = fields;
    this.general = message;
  }
}

export function errorMessage(err, fallback = FALLBACK) {
  return err instanceof Error && err.message ? err.message : fallback;
}
