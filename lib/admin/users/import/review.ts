import type { ImportMatch, UserImportRow } from "./contracts";

export function getUserImportUpdateTarget(
  row: UserImportRow,
  rows: UserImportRow[],
): { target: ImportMatch | null; reason: string | null } {
  if (row.matchCount !== 1 || row.matches.length !== 1)
    return {
      target: null,
      reason:
        "Os identificadores apontam para mais de um cadastro. Corrija os dados para identificar uma única pessoa.",
    };
  if (row.issues.length)
    return {
      target: null,
      reason:
        "Corrija as inconsistências desta linha antes de confirmar a atualização.",
    };
  const target = row.matches[0];
  if (
    rows.some(
      (other) =>
        other.line !== row.line &&
        other.matches.some((match) => match.id === target.id),
    )
  )
    return {
      target: null,
      reason:
        "Mais de uma linha aponta para este cadastro. Mantenha uma única linha antes de confirmar a atualização.",
    };
  return { target, reason: null };
}
