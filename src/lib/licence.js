// The artist licence: "these works are mine and Canvico may display and promote them" (backend#108).
// The backend field is `licence_accepted` on the two submit calls. Enforcement is switched on and
// off on the backend (LICENCE_ACCEPTANCE_REQUIRED), so the checkbox never blocks by itself: it is
// sent when ticked, and only a 422 about the licence stops the submit.

export const LICENCE_LABEL = "These works are my own and I give Canvico permission to display and promote them.";

// The request body for a submit call: only when the box is ticked.
export const licenceBody = (accepted) => (accepted ? { body: { licence_accepted: true } } : {});

// The backend's words when it refuses a submit for want of the licence, else null.
export function licenceError(err) {
  if (err?.status !== 422) return null;
  if (err.fields?.licence_accepted) return err.fields.licence_accepted;
  return /licen[cs]e/i.test(err.message ?? "") ? err.message : null;
}
