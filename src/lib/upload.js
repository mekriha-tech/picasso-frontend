import { API_BASE_URL, initSession, refreshSession, clearAccessToken, toApiError } from "./auth-api";

// Multipart upload with progress. fetch() cannot report upload progress, so this uses XHR.
// Same auth behaviour as authedRequest: Bearer token, one refresh + retry on 401, and the global
// "password_change_required" handler via toApiError.
//
//   uploadFile("/api/v1/...", { method: "PUT", file, onProgress: (0..1) => {}, signal })
//
// `field` is the multipart field name (the API uses "file"). `extra` adds text fields.
export async function uploadFile(path, { method = "POST", file, field = "file", extra = {}, onProgress, signal } = {}) {
  try {
    return await send(path, { method, file, field, extra, onProgress, signal });
  } catch (err) {
    if (err?.status !== 401) throw err;
    try {
      await refreshSession();
    } catch {
      clearAccessToken();
      throw err;
    }
    return send(path, { method, file, field, extra, onProgress, signal });
  }
}

async function send(path, { method, file, field, extra, onProgress, signal }) {
  const token = await initSession();
  const form = new FormData();
  form.append(field, file);
  for (const [k, v] of Object.entries(extra)) form.append(k, v);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${API_BASE_URL}${path}`);
    xhr.withCredentials = true;
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      let data = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        data = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1);
        resolve(data);
      } else {
        reject(toApiError(xhr.status, data));
      }
    };
    xhr.onerror = () => reject(new Error("Network error. Please check your connection."));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(form);
  });
}

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const IMAGE_LIMITS_TEXT = "JPEG, PNG or WebP, up to 15 MB.";

// Cheap pre-check so an obviously wrong file never leaves the browser. The server re-validates
// (it decodes the bytes), so its message wins whenever it disagrees.
export function checkImageFile(file) {
  if (!IMAGE_TYPES.includes(file.type)) return "That file is not a JPEG, PNG or WebP image.";
  if (file.size > MAX_IMAGE_BYTES) return "Image is too large. The maximum size is 15 MB.";
  return null;
}
