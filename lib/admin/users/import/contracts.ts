export const USER_IMPORT_LIMITS = {
  bytes: 20 * 1024 * 1024,
  expandedBytes: 96 * 1024 * 1024,
  rows: 1000,
  pageSize: 20,
  correctionsBytes: 2 * 1024 * 1024,
} as const;

export const USER_IMPORT_COLUMNS = [
  { key: "email", label: "E-mail", required: true },
  { key: "cpf", label: "CPF", required: false },
  { key: "username", label: "Usuário", required: true },
  { key: "fullName", label: "Nome completo", required: true },
] as const;

export type ImportField = (typeof USER_IMPORT_COLUMNS)[number]["key"];
export type ImportValues = Record<ImportField, string>;
export interface UserImportCorrection {
  line: number;
  values: ImportValues;
}
export type ImportStatus = "ready" | "existing" | "invalid";
export interface ImportIssue {
  field: ImportField | "row";
  message: string;
}
export interface ImportMatch {
  id: number;
  name: string;
  fields: ImportField[];
}
export interface UserImportRow {
  line: number;
  values: ImportValues;
  issues: ImportIssue[];
  status: ImportStatus;
  matches: ImportMatch[];
  matchCount: number;
}
export interface UserImportReport {
  fileName: string;
  analyzedAt: string;
  totals: Record<ImportStatus, number> & { total: number };
  rows: UserImportRow[];
}

export class UserImportError extends Error {}

export interface UserImportUpdate {
  line: number;
  targetId: number;
}
export interface UserImportApplied {
  created: number;
  createdUsers: UserImportCreated[];
  updated: number;
  unchanged: number;
  ignored: number;
}
export interface UserImportCreated {
  id: number;
  line: number;
  fullName: string;
  username: string;
  email: string;
  temporaryPassword: string;
}
export class UserImportConflictError extends UserImportError {}
