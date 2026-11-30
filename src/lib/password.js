// Same rule and copy as signup (SignupForm). The server applies the same policy; this only
// saves a round trip.
export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
export const PASSWORD_RULES_TEXT =
  "Password must be at least 8 characters and include a lowercase letter, uppercase letter, and digit.";
