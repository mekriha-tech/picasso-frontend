// Photos that failed to upload right after a draft was created on /studio/artworks/new. The draft
// is kept; the edit page picks these up (once) and offers a retry for just those files. Held in
// memory only: a File cannot be stored, and a reload simply loses the retry (the draft stays).
const failed = new Map(); // artwork id -> [{ file, name, error }]

export const rememberFailedUploads = (id, list) => {
  if (list.length) failed.set(id, list);
};
export const peekFailedUploads = (id) => failed.get(id) ?? [];
export const forgetFailedUploads = (id) => failed.delete(id);
