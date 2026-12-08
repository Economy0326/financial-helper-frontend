import { apiFetch } from "./client";

export async function logout() {
  await apiFetch<void>("/auth/logout", { method: "POST" });
  window.dispatchEvent(new Event("fh-logout"));
}
