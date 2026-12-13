export type LibraryPublicationIssue = "title" | "classification" | "pdf";

export const libraryPublicationIssueLabels: Record<
  LibraryPublicationIssue,
  string
> = {
  title: "Informe um título.",
  classification: "Selecione uma subcategoria ativa em uma categoria ativa.",
  pdf: "Envie um PDF disponível.",
};

// Readiness is derived from current content; legacy publication history stays intact.
export function libraryPublicationIssues({
  title,
  classified,
  versionId,
}: {
  title: string;
  classified: boolean;
  versionId: string | null;
}): LibraryPublicationIssue[] {
  const issues: LibraryPublicationIssue[] = [];
  if (!title.trim()) issues.push("title");
  if (!classified) issues.push("classification");
  if (!versionId) issues.push("pdf");
  return issues;
}
