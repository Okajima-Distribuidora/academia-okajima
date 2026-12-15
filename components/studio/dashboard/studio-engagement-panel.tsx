"use client";

import {
  IconArrowUpRight,
  IconMessageCircle,
  IconMessages,
  IconThumbUp,
  IconUsers,
  IconVideo,
} from "@tabler/icons-react";
import Image from "next/image";
import { useState } from "react";
import Link from "@/components/navigation/app-link";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";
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
import { useStudioEngagement } from "@/hooks/queries/use-studio-engagement";
import {
  approvalRate,
  type EngagementFormat,
  type EngagementTimeFilter,
} from "@/lib/studio/stats/engagement-contracts";
import { StudioEngagementFilters } from "./studio-engagement-filters";

const number = new Intl.NumberFormat("pt-BR");
const percent = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

function NoEngagement({ conversations = false }: { conversations?: boolean }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <IconMessageCircle />
        </EmptyMedia>
        <EmptyTitle>
          {conversations
            ? "Nenhum comentário por aqui"
            : "Nenhuma interação registrada"}
        </EmptyTitle>
        <EmptyDescription>
          {conversations
            ? "Os comentários e as respostas aparecerão aqui quando forem publicados."
            : "Os conteúdos aparecerão no ranking quando receberem curtidas, comentários ou respostas."}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export function StudioEngagementPanel() {
  const [format, setFormat] = useState<EngagementFormat>("all");
  const [time, setTime] = useState<EngagementTimeFilter>({ period: "all" });
  const query = useStudioEngagement(format, time);
  const report = query.data;
  const approval = report
    ? approvalRate(report.summary.likes, report.summary.dislikes)
    : null;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Card className="gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.618fr)] lg:items-center lg:gap-x-8">
        <CardHeader>
          <CardTitle>
            <h2>Filtros</h2>
          </CardTitle>
          <CardDescription>
            Escolha o formato e o período para analisar o engajamento.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <StudioEngagementFilters
            format={format}
            time={time}
            onFormatChange={setFormat}
            onTimeChange={setTime}
          />
        </CardContent>
        {time.period !== "all" && (
          <CardFooter className="lg:col-span-2">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Comentários e respostas publicados no período. Reações refletem as
              avaliações atuais registradas ou alteradas no período.
            </p>
          </CardFooter>
        )}
      </Card>
      {query.isPending ? (
        <div
          role="status"
          aria-label="Carregando engajamento"
          className="flex flex-col gap-6"
        >
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]">
            {[0, 1].map((key) => (
              <Skeleton key={key} className="h-56 w-full" />
            ))}
          </div>
          <Skeleton className="h-80 w-full" />
        </div>
      ) : query.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p>Não foi possível carregar o engajamento.</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : report ? (
        <>
          <div className="grid items-stretch gap-6 xl:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>
                  <h2>Interações</h2>
                </CardTitle>
                <CardDescription>
                  Curtidas, comentários e respostas{" "}
                  {time.period === "all"
                    ? "acumulados"
                    : "no período selecionado"}
                  .
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <p className="text-5xl font-semibold tracking-tight tabular-nums">
                  {number.format(
                    report.summary.likes +
                      report.summary.comments +
                      report.summary.replies,
                  )}
                </p>
                <Separator />
                <dl className="grid grid-cols-3 gap-3 sm:gap-5">
                  {[
                    {
                      title: "Curtidas",
                      value: number.format(report.summary.likes),
                      icon: IconThumbUp,
                    },
                    {
                      title: "Comentários",
                      value: number.format(report.summary.comments),
                      icon: IconMessageCircle,
                    },
                    {
                      title: "Respostas",
                      value: number.format(report.summary.replies),
                      icon: IconMessages,
                    },
                  ].map((metric) => (
                    <div
                      key={metric.title}
                      className="flex min-w-0 flex-col gap-2"
                    >
                      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground sm:text-sm">
                        <metric.icon
                          className="hidden size-4 shrink-0 sm:block"
                          aria-hidden="true"
                        />
                        {metric.title}
                      </dt>
                      <dd className="text-2xl font-semibold tabular-nums">
                        {metric.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>
                  <h2>Participação</h2>
                </CardTitle>
                <CardDescription>
                  Pessoas que interagiram e aprovação dos conteúdos.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-center gap-5">
                <dl className="grid grid-cols-2 gap-5">
                  <div className="flex min-w-0 flex-col gap-2">
                    <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <IconUsers
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                      Pessoas
                    </dt>
                    <dd className="flex flex-col gap-2">
                      <span className="text-3xl font-semibold tabular-nums">
                        {number.format(report.summary.people)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Cada pessoa contada uma vez
                      </span>
                    </dd>
                  </div>
                  <div className="flex min-w-0 flex-col gap-2">
                    <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <IconThumbUp
                        className="size-4 shrink-0"
                        aria-hidden="true"
                      />
                      Aprovação
                    </dt>
                    <dd className="flex flex-col gap-2">
                      <span className="text-3xl font-semibold tabular-nums">
                        {approval === null
                          ? "—"
                          : `${percent.format(approval)}%`}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {approval === null
                          ? "Nenhuma avaliação registrada"
                          : `${number.format(report.summary.likes + report.summary.dislikes)} avaliações positivas e negativas`}
                      </span>
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          </div>
          <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>
                  <h2>Conteúdos com mais interação</h2>
                </CardTitle>
                <CardDescription>
                  Os 10 conteúdos com mais curtidas, comentários e respostas.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {report.topVideos.length ? (
                  <Table>
                    <TableCaption>
                      Avaliações negativas entram na aprovação, sem aumentar a
                      pontuação do ranking.
                    </TableCaption>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Conteúdo</TableHead>
                        <TableHead className="text-right">Curtidas</TableHead>
                        <TableHead className="text-right">
                          Comentários
                        </TableHead>
                        <TableHead className="text-right">Respostas</TableHead>
                        <TableHead className="text-right">Interações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.topVideos.map((video) => (
                        <TableRow key={video.id}>
                          <TableCell className="min-w-52 max-w-80 whitespace-normal">
                            <Link
                              href={`/studio/conteudo/${encodeURIComponent(video.publicId)}?aba=comentarios`}
                              className="flex items-center gap-3 rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                            >
                              <span className="relative hidden aspect-video w-16 shrink-0 overflow-hidden rounded-md bg-muted sm:grid sm:place-items-center">
                                {video.thumbnailUrl ? (
                                  <Image
                                    src={video.thumbnailUrl}
                                    alt=""
                                    fill
                                    sizes="64px"
                                    className="object-cover"
                                  />
                                ) : (
                                  <IconVideo
                                    className="size-5 text-muted-foreground"
                                    aria-hidden="true"
                                  />
                                )}
                              </span>
                              <span className="line-clamp-2">
                                {video.title}
                              </span>
                            </Link>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {number.format(video.likes)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {number.format(video.comments)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {number.format(video.replies)}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">
                            {number.format(video.interactions)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <NoEngagement />
                )}
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>
                  <h2>Comentários recentes</h2>
                </CardTitle>
                <CardDescription>
                  Comentários e respostas, do mais recente ao mais antigo.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {report.conversations.length ? (
                  <ul className="flex flex-col gap-5">
                    {report.conversations.map((entry, index) => (
                      <li key={`${entry.kind}:${entry.id}`} className="min-w-0">
                        <div className="flex items-start gap-3">
                          <Avatar aria-hidden="true">
                            <AvatarFallback>
                              {entry.author
                                .trim()
                                .split(/\s+/)
                                .slice(0, 2)
                                .map((part) => part[0])
                                .join("")
                                .toLocaleUpperCase("pt-BR")}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex min-w-0 flex-1 flex-col gap-3">
                            <div className="flex min-w-0 flex-col gap-2">
                              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                <p className="font-medium wrap-anywhere">
                                  {entry.author}
                                </p>
                                <time
                                  className="text-xs text-muted-foreground"
                                  dateTime={entry.createdAt}
                                >
                                  {date.format(new Date(entry.createdAt))}
                                </time>
                                {entry.kind === "reply" && (
                                  <Badge variant="secondary">Resposta</Badge>
                                )}
                              </div>
                              <p className="line-clamp-3 whitespace-pre-wrap text-base leading-relaxed wrap-anywhere">
                                {entry.text}
                              </p>
                            </div>
                            <div className="flex min-w-0 flex-col gap-1">
                              <p className="text-xs text-muted-foreground">
                                No vídeo
                              </p>
                              <Link
                                className="group flex min-h-8 items-start gap-2 rounded-sm text-sm underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                                href={`/studio/conteudo/${encodeURIComponent(entry.publicId)}?aba=comentarios`}
                                aria-label={`Ver comentários do vídeo ${entry.videoTitle}`}
                              >
                                <span className="line-clamp-2 wrap-anywhere">
                                  {entry.videoTitle}
                                </span>
                                <IconArrowUpRight
                                  className="mt-0.5 size-4 shrink-0 text-muted-foreground group-hover:text-primary"
                                  aria-hidden="true"
                                />
                              </Link>
                            </div>
                          </div>
                        </div>
                        {index < report.conversations.length - 1 && (
                          <Separator className="mt-5" />
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <NoEngagement conversations />
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
