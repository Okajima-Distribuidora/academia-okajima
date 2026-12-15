"use client";

import {
  IconAlertTriangle,
  IconCheck,
  IconDownload,
  IconFileSpreadsheet,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import { useLenis } from "lenis/react";
import { useEffect, useId, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import {
  useAnalyzeUserImport,
  useApplyUserImport,
  useDownloadUserImportTemplate,
} from "@/hooks/queries/use-user-import";
import {
  type ImportValues,
  USER_IMPORT_COLUMNS,
  USER_IMPORT_LIMITS,
  type UserImportApplied,
  type UserImportCorrection,
  type UserImportReport,
} from "@/lib/admin/users/import/contracts";
import { validateUserImportFile } from "@/lib/admin/users/import/file";
import { cn } from "@/lib/utils";
import { UserImportApplication } from "./user-import-application";
import { UserImportResults } from "./user-import-results";

const steps = ["Modelo", "Arquivo", "Análise", "Revisão", "Aplicar"];
const titles = [
  "Prepare a planilha",
  "Envie os dados dos usuários",
  "Analisando a planilha",
  "Revise as atualizações",
  "Aplicando cadastros",
];
const descriptions = [
  "Use o modelo para organizar os dados antes de enviar.",
  "Selecione a planilha preenchida. A análise começa apenas ao clicar em Analisar planilha.",
  "Estamos validando as linhas e comparando os identificadores com os usuários cadastrados.",
  "Os novos usuários serão cadastrados. Marque os existentes que deseja atualizar com os dados da planilha.",
  "Estamos criando os novos usuários e salvando as atualizações selecionadas.",
];

export function UserImportDialog() {
  const [open, setOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next, details) => {
        if (applying) details.cancel();
        else setOpen(next);
      }}
    >
      <DialogTrigger render={<Button variant="outline" />}>
        <IconUpload aria-hidden="true" data-icon="inline-start" />
        Importar usuários
      </DialogTrigger>
      {open && (
        <ImportWorkflow
          onClose={() => {
            if (!applying) setOpen(false);
          }}
          onApplyingChange={setApplying}
        />
      )}
    </Dialog>
  );
}

function ImportWorkflow({
  onClose,
  onApplyingChange,
}: {
  onClose: () => void;
  onApplyingChange: (value: boolean) => void;
}) {
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [report, setReport] = useState<UserImportReport | null>(null);
  const [corrections, setCorrections] = useState<UserImportCorrection[]>([]);
  const [confirmations, setConfirmations] = useState<Record<number, number>>(
    {},
  );
  const [editing, setEditing] = useState(false);
  const [applied, setApplied] = useState<UserImportApplied | null>(null);
  const nothingSelected = Boolean(
    applied &&
      (applied.created ?? 0) + applied.updated + applied.unchanged === 0,
  );
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applyTiming, setApplyTiming] = useState<{
    startedAt: number;
    finishedAt: number | null;
  } | null>(null);
  const applyController = useRef(false);
  const lenis = useLenis();
  const analysis = useAnalyzeUserImport();
  const application = useApplyUserImport();
  const selectedCount = Object.keys(confirmations).length;
  const createLines =
    report?.rows
      .filter((row) => row.status === "ready")
      .map((row) => row.line) ?? [];
  const plannedCount = createLines.length + selectedCount;
  const download = useDownloadUserImportTemplate();
  const downloadSucceeded = download.isSuccess;
  const resetDownload = download.reset;
  const downloadController = useRef<AbortController | null>(null);
  const controller = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const fileId = useId();
  const fileAccepted = Boolean(file && !error);

  useEffect(() => {
    if (!lenis || lenis.isStopped) return;
    lenis.stop();
    return () => lenis.start();
  }, [lenis]);

  useEffect(() => {
    if (!downloadSucceeded) return;
    const timer = setTimeout(resetDownload, 3000);
    return () => clearTimeout(timer);
  }, [downloadSucceeded, resetDownload]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Each step change must restore focus and scroll for keyboard and screen-reader users.
  useEffect(() => {
    heading.current?.focus();
    body.current?.scrollTo({ top: 0 });
  }, [step]);
  useEffect(
    () => () => {
      controller.current?.abort();
      downloadController.current?.abort();
    },
    [],
  );

  async function downloadTemplate() {
    if (downloadController.current) return;
    const request = new AbortController();
    downloadController.current = request;
    const timeout = setTimeout(() => request.abort(), 30000);
    try {
      await download.mutateAsync({ signal: request.signal });
    } catch {
      // The hook exposes the failure next to the button, preserving a retry.
    } finally {
      clearTimeout(timeout);
      downloadController.current = null;
    }
  }

  function selectFile(selected: File | null) {
    setApplied(null);
    setApplyError(null);
    setCorrections([]);
    setConfirmations({});
    setEditing(false);
    setReport(null);
    setError(null);
    setFile(null);
    if (!selected) return;
    try {
      validateUserImportFile(selected);
      setFile(selected);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Não foi possível selecionar o arquivo.",
      );
    }
  }

  async function analyze() {
    if (!file || analysis.isPending) return;
    const request = new AbortController();
    controller.current = request;
    const timer = setTimeout(() => request.abort(), 55000);
    setError(null);
    setReport(null);
    setConfirmations({});
    setStep(2);
    try {
      const result = await analysis.mutateAsync({
        file,
        corrections,
        signal: request.signal,
      });
      if (!request.signal.aborted) {
        setReport(result);
        setStep(3);
      }
    } catch (failure) {
      if (controller.current !== request) return;
      setError(
        request.signal.aborted
          ? "A análise excedeu o tempo disponível. Reduza a planilha e tente novamente."
          : failure instanceof Error
            ? failure.message
            : "Não foi possível analisar a planilha.",
      );
      setStep(1);
    } finally {
      clearTimeout(timer);
      if (controller.current === request) controller.current = null;
    }
  }

  async function correctRow(line: number, values: ImportValues) {
    setApplyError(null);
    if (!file || controller.current)
      throw new Error("Aguarde a análise atual.");
    const next = [
      ...corrections.filter((item) => item.line !== line),
      { line, values },
    ];
    const request = new AbortController();
    controller.current = request;
    const timer = setTimeout(() => request.abort(), 55000);
    try {
      const result = await analysis.mutateAsync({
        file,
        corrections: next,
        signal: request.signal,
      });
      if (request.signal.aborted)
        throw new Error(
          "A reanálise excedeu o tempo disponível. Tente novamente.",
        );
      setCorrections(next);
      setReport(result);
      setConfirmations({});
    } catch (failure) {
      if (request.signal.aborted)
        throw new Error(
          "A reanálise excedeu o tempo disponível. Tente novamente.",
        );
      throw failure;
    } finally {
      clearTimeout(timer);
      if (controller.current === request) controller.current = null;
    }
  }

  function cancelAnalysis() {
    controller.current?.abort();
    controller.current = null;
    analysis.reset();
    setStep(1);
  }

  async function applyUpdates() {
    if (!file || applyController.current) return;
    applyController.current = true;
    onApplyingChange(true);
    setApplyError(null);
    setStep(4);
    setApplyTiming({ startedAt: Date.now(), finishedAt: null });
    try {
      const result = await application.mutateAsync({
        file,
        corrections,
        updates: Object.entries(confirmations).map(([line, targetId]) => ({
          line: Number(line),
          targetId,
        })),
      });
      setApplied(result);
      setApplyTiming((previous) =>
        previous ? { ...previous, finishedAt: Date.now() } : null,
      );
      setConfirmations({});
      body.current?.scrollTo({ top: 0 });
      heading.current?.focus();
    } catch (failure) {
      setStep(3);
      setApplyError(
        failure instanceof Error
          ? failure.message
          : "Não foi possível confirmar a aplicação. Reanalise antes de tentar novamente.",
      );
      body.current?.scrollTo({ top: 0 });
      heading.current?.focus();
    } finally {
      applyController.current = false;
      onApplyingChange(false);
    }
  }

  return (
    <DialogContent
      data-lenis-prevent
      showCloseButton={false}
      className="flex h-[min(52rem,calc(100dvh-1.5rem))] w-[calc(100%-1.5rem)] max-w-6xl flex-col gap-0 overflow-hidden p-0 sm:max-w-6xl"
    >
      <DialogHeader className="shrink-0 border-b px-5 py-5 sm:px-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <DialogTitle>Importar usuários</DialogTitle>
            <DialogDescription>
              Organize a planilha e confira os dados antes do cadastro.
            </DialogDescription>
          </div>
          <Button
            aria-label="Fechar importação"
            size="icon-sm"
            disabled={application.isPending}
            variant="ghost"
            onClick={onClose}
          >
            <IconX />
          </Button>
        </div>
        <nav aria-label="Etapas da importação" className="mt-5">
          <ol className="grid grid-cols-5 gap-2 sm:gap-6">
            {steps.map((label, index) => (
              <li
                key={label}
                aria-current={index === step ? "step" : undefined}
                className={cn(
                  "flex min-w-0 flex-col gap-2 border-b-2 pb-3 text-xs sm:flex-row sm:items-center sm:text-sm",
                  index === step && applied
                    ? "border-success text-success"
                    : index === step
                      ? "border-primary text-primary"
                      : "border-border text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                    index < step || (index === step && applied)
                      ? "border-success bg-success text-primary-foreground"
                      : index === step &&
                          "border-primary bg-primary text-primary-foreground",
                  )}
                >
                  {index < step || (index === step && applied) ? (
                    <>
                      <IconCheck className="size-4" aria-hidden="true" />
                      <span className="sr-only">Concluída:</span>
                    </>
                  ) : (
                    index + 1
                  )}
                </span>
                <span>{label}</span>
              </li>
            ))}
          </ol>
        </nav>
      </DialogHeader>
      <div
        ref={body}
        data-import-scroll
        className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-5 py-6 sm:px-8"
      >
        <div className="flex flex-col gap-2">
          <h2
            ref={heading}
            tabIndex={-1}
            className="text-xl font-semibold tracking-tight outline-none"
          >
            {applied ? "Aplicação concluída" : titles[step]}
          </h2>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {nothingSelected
              ? "Nenhum cadastro foi criado ou atualizado. Confira as linhas puladas."
              : applied
                ? applied.created > 0
                  ? "Cadastros salvos. Baixe os acessos dos novos usuários antes de fechar."
                  : "Os cadastros selecionados foram processados com os dados da planilha."
                : step === 4 && plannedCount === 0
                  ? "Os usuários desmarcados serão pulados. Nenhum cadastro será alterado."
                  : descriptions[step]}
          </p>
        </div>
        {step === 0 && (
          <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]">
            <Card className="gap-4 [--card-spacing:--spacing(5)]">
              <CardHeader className="flex flex-row items-center gap-3">
                <IconFileSpreadsheet
                  className="size-8 text-primary"
                  aria-hidden="true"
                />
                <div>
                  <CardTitle>Modelo de cadastro</CardTitle>
                  <CardDescription>
                    Excel .xlsx · duas abas, quatro colunas
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <dl className="flex flex-col divide-y">
                  {USER_IMPORT_COLUMNS.map((column) => (
                    <div
                      key={column.key}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <dt className="text-sm">{column.label}</dt>
                      <dd>
                        <Badge variant={column.required ? "warning" : "info"}>
                          {column.required ? "Obrigatório" : "Opcional"}
                        </Badge>
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
              <CardFooter className="flex-col items-end gap-2">
                <div className="relative">
                  <Button
                    variant={downloadSucceeded ? "success" : "outline"}
                    size="lg"
                    className="min-w-60"
                    aria-busy={download.isPending}
                    disabled={download.isPending}
                    onClick={downloadTemplate}
                  >
                    {downloadSucceeded ? (
                      <IconCheck aria-hidden="true" data-icon="inline-start" />
                    ) : (
                      <IconDownload
                        aria-hidden="true"
                        data-icon="inline-start"
                      />
                    )}
                    <span aria-live="polite">
                      {download.isPending
                        ? "Preparando planilha…"
                        : downloadSucceeded
                          ? "Download iniciado"
                          : "Baixar modelo de planilha"}
                    </span>
                  </Button>
                  {download.isPending && (
                    <Progress
                      value={null}
                      aria-label="Preparando download do modelo"
                      aria-valuetext="Preparando a planilha"
                      className="page-navigation-progress pointer-events-none absolute inset-x-2 bottom-0 h-0.5 gap-0 [&_[data-slot=progress-track]]:h-full [&_[data-slot=progress-track]]:bg-transparent [&_[data-slot=progress-indicator]]:w-full [&_[data-slot=progress-indicator]]:origin-left [&_[data-slot=progress-indicator]]:transition-none"
                    />
                  )}
                </div>
                {download.isError && (
                  <FieldError className="text-right">
                    {download.error.name === "AbortError"
                      ? "A preparação demorou demais. Tente novamente."
                      : download.error.message}
                  </FieldError>
                )}
              </CardFooter>
            </Card>
            <div className="flex flex-col gap-4 text-sm">
              <h3 className="font-medium">Como preencher</h3>
              <ol className="flex list-decimal flex-col gap-3 pl-4 text-muted-foreground">
                <li>
                  Consulte a aba{" "}
                  <strong className="font-medium text-foreground">
                    Exemplos
                  </strong>{" "}
                  e preencha somente{" "}
                  <strong className="font-medium text-foreground">
                    Usuarios
                  </strong>
                  .
                </li>
                <li>
                  Uma pessoa por linha, a partir da linha 2. Mantenha os títulos
                  e informe nome e sobrenome.
                </li>
                <li>
                  O CPF é opcional. Use texto para preservar os zeros à
                  esquerda.
                </li>
                <li>
                  Envie até 1.000 usuários por arquivo, com no máximo 20 MB.
                </li>
              </ol>
              <Alert>
                <AlertTitle>Confira antes de atualizar</AlertTitle>
                <AlertDescription>
                  A análise não altera cadastros. Ao aplicar, os novos usuários
                  válidos serão criados e os existentes marcados serão
                  atualizados. Os existentes desmarcados serão pulados.
                </AlertDescription>
              </Alert>
            </div>
          </div>
        )}
        {step === 1 && (
          <FieldGroup>
            <Field
              data-invalid={Boolean(error)}
              className="data-[invalid=true]:text-foreground"
            >
              <FieldLabel htmlFor={fileId}>Planilha de usuários</FieldLabel>
              {file ? (
                <Card data-import-selected-file className="gap-4">
                  <CardHeader className="flex min-w-0 flex-row items-center gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <IconFileSpreadsheet
                        className="size-6"
                        aria-hidden="true"
                      />
                    </span>
                    <div className="flex min-w-0 flex-col gap-1">
                      <CardTitle
                        role="heading"
                        aria-level={3}
                        className="[overflow-wrap:anywhere]"
                      >
                        {file.name}
                      </CardTitle>
                      <CardDescription>
                        Planilha Excel ·{" "}
                        {(file.size / 1024).toLocaleString("pt-BR", {
                          maximumFractionDigits: 1,
                        })}{" "}
                        KB
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardFooter className="flex-wrap justify-between gap-3">
                    <p
                      role="status"
                      aria-live="polite"
                      className={cn(
                        "flex items-center gap-2 text-sm",
                        fileAccepted ? "text-success" : "text-muted-foreground",
                      )}
                    >
                      {fileAccepted && (
                        <IconCheck
                          className="size-4 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      {fileAccepted
                        ? "Pronta para análise"
                        : "Confira o alerta abaixo"}
                    </p>
                    <Button
                      variant="outline"
                      aria-describedby={`${fileId}-help${error ? ` ${fileId}-error` : ""}`}
                      onClick={() => input.current?.click()}
                    >
                      Selecionar outra planilha
                    </Button>
                  </CardFooter>
                </Card>
              ) : (
                <div
                  data-import-dropzone
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={(event) => {
                    if (
                      !event.currentTarget.contains(event.relatedTarget as Node)
                    )
                      setDragging(false);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    if (event.dataTransfer.files.length !== 1) {
                      setError("Envie uma planilha por vez.");
                      setFile(null);
                      setReport(null);
                    } else selectFile(event.dataTransfer.files[0]);
                  }}
                  className={cn(
                    "flex flex-col items-center gap-4 rounded-xl border-2 px-5 py-10 text-center",
                    error
                      ? "border-dashed border-destructive/60 bg-destructive/5"
                      : dragging
                        ? "border-dashed border-primary bg-primary/5"
                        : "border-dashed border-border bg-muted/20",
                  )}
                >
                  <IconUpload
                    className="size-9 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex max-w-full flex-col gap-1"
                  >
                    <p className="font-medium [overflow-wrap:anywhere]">
                      Arraste sua planilha para cá
                    </p>
                    <p className="text-sm text-muted-foreground">
                      ou escolha um arquivo no seu computador
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    aria-describedby={`${fileId}-help${error ? ` ${fileId}-error` : ""}`}
                    onClick={() => input.current?.click()}
                  >
                    Escolher planilha
                  </Button>
                </div>
              )}
              <Input
                ref={input}
                id={fileId}
                type="file"
                tabIndex={-1}
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                aria-invalid={Boolean(error)}
                aria-describedby={`${fileId}-help${error ? ` ${fileId}-error` : ""}`}
                onChange={(event) => {
                  selectFile(event.target.files?.[0] ?? null);
                  event.target.value = "";
                }}
              />
              <FieldDescription id={`${fileId}-help`}>
                Arquivo .xlsx de até 20 MB, com no máximo{" "}
                {USER_IMPORT_LIMITS.rows.toLocaleString("pt-BR")} usuários. O
                envio não cadastra pessoas.
              </FieldDescription>
              {error && (
                <Alert
                  id={`${fileId}-error`}
                  variant="destructive"
                  className="border-destructive/20 bg-destructive/5"
                >
                  <IconAlertTriangle aria-hidden="true" />
                  <AlertTitle>Confira o arquivo</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </Field>
          </FieldGroup>
        )}
        {step === 2 && (
          <div
            role="status"
            aria-live="polite"
            className="flex min-h-56 flex-col items-center justify-center gap-4 rounded-xl border bg-muted/20 p-6 text-center"
          >
            <Spinner className="size-8 text-primary" />
            <p className="font-medium">
              Conferindo dados e usuários existentes…
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              Aguarde a conclusão para ver o resultado de cada linha. Nenhum
              cadastro está sendo alterado.
            </p>
          </div>
        )}
        {step === 3 && report && (
          <>
            <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
              {report.fileName} ·{" "}
              {new Date(report.analyzedAt).toLocaleString("pt-BR")}
            </p>
            {applyError && (
              <Alert variant="destructive">
                <IconAlertTriangle aria-hidden="true" />
                <AlertTitle>Não foi possível confirmar a aplicação</AlertTitle>
                <AlertDescription>
                  <p>{applyError}</p>
                  <p>
                    Suas seleções foram mantidas. Confira os dados antes de
                    tentar novamente.
                  </p>
                </AlertDescription>
              </Alert>
            )}
            <UserImportResults
              report={report}
              busy={analysis.isPending}
              applying={application.isPending}
              confirmations={confirmations}
              onEditingChange={setEditing}
              onCorrect={correctRow}
              onConfirm={(line, targetId) =>
                setConfirmations((previous) => {
                  const next = { ...previous };
                  if (targetId === null) delete next[line];
                  else next[line] = targetId;
                  return next;
                })
              }
            />
          </>
        )}
        {step === 4 && file && report && applyTiming && (
          <UserImportApplication
            fileName={file.name}
            fileSize={file.size}
            report={report}
            selectedCount={
              applied ? applied.updated + applied.unchanged : selectedCount
            }
            newCount={applied ? (applied.created ?? 0) : createLines.length}
            startedAt={applyTiming.startedAt}
            finishedAt={applyTiming.finishedAt}
            result={applied}
          />
        )}
      </div>
      <footer className="flex shrink-0 flex-col-reverse gap-3 border-t bg-muted/30 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p className="text-center text-xs text-muted-foreground sm:text-left">
          {application.isPending
            ? "Aplicando os cadastros. Aguarde a confirmação."
            : applied
              ? applied.created
                ? "Cadastros salvos. Baixe os acessos antes de fechar."
                : applied.updated
                  ? "Cadastros salvos no banco."
                  : "Nenhum cadastro foi alterado."
              : "Novos usuários serão criados. Existentes marcados serão atualizados; desmarcados serão pulados."}
        </p>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {step === 0 && (
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
          )}
          {(step === 1 || step === 3 || (step === 4 && applied)) && (
            <Button
              variant="outline"
              disabled={editing || analysis.isPending || application.isPending}
              onClick={() => {
                setError(null);
                setApplied(null);
                setApplyError(null);
                setConfirmations({});
                setStep(step === 1 ? 0 : 1);
              }}
            >
              {step === 4
                ? "Conferir outro arquivo"
                : step === 3
                  ? "Voltar ao arquivo"
                  : "Voltar"}
            </Button>
          )}
          {step === 0 && <Button onClick={() => setStep(1)}>Continuar</Button>}
          {step === 1 && (
            <Button disabled={!file || analysis.isPending} onClick={analyze}>
              Analisar planilha
            </Button>
          )}
          {step === 2 && (
            <Button variant="outline" onClick={cancelAnalysis}>
              Cancelar análise
            </Button>
          )}
          {step === 3 && (
            <>
              {plannedCount > 0 && (
                <Button
                  variant="outline"
                  disabled={
                    editing || analysis.isPending || application.isPending
                  }
                  onClick={onClose}
                >
                  Fechar
                </Button>
              )}
              <Button
                disabled={
                  editing || analysis.isPending || application.isPending
                }
                onClick={applyUpdates}
              >
                {application.isPending && (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                )}
                {application.isPending
                  ? "Aplicando…"
                  : createLines.length > 0
                    ? `Aplicar ${plannedCount} ${plannedCount === 1 ? "cadastro" : "cadastros"}`
                    : selectedCount > 0
                      ? `Aplicar ${selectedCount} ${selectedCount === 1 ? "atualização" : "atualizações"}`
                      : "Prosseguir para aplicação"}
              </Button>
            </>
          )}
          {step === 4 && (
            <Button disabled={application.isPending} onClick={onClose}>
              {application.isPending && (
                <Spinner data-icon="inline-start" aria-hidden="true" />
              )}
              {application.isPending ? "Aplicando…" : "Concluir"}
            </Button>
          )}
        </div>
      </footer>
    </DialogContent>
  );
}
