import { authedRequest } from "./auth-api";

// "Ask a question", per picasso-backend#89.
//   POST /me/questions { message (1-2000), artwork_id? } 201; 409 at 5 unanswered questions
//   GET  /me/questions?cursor= { items: [{ id, message, artwork: {slug,title}|null,
//                               status: open|answered|closed, answer, answered_at, created_at }], next_cursor }

export const askQuestion = ({ message, artworkId }) =>
  authedRequest("/api/v1/me/questions", { body: { message, ...(artworkId && { artwork_id: artworkId }) } });

export function listQuestions({ cursor } = {}) {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return authedRequest(`/api/v1/me/questions${query}`, { method: "GET" });
}
