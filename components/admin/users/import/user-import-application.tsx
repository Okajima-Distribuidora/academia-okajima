"use client";

import { IconCheck, IconFileSpreadsheet } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  UserImportApplied,
  UserImportReport,
} from "@/lib/admin/users/import/contracts";
import { cn } from "@/lib/utils";
import { UserImportCredentials } from "./user-import-credentials";

const number = (value: number) => value.toLocaleString("pt-BR");
function duration(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return seconds < 60
    ? `${seconds} s`
    : `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, "0")} s`;
}
const previewColumns = [
  { key: "fullName", label: "Nome" },
  { key: "username", label: "Usuário" },
  { key: "email", label: "E-mail" },
] as const;

export function UserImportApplication({
  fileName,
  fileSize,
  report,
  selectedCount,
  newCount,
  startedAt,
  finishedAt,
  result,
}: {
  fileName: string;
  fileSize: number;
  report: UserImportReport;
  selectedCount: number;
  newCount: number;
  startedAt: number;
  finishedAt: number | null;
  result: UserImportApplied | null;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (finishedAt !== null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [finishedAt]);
  const processingCount = selectedCount + newCount;
  const skipped = result?.ignored ?? report.totals.total - processingCount;
  const size =
    fileSize >= 1024 * 1024
      ? `${number(Math.round((fileSize / 1024 / 1024) * 10) / 10)} MB`
      : `${number(Math.max(0.1, Math.round((fileSize / 1024) * 10) / 10))} KB`;
  return (
    <section
      aria-label="Acompanhamento da aplicação"
      className="flex min-w-0 flex-col gap-6"
    >
      <div className="grid min-w-0 items-stretch gap-6 lg:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]">
        <Card className="min-w-0 gap-5 [--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(6)]">
          <CardHeader>
            <CardTitle>
              {result
                ? "Resultado da aplicação"
                : processingCount
                  ? "Processando os cadastros"
                  : "Conferindo a seleção"}
            </CardTitle>
            <CardDescription>
              {result
                ? "Confira os totais confirmados nesta aplicação."
                : processingCount
                  ? "Os novos cadastros e as atualizações serão confirmados ao final do processamento."
                  : "Os usuários desmarcados serão pulados, sem alterar seus dados."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <p
              role="status"
              aria-live="polite"
              className={cn(
                "flex items-center gap-2 text-3xl font-semibold tracking-tight",
                result ? "text-success" : "text-primary",
              )}
            >
              {result && (
                <IconCheck className="size-7 shrink-0" aria-hidden="true" />
              )}
              {result ? "Concluído" : "Em andamento"}
            </p>
            <Progress
              value={result ? 100 : null}
              aria-label="Progresso da aplicação"
              aria-valuetext={
                result
                  ? "Aplicação concluída"
                  : "Em andamento. Aguardando confirmação."
              }
              className={cn(
                "gap-0 [&_[data-slot=progress-track]]:h-2 [&_[data-slot=progress-indicator]]:w-full [&_[data-slot=progress-indicator]]:transition-none",
                result
                  ? "[&_[data-slot=progress-indicator]]:bg-success"
                  : "page-navigation-progress [&_[data-slot=progress-indicator]]:origin-left",
              )}
            />
            <dl className="grid grid-cols-2 gap-5">
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-muted-foreground">
                  {result ? "Cadastros processados" : "Cadastros a processar"}
                </dt>
                <dd className="text-xl font-medium tabular-nums">
                  {number(processingCount)}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-muted-foreground">
                  Tempo decorrido
                </dt>
                <dd
                  role="timer"
                  aria-live="off"
                  className="text-xl font-medium tabular-nums"
                >
                  {duration((finishedAt ?? now) - startedAt)}
                </dd>
              </div>
            </dl>
          </CardContent>
          <CardFooter className="mt-auto">
            <p className="text-xs text-muted-foreground">
              {result
                ? result.updated || result.created
                  ? "Os cadastros foram salvos. Os usuários pulados foram preservados."
                  : "Nenhum cadastro foi alterado nesta aplicação."
                : "Mantenha esta janela aberta até a confirmação."}
            </p>
          </CardFooter>
        </Card>
        <Card className="min-w-0 gap-4 bg-muted/20 [--card-spacing:--spacing(5)]">
          <CardHeader>
            <div className="mb-2 flex items-center justify-between gap-2">
              <Badge variant="outline">XLSX</Badge>
              <IconFileSpreadsheet
                className="size-5 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
            <CardTitle className="[overflow-wrap:anywhere]">
              {fileName}
            </CardTitle>
            <CardDescription>
              {size} · {number(report.totals.total)} linhas · 4 colunas
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-lg border bg-card">
              <Table className="table-fixed text-xs">
                <caption className="sr-only">
                  Prévia das três primeiras linhas da planilha
                </caption>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    {previewColumns.map((column) => (
                      <TableHead key={column.key} className="h-8">
                        {column.label}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.rows.slice(0, 3).map((row) => (
                    <TableRow key={row.line}>
                      {previewColumns.map((column) => (
                        <TableCell
                          key={column.key}
                          className="truncate"
                          title={row.values[column.key]}
                        >
                          {row.values[column.key] || "—"}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
          <CardFooter className="mt-auto text-xs text-muted-foreground">
            Prévia da planilha enviada
          </CardFooter>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Resumo da aplicação</CardTitle>
          <CardDescription>
            {result ? "Resultado confirmado" : "Seleção para esta aplicação"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl
            aria-label="Totais da aplicação"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
          >
            {[
              {
                label: "Linhas da planilha",
                value: report.totals.total,
                tone: "border-border bg-muted/30",
              },
              {
                label: result ? "Criados" : "A cadastrar",
                value: result ? (result.created ?? 0) : newCount,
                tone: "border-success/25 bg-success/5 text-success",
              },
              {
                label: result ? "Atualizados" : "A atualizar",
                value: result?.updated ?? selectedCount,
                tone: result
                  ? "border-success/25 bg-success/5 text-success"
                  : "border-primary/20 bg-primary/5 text-primary",
              },
              {
                label: "Sem alterações",
                value: result?.unchanged ?? null,
                tone: "border-border bg-muted/30",
              },
              {
                label: "Pulados",
                value: skipped,
                tone: "border-warning/25 bg-warning/10",
              },
            ].map((metric) => (
              <div
                key={metric.label}
                className={cn(
                  "flex min-w-0 flex-col gap-2 rounded-lg border p-4",
                  metric.tone,
                )}
              >
                <dt className="text-xs">{metric.label}</dt>
                <dd className="text-2xl font-semibold tabular-nums">
                  {metric.value === null ? "—" : number(metric.value)}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
        <CardFooter className="text-xs text-muted-foreground">
          {result
            ? `${number(skipped)} ${skipped === 1 ? "linha pulada" : "linhas puladas"}.`
            : "Os totais finais aparecerão quando o processamento terminar."}
        </CardFooter>
      </Card>
      {result && <UserImportCredentials users={result.createdUsers ?? []} />}
    </section>
  );
}
