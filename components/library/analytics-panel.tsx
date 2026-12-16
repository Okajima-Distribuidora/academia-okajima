"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import { ChartContainer } from "@/components/ui/chart";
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
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useLibraryAnalytics } from "@/hooks/queries/use-library-analytics";
import type {
  LibraryAnalyticsMetric,
  LibraryAnalyticsReport,
} from "@/lib/library/analytics-contracts";
import {
  type AnalyticsPeriod,
  analyticsPeriods,
  formatWatchHours,
} from "@/lib/studio/stats/analytics-contracts";

const metrics = {
  views: {
    label: "Aberturas",
    description: "Sessões de abertura do PDF no período selecionado.",
  },
  downloads: {
    label: "Downloads",
    description:
      "Downloads solicitados no período. Não confirma a conclusão da transferência.",
  },
  comments: {
    label: "Comentários",
    description: "Comentários e respostas no período, exceto os ocultados.",
  },
};
const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});
function chartDate(date: string) {
  return new Intl.DateTimeFormat(
    "pt-BR",
    date.includes("T")
      ? { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }
      : { day: "numeric", month: "short", timeZone: "America/Sao_Paulo" },
  ).format(new Date(date.includes("T") ? date : `${date}T12:00:00Z`));
}

export function LibraryAnalyticsPanel({
  id,
  initialData,
}: {
  id: number;
  initialData?: LibraryAnalyticsReport;
}) {
  const [period, setPeriod] = useState<AnalyticsPeriod>("28d");
  const [page, setPage] = useState(1);
  const [metric, setMetric] = useState<LibraryAnalyticsMetric>("views");
  const query = useLibraryAnalytics(id, period, page, initialData);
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
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p>Não foi possível carregar as análises.</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : report ? (
        <>
          <Card className="pt-0">
            <ToggleGroup
              value={[metric]}
              onValueChange={(values) => {
                if (values[0] && values[0] in metrics)
                  setMetric(values[0] as LibraryAnalyticsMetric);
              }}
              spacing={0}
              aria-label="Métrica exibida no gráfico"
              className="grid w-full grid-cols-3 border-b border-border"
            >
              {(Object.keys(metrics) as LibraryAnalyticsMetric[]).map((key) => (
                <ToggleGroupItem
                  key={key}
                  value={key}
                  className="h-auto min-w-0 cursor-pointer flex-col items-center gap-1 rounded-none border-r border-border px-2 py-5 text-center last:border-r-0 aria-pressed:bg-secondary aria-pressed:text-foreground aria-pressed:hover:bg-secondary"
                >
                  <span className="text-sm text-muted-foreground">
                    {metrics[key].label}
                  </span>
                  <span className="text-xl font-semibold tabular-nums">
                    {report.summary[key].toLocaleString("pt-BR")}
                  </span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <CardContent className="flex flex-col gap-3">
              <div>
                <CardTitle>{metrics[metric].label}</CardTitle>
                <CardDescription>{metrics[metric].description}</CardDescription>
              </div>
              <ChartContainer
                config={{
                  [metric]: {
                    label: metrics[metric].label,
                    color: "var(--primary)",
                  },
                }}
                className="h-56 w-full aspect-auto"
              >
                <LineChart
                  accessibilityLayer
                  data={report.history}
                  margin={{ left: 0, right: 8, top: 8 }}
                >
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="date"
                    minTickGap={24}
                    padding={{ left: 12, right: 12 }}
                    tickLine={false}
                    tickMargin={10}
                    axisLine={false}
                    tickFormatter={chartDate}
                  />
                  <YAxis
                    orientation="right"
                    tickLine={false}
                    tickMargin={10}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      const point = payload?.[0]?.payload as
                        | LibraryAnalyticsReport["history"][number]
                        | undefined;
                      if (!active || !point) return null;
                      return (
                        <div className="grid gap-1 border bg-background px-3 py-2 text-sm shadow-sm">
                          <span className="text-muted-foreground">
                            {chartDate(point.date)}
                          </span>
                          <span className="font-medium">
                            {metrics[metric].label}:{" "}
                            {point[metric].toLocaleString("pt-BR")}
                          </span>
                        </div>
                      );
                    }}
                  />
                  <Line
                    dataKey={metric}
                    type="linear"
                    stroke={`var(--color-${metric})`}
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ChartContainer>
            </CardContent>
          </Card>
          <section className="flex min-w-0 flex-col gap-3 pt-4">
            <div>
              <h2 className="text-lg font-semibold">Atividade por pessoa</h2>
            </div>
            <Table aria-describedby="library-reading-explanation">
              <TableHeader>
                <TableRow>
                  <TableHead>Pessoa</TableHead>
                  <TableHead>Aberturas</TableHead>
                  <TableHead>Downloads</TableHead>
                  <TableHead>Comentários</TableHead>
                  <TableHead>Tempo de leitura</TableHead>
                  <TableHead>Páginas consultadas</TableHead>
                  <TableHead>Leitura</TableHead>
                  <TableHead>Última atividade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.rows.length ? (
                  report.rows.map((row) => (
                    <TableRow key={row.userId}>
                      <TableCell className="min-w-40 whitespace-normal">
                        {row.userName}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {row.views}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {row.downloads}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {row.comments}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {row.reading
                          ? formatWatchHours(row.activeMs / 3_600_000)
                          : "Sem registro"}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {row.reading
                          ? `${row.reading.consulted} de ${row.reading.pages} · v${row.reading.version}`
                          : "Sem registro"}
                      </TableCell>
                      <TableCell>
                        {!row.reading
                          ? "Sem registro"
                          : row.reading.completed
                            ? "PDF percorrido"
                            : row.reading.started
                              ? "Leitura iniciada"
                              : "Somente abriu"}
                      </TableCell>
                      <TableCell>
                        {dateFormat.format(new Date(row.lastActivityAt))}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Nenhuma atividade registrada neste período.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <p
              id="library-reading-explanation"
              className="text-sm text-muted-foreground"
            >
              Leitura estimada das sessões abertas no período: iniciada após 15
              segundos ativos; PDF percorrido após 30 segundos ativos em cada
              página. Trocar de aba ou sair da janela pausa a contagem. Páginas
              e situação referem-se à última versão consultada nesse período.
            </p>
            {report.total > 0 && (
              <Pagination aria-label="Paginação de pessoas">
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
        </>
      ) : null}
    </div>
  );
}
