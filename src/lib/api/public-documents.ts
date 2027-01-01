import { apiFetch } from "./client";

export type OfficialDocument = {
  id: string;
  title: string;
  organization: string;
  published: string | null;
  lastChecked: string | null;
  url: string;
};

type DocumentPage = { documents: OfficialDocument[]; page: number; hasNext: boolean };
export type DocumentHit = { document: OfficialDocument; excerpts: string[] };

export function listOfficialDocuments(title: string, page: number, signal: AbortSignal, forGuidance = false) {
  const params = new URLSearchParams({ title, page: String(page) });
  if (forGuidance) params.set("forGuidance", "true");
  return apiFetch<DocumentPage>(`/official-documents?${params}`, { cache: "no-store", signal });
}

export function searchOfficialDocuments(question: string, signal: AbortSignal) {
  return apiFetch<DocumentHit[]>("/official-documents/search", {
    method: "POST",
    body: { question },
    signal,
    cache: "no-store",
  });
}
