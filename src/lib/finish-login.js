import { loadCurrentUser, setAccessToken, setCurrentUser } from "./auth-api";
import { changePasswordPath, nextOrHome, postLoginPath, requestedNext } from "./redirect";

// What happens after any successful sign-in (password, Google, registration): store the token and
// resolve to where the visitor should go. The decision to force a password change always comes
// from must_change_password in the response, never from how they signed in.
export async function finishLogin(result) {
  setAccessToken(result.access_token);
  setCurrentUser(null);
  if (result.user?.must_change_password) return changePasswordPath(requestedNext());
  // Artists land in their studio; everyone else on home (or wherever ?next= says).
  try {
    const me = await loadCurrentUser({ force: true });
    if (me) return nextOrHome(me);
  } catch {
    // fall back to the default destination
  }
  return postLoginPath();
}
