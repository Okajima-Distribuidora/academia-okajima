"use client";
import {
  IconCheck,
  IconCopy,
  IconDownload,
  IconEye,
  IconEyeOff,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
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
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { FieldError } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { UserImportCreated } from "@/lib/admin/users/import/contracts";

export function UserImportCredentials({
  users,
}: {
  users: UserImportCreated[];
}) {
  const [visible, setVisible] = useState<Set<number>>(() => new Set());
  const [page, setPage] = useState(0);
  const pageSize = 20,
    pages = Math.ceil(users.length / pageSize);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const downloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
      if (downloadTimer.current) clearTimeout(downloadTimer.current);
    },
    [],
  );
  async function copyPassword(user: UserImportCreated) {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(user.temporaryPassword);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      setCopiedId(user.id);
      copyTimer.current = setTimeout(() => setCopiedId(null), 3000);
    } catch {
      setCopiedId(null);
      setCopyError(
        "Não foi possível copiar. Use o ícone de visualizar para copiar manualmente ou baixe a planilha.",
      );
    }
  }
  async function download() {
    if (downloading) return;
    setDownloading(true);
    setDownloaded(false);
    if (downloadTimer.current) clearTimeout(downloadTimer.current);
    setDownloadError(null);
    try {
      const { default: writeXlsxFile } = await import(
        "write-excel-file/browser"
      );
      const header = [
        "Nome completo",
        "E-mail",
        "Usuário",
        "Senha inicial",
      ].map((value) => ({ value, type: String, fontWeight: "bold" as const }));
      const rows = users.map((user) =>
        [user.fullName, user.email, user.username, user.temporaryPassword].map(
          (value) => ({ value, type: String, format: "@" }),
        ),
      );
      await writeXlsxFile(
        [header, ...rows],
        {
          sheet: "Acessos",
          columns: [{ width: 36 }, { width: 40 }, { width: 28 }, { width: 18 }],
          stickyRowsCount: 1,
        },
        { worker: false },
      ).toFile("acessos-usuarios.xlsx");
      setDownloaded(true);
      downloadTimer.current = setTimeout(() => setDownloaded(false), 3000);
    } catch {
      setDownloadError(
        "Não foi possível baixar os acessos. Tente novamente antes de fechar.",
      );
    } finally {
      setDownloading(false);
    }
  }
  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <CardTitle>Usuários criados</CardTitle>
          {users.length > 0 && (
            <CardDescription>
              Copie as senhas ou baixe a planilha antes de fechar. As senhas
              iniciais não serão exibidas novamente.
            </CardDescription>
          )}
        </div>
        {users.length > 0 && (
          <div className="relative w-full shrink-0 sm:w-auto">
            <Button
              variant={downloaded ? "success" : "default"}
              size="lg"
              className="w-full sm:w-auto sm:min-w-60"
              disabled={downloading}
              aria-busy={downloading}
              onClick={download}
            >
              {downloaded ? (
                <IconCheck data-icon="inline-start" aria-hidden="true" />
              ) : (
                <IconDownload data-icon="inline-start" aria-hidden="true" />
              )}
              <span aria-live="polite">
                {downloading
                  ? "Preparando acessos…"
                  : downloaded
                    ? "Download iniciado"
                    : "Baixar acessos (.xlsx)"}
              </span>
            </Button>
            {downloading && (
              <Progress
                value={null}
                aria-label="Preparando planilha de acessos"
                aria-valuetext="Preparando download"
                className="page-navigation-progress pointer-events-none absolute inset-x-2 bottom-0 h-0.5 gap-0 [&_[data-slot=progress-track]]:h-full [&_[data-slot=progress-track]]:bg-transparent [&_[data-slot=progress-indicator]]:w-full [&_[data-slot=progress-indicator]]:origin-left [&_[data-slot=progress-indicator]]:bg-primary-foreground [&_[data-slot=progress-indicator]]:transition-none"
              />
            )}
          </div>
        )}
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-4">
        {users.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Nenhum usuário criado</EmptyTitle>
              <EmptyDescription>
                Confira no resumo acima os registros atualizados ou pulados.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            {downloadError && <FieldError>{downloadError}</FieldError>}
            {copyError && <FieldError>{copyError}</FieldError>}
            <p role="status" aria-live="polite" className="sr-only">
              {copiedId !== null ? "Senha copiada." : ""}
            </p>
            <Table>
              <caption className="sr-only">
                Credenciais dos usuários criados
              </caption>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome completo</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Senha inicial</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users
                  .slice(page * pageSize, (page + 1) * pageSize)
                  .map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>{user.fullName}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{user.username}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="inline-block w-[6ch] shrink-0 font-mono tabular-nums">
                            {visible.has(user.id)
                              ? user.temporaryPassword
                              : "••••••"}
                          </span>
                          <Button
                            variant="outline"
                            size="icon-sm"
                            aria-label={
                              visible.has(user.id)
                                ? `Ocultar senha de ${user.username}`
                                : `Visualizar senha de ${user.username}`
                            }
                            title={
                              visible.has(user.id)
                                ? "Ocultar senha"
                                : "Visualizar senha"
                            }
                            aria-pressed={visible.has(user.id)}
                            onClick={() =>
                              setVisible((previous) => {
                                const next = new Set(previous);
                                if (next.has(user.id)) next.delete(user.id);
                                else next.add(user.id);
                                return next;
                              })
                            }
                          >
                            {visible.has(user.id) ? (
                              <IconEyeOff aria-hidden="true" />
                            ) : (
                              <IconEye aria-hidden="true" />
                            )}
                          </Button>
                          <Button
                            variant={
                              copiedId === user.id ? "success" : "outline"
                            }
                            size="icon-sm"
                            title={
                              copiedId === user.id
                                ? "Senha copiada"
                                : "Copiar senha"
                            }
                            aria-label={
                              copiedId === user.id
                                ? `Senha de ${user.username} copiada`
                                : `Copiar senha de ${user.username}`
                            }
                            onClick={() => copyPassword(user)}
                          >
                            {copiedId === user.id ? (
                              <IconCheck aria-hidden="true" />
                            ) : (
                              <IconCopy aria-hidden="true" />
                            )}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </>
        )}
      </CardContent>
      {users.length > 0 && (
        <CardFooter className="flex-wrap justify-between gap-3 text-xs text-muted-foreground">
          <span>
            {users.length.toLocaleString("pt-BR")}{" "}
            {users.length === 1 ? "usuário criado" : "usuários criados"}.
            Entrada por e-mail.
          </span>
          {pages > 1 && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((value) => value - 1)}
              >
                Anterior
              </Button>
              <span>
                {page + 1} / {pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page + 1 >= pages}
                onClick={() => setPage((value) => value + 1)}
              >
                Próxima
              </Button>
            </div>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
