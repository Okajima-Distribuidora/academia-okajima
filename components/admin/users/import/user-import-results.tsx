"use client";

import {
  IconAlertTriangle,
  IconCheck,
  IconChevronDown,
} from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  type ImportStatus,
  type ImportValues,
  USER_IMPORT_COLUMNS,
  USER_IMPORT_LIMITS,
  type UserImportReport,
  type UserImportRow,
} from "@/lib/admin/users/import/contracts";
import { normalizeImportKey } from "@/lib/admin/users/import/model";
import { getUserImportUpdateTarget } from "@/lib/admin/users/import/review";
import { cn } from "@/lib/utils";
import { UserImportRowEditor } from "./user-import-row-editor";

const labels: Record<ImportStatus, string> = {
  ready: "Sem pendências",
  existing: "Já cadastrados",
  invalid: "Com inconsistências",
};
const filters = ["all", "invalid", "existing", "ready"] as const;
type Filter = (typeof filters)[number];
const summaryColors = {
  all: "border-border bg-muted/30 text-foreground",
  ready: "border-success/20 bg-success/8 text-success",
  existing:
    "border-warning/25 bg-warning/10 text-[color-mix(in_oklch,var(--warning),var(--foreground)_35%)]",
  invalid:
    "border-destructive/20 bg-destructive/8 text-[color-mix(in_oklch,var(--destructive),var(--foreground)_15%)]",
};
const errorText =
  "text-[color-mix(in_oklch,var(--destructive),var(--foreground)_15%)]";

export function UserImportResults({
  report,
  busy,
  applying = false,
  confirmations,
  onConfirm,
  onCorrect,
  onEditingChange,
}: {
  report: UserImportReport;
  busy: boolean;
  applying?: boolean;
  confirmations: Record<number, number>;
  onConfirm: (line: number, targetId: number | null) => void;
  onCorrect: (line: number, values: ImportValues) => Promise<void>;
  onEditingChange: (editing: boolean) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editingLine, setEditingLine] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const locked = busy || applying || editingLine !== null;
  const confirmationCount = Object.keys(confirmations).length;
  const term = normalizeImportKey(search);
  const filtered = report.rows.filter(
    (row) =>
      (filter === "all" || row.status === filter) &&
      normalizeImportKey(Object.values(row.values).join(" ")).includes(term),
  );
  const pages = Math.max(
    1,
    Math.ceil(filtered.length / USER_IMPORT_LIMITS.pageSize),
  );
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice(
    (currentPage - 1) * USER_IMPORT_LIMITS.pageSize,
    currentPage * USER_IMPORT_LIMITS.pageSize,
  );
  function finishEditing() {
    setEditingLine(null);
    onEditingChange(false);
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <dl
        id="user-import-summary"
        tabIndex={-1}
        aria-label="Resumo da análise"
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        {(["all", "ready", "existing", "invalid"] as const).map((key) => (
          <div
            key={key}
            className={cn(
              "flex flex-col gap-1 rounded-xl border p-4",
              summaryColors[key],
            )}
          >
            <dt className="text-sm">
              {key === "all" ? "Linhas analisadas" : labels[key]}
            </dt>
            <dd className="text-2xl font-semibold tabular-nums">
              {key === "all" ? report.totals.total : report.totals[key]}
            </dd>
          </div>
        ))}
      </dl>
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-1 text-sm text-muted-foreground"
      >
        {applying ? (
          <p className="flex items-center gap-2">
            <Spinner />
            Aplicando as atualizações selecionadas…
          </p>
        ) : busy ? (
          <p className="flex items-center gap-2">
            <Spinner />
            Reanalisando todas as linhas…
          </p>
        ) : (
          notice && <p>{notice}</p>
        )}
        {confirmationCount > 0 && (
          <p>
            {confirmationCount}{" "}
            {confirmationCount === 1
              ? "atualização marcada"
              : "atualizações marcadas"}{" "}
            para aplicar. Clique em Aplicar atualizações para salvar no banco.
          </p>
        )}
        {report.totals.ready > 0 && (
          <p>
            {report.totals.ready}{" "}
            {report.totals.ready === 1
              ? "novo usuário será cadastrado"
              : "novos usuários serão cadastrados"}{" "}
            ao aplicar a planilha.
          </p>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <ToggleGroup
          className="w-full flex-wrap sm:w-fit"
          aria-label="Filtrar resultado da análise"
          value={[filter]}
          variant="outline"
          disabled={locked}
          onValueChange={(values) => {
            if (values.length) {
              setFilter(values[0] as Filter);
              setPage(1);
            }
          }}
        >
          {filters.map((key) => (
            <ToggleGroupItem key={key} value={key}>
              {key === "all" ? "Todos" : labels[key]}{" "}
              <span className="tabular-nums">
                {key === "all" ? report.totals.total : report.totals[key]}
              </span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Field className="sm:max-w-sm" data-disabled={locked}>
          <FieldLabel htmlFor="user-import-search" className="sr-only">
            Buscar no resultado
          </FieldLabel>
          <Input
            id="user-import-search"
            type="search"
            disabled={locked}
            placeholder="Buscar nome, e-mail, usuário ou CPF"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </Field>
      </div>
      <div className="flex flex-col gap-3">
        {visible.map((row) => (
          <ImportResultRow
            key={row.line}
            row={row}
            rows={report.rows}
            editing={editingLine === row.line}
            locked={locked}
            busy={busy}
            confirmedTarget={confirmations[row.line]}
            onConfirm={(target) => onConfirm(row.line, target)}
            onEdit={() => {
              setNotice("");
              setEditingLine(row.line);
              onEditingChange(true);
            }}
            onCancel={finishEditing}
            onSubmit={async (values) => {
              await onCorrect(row.line, values);
              finishEditing();
              setNotice(
                `Linha ${row.line} conferida. As confirmações anteriores foram limpas; revise o resultado atualizado.`,
              );
            }}
          />
        ))}
        {!visible.length && (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Nenhuma linha neste filtro</EmptyTitle>
              <EmptyDescription>
                Tente outro filtro ou termo de busca.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </div>
      <nav
        aria-label="Paginação do resultado"
        className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground"
      >
        <span>
          {filtered.length
            ? (currentPage - 1) * USER_IMPORT_LIMITS.pageSize + 1
            : 0}
          –
          {Math.min(currentPage * USER_IMPORT_LIMITS.pageSize, filtered.length)}{" "}
          de {filtered.length} linhas
        </span>
        <div className="flex items-center gap-2">
          <Button
            aria-label="Página anterior"
            variant="outline"
            disabled={locked || currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
          >
            Anterior
          </Button>
          <span className="tabular-nums">
            {currentPage} / {pages}
          </span>
          <Button
            aria-label="Próxima página"
            variant="outline"
            disabled={locked || currentPage >= pages}
            onClick={() => setPage(currentPage + 1)}
          >
            Próxima
          </Button>
        </div>
      </nav>
    </div>
  );
}

function ImportResultRow({
  row,
  rows,
  editing,
  locked,
  busy,
  confirmedTarget,
  onConfirm,
  onEdit,
  onCancel,
  onSubmit,
}: {
  row: UserImportRow;
  rows: UserImportRow[];
  editing: boolean;
  locked: boolean;
  busy: boolean;
  confirmedTarget?: number;
  onConfirm: (target: number | null) => void;
  onEdit: () => void;
  onCancel: () => void;
  onSubmit: (values: ImportValues) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const editTrigger = useRef<HTMLButtonElement>(null);
  const existing = row.status === "existing";
  const valid = row.status === "ready";
  const update = existing ? getUserImportUpdateTarget(row, rows) : null;
  const updateConfirmed = Boolean(
    update?.target && confirmedTarget === update.target.id,
  );
  const confirmId = `import-update-${row.line}`;
  return (
    <Dialog
      open={editing}
      onOpenChange={(nextOpen, details) => {
        if (busy) {
          details.cancel();
          return;
        }
        if (nextOpen) onEdit();
        else onCancel();
      }}
    >
      <Collapsible
        open={open}
        onOpenChange={setOpen}
        data-import-line={row.line}
        className={cn(
          "min-w-0 rounded-xl border",
          updateConfirmed && "border-primary/30",
        )}
      >
        <div className="flex flex-col sm:flex-row sm:items-center">
          <CollapsibleTrigger className="group flex min-h-20 min-w-0 flex-1 items-center gap-3 rounded-xl p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {valid ? (
              <IconCheck
                className="size-5 shrink-0 text-success"
                aria-hidden="true"
              />
            ) : (
              <IconAlertTriangle
                className="size-5 shrink-0 text-destructive"
                aria-hidden="true"
              />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium [overflow-wrap:anywhere]">
                  {row.values.fullName ||
                    row.values.username ||
                    "Usuário sem nome"}
                </span>
                {!valid && (
                  <Badge variant="destructive">
                    {existing ? "Já cadastrado" : "Dados inconsistentes"}
                  </Badge>
                )}
              </div>
              <span className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                Linha {row.line} · {row.values.email || "E-mail não informado"}
              </span>
              {!valid && (
                <span className={cn("text-sm", errorText)}>
                  {existing
                    ? "Usuário já cadastrado. Marque abaixo para atualizar."
                    : `${row.issues.length} ${row.issues.length === 1 ? "inconsistência encontrada" : "inconsistências encontradas"}. Corrija os dados para continuar a revisão.`}
                </span>
              )}
            </div>
            <IconChevronDown
              className="size-4 shrink-0 group-aria-expanded:rotate-180"
              aria-hidden="true"
            />
          </CollapsibleTrigger>
          {(!valid || editing) && (
            <DialogTrigger
              render={
                <Button
                  ref={editTrigger}
                  variant="outline"
                  className="mx-4 mb-4 self-end sm:ml-0 sm:mb-0 sm:self-auto"
                  disabled={locked && !editing}
                />
              }
            >
              Corrigir dados
            </DialogTrigger>
          )}
        </div>
        {existing && (
          <Field
            orientation="horizontal"
            className={cn(
              "mx-4 mb-4 w-auto rounded-lg border p-4",
              updateConfirmed
                ? "border-primary/30 bg-primary/5"
                : "border-border bg-muted/30",
            )}
            data-update-confirmed={updateConfirmed}
            data-disabled={locked || !update?.target}
          >
            <Checkbox
              id={confirmId}
              checked={updateConfirmed}
              disabled={locked || !update?.target}
              onCheckedChange={(checked) => {
                if (update?.target)
                  onConfirm(checked ? update.target.id : null);
              }}
              aria-describedby={`${confirmId}-review${!update?.target ? ` ${confirmId}-reason` : ""}`}
            />
            <FieldContent className="gap-2">
              <FieldLabel htmlFor={confirmId}>
                Atualizar com dados da planilha
              </FieldLabel>
              {!update?.target && (
                <FieldDescription id={`${confirmId}-reason`}>
                  {update?.reason}
                </FieldDescription>
              )}
              <FieldDescription id={`${confirmId}-review`}>
                Se não marcar, este usuário será pulado. Você pode continuar
                normalmente.
              </FieldDescription>
            </FieldContent>
          </Field>
        )}
        <CollapsibleContent>
          <div className="flex flex-col gap-4 border-t p-4">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {USER_IMPORT_COLUMNS.map((column) => (
                <div key={column.key} className="flex min-w-0 flex-col gap-1">
                  <dt className="text-xs text-muted-foreground">
                    {column.label}
                  </dt>
                  <dd className="text-sm [overflow-wrap:anywhere]">
                    {row.values[column.key] || "Não informado"}
                  </dd>
                </div>
              ))}
            </dl>
            {row.matchCount > 0 && (
              <Alert variant="destructive">
                <IconAlertTriangle aria-hidden="true" />
                <AlertTitle>Usuário já cadastrado</AlertTitle>
                <AlertDescription>
                  <ul className="flex flex-col gap-2">
                    {row.matches.map((match) => (
                      <li key={match.id}>
                        {match.name} (ID {match.id}) ·{" "}
                        {match.fields
                          .map(
                            (field) =>
                              USER_IMPORT_COLUMNS.find(
                                (column) => column.key === field,
                              )?.label,
                          )
                          .join(", ")}{" "}
                        já utilizado{match.fields.length > 1 ? "s" : ""}.
                      </li>
                    ))}
                  </ul>
                  {row.matchCount > row.matches.length && (
                    <p>
                      Mais {row.matchCount - row.matches.length} cadastro(s) com
                      os mesmos identificadores.
                    </p>
                  )}
                  <p>
                    A atualização usará os dados da planilha para substituir os
                    dados divergentes deste cadastro: e-mail, CPF, usuário e
                    nome completo.
                  </p>
                </AlertDescription>
              </Alert>
            )}
            {row.issues.length > 0 && (
              <Alert variant="destructive">
                <IconAlertTriangle aria-hidden="true" />
                <AlertTitle>Inconsistências encontradas</AlertTitle>
                <AlertDescription>
                  <ul className="flex list-disc flex-col gap-1 pl-4">
                    {row.issues.map((issue, index) => (
                      <li key={`${issue.field}-${index}`}>{issue.message}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
            {valid && (
              <p className="text-sm text-muted-foreground">
                Novo usuário pronto para cadastro. Será criado ao aplicar a
                planilha.
              </p>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
      <DialogContent
        data-lenis-prevent
        forceRenderOverlay
        showCloseButton={false}
        initialFocus={false}
        finalFocus={() =>
          editTrigger.current?.isConnected
            ? editTrigger.current
            : document.getElementById("user-import-summary")
        }
        overlayClassName="bg-black/30 supports-backdrop-filter:backdrop-blur-sm"
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain p-5 sm:max-w-xl sm:p-6"
      >
        <DialogHeader>
          <DialogTitle>Corrigir dados</DialogTitle>
          <DialogDescription>
            Linha {row.line} ·{" "}
            {row.values.fullName || row.values.username || "Usuário sem nome"}
          </DialogDescription>
        </DialogHeader>
        {editing && (
          <UserImportRowEditor
            row={row}
            busy={busy}
            onCancel={onCancel}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
