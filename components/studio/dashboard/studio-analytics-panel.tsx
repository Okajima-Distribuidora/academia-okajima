"use client";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useStudioAnalytics } from "@/hooks/queries/use-studio-analytics";
import {
  type AnalyticsPeriod,
  type AnalyticsReport,
  analyticsPeriods,
} from "@/lib/studio/stats/analytics-contracts";

function duration(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 3600)
    .toString()
    .padStart(2, "0")}:${Math.floor((value / 60) % 60)
    .toString()
    .padStart(2, "0")}:${(value % 60).toString().padStart(2, "0")}`;
}
const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export function StudioAnalyticsPanel({
  video,
  children,
}: {
  video?: string;
  children: (
    summary: AnalyticsReport["summary"],
    period: AnalyticsPeriod,
  ) => ReactNode;
}) {
  const [period, setPeriod] = useState<AnalyticsPeriod>("28d");
  const [page, setPage] = useState(1);
  const query = useStudioAnalytics(period, page, video);
  const report = query.data;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex justify-end">
        <NativeSelect
          aria-label="Período de análise"
          value={period}
          onChange={(event) => {
            setPeriod(event.target.value as AnalyticsPeriod);
            setPage(1);
          }}
        >
          {analyticsPeriods.map((item) => (
            <NativeSelectOption key={item.value} value={item.value}>
              {item.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {query.isPending ? (
        <div
          role="status"
          aria-label="Carregando análises"
          className="flex flex-col gap-4"
        >
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : query.isError ? (
        <div role="alert" className="flex items-center gap-3">
          <p>Não foi possível carregar as análises.</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : report ? (
        <>
          {children(report.summary, period)}
          {video && (
            <section className="flex min-w-0 flex-col gap-3 pt-4">
              <div>
                <h2 className="text-lg font-semibold">
                  Pessoas que assistiram
                </h2>
                <p className="text-sm text-muted-foreground">
                  {report.viewers.toLocaleString("pt-BR")}{" "}
                  {report.viewers === 1 ? "pessoa" : "pessoas"} no período
                </p>
              </div>
              <Table>
                <TableCaption>
                  Período até {dateFormat.format(new Date(report.to))}, com
                  horas encerradas. Posição e conclusão refletem o progresso
                  atual.
                </TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead>Pessoa</TableHead>
                    {!video && <TableHead>Vídeo</TableHead>}
                    <TableHead>Tempo assistido no período</TableHead>
                    <TableHead>Parou em</TableHead>
                    <TableHead>Conclusão atual</TableHead>
                    <TableHead>Último acesso</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.rows.length ? (
                    report.rows.map((row) => (
                      <TableRow key={`${row.userId}:${row.videoId}`}>
                        <TableCell className="min-w-40 whitespace-normal">
                          {row.userName}
                        </TableCell>
                        {!video && (
                          <TableCell className="min-w-48 max-w-80 whitespace-normal">
                            <Link
                              className="hover:text-primary hover:underline"
                              href={`/studio/conteudo/${row.videoId}?aba=analises`}
                            >
                              {row.videoTitle}
                            </Link>
                          </TableCell>
                        )}
                        <TableCell className="tabular-nums">
                          {row.watchedSeconds === null
                            ? "Sem registro"
                            : duration(row.watchedSeconds)}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {row.positionSeconds === null
                            ? "Sem registro"
                            : duration(row.positionSeconds)}
                        </TableCell>
                        <TableCell>
                          {row.completed === null
                            ? "Sem registro"
                            : row.completed
                              ? "Concluído"
                              : "Em andamento"}
                        </TableCell>
                        <TableCell>
                          {row.lastWatchedAt
                            ? dateFormat.format(new Date(row.lastWatchedAt))
                            : "Sem registro"}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={video ? 5 : 6}
                        className="h-24 text-center text-muted-foreground"
                      >
                        Nenhuma pessoa registrada neste período.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              {report.total > 0 && (
                <Pagination aria-label="Paginação de espectadores">
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        href="#"
                        aria-disabled={report.page === 1}
                        tabIndex={report.page === 1 ? -1 : undefined}
                        onClick={(event) => {
                          event.preventDefault();
                          if (report.page > 1) setPage(report.page - 1);
                        }}
                      />
                    </PaginationItem>
                    <PaginationItem>
                      <PaginationLink
                        href="#"
                        isActive
                        onClick={(event) => event.preventDefault()}
                      >
                        {report.page}
                      </PaginationLink>
                    </PaginationItem>
                    <PaginationItem>
                      <span className="px-2 text-sm text-muted-foreground">
                        de {report.totalPages}
                      </span>
                    </PaginationItem>
                    <PaginationItem>
                      <PaginationNext
                        href="#"
                        aria-disabled={report.page === report.totalPages}
                        tabIndex={
                          report.page === report.totalPages ? -1 : undefined
                        }
                        onClick={(event) => {
                          event.preventDefault();
                          if (report.page < report.totalPages)
                            setPage(report.page + 1);
                        }}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              )}
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}
