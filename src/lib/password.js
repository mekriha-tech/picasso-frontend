// One rule for registration and change-password (picasso-backend#46): 8 to 128 characters.
// The server enforces it; this only saves a round trip. Counted in code points, like the server.
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const PASSWORD_RULES_TEXT = "Password must be at least 8 characters.";

export function passwordProblem(password) {
  const length = [...password].length;
  if (length < PASSWORD_MIN) return PASSWORD_RULES_TEXT;
  if (length > PASSWORD_MAX) return "Password must be at most 128 characters.";
  return null;
}
