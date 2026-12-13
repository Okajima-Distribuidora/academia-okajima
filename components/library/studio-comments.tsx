"use client";
import { IconArrowLeft, IconMessageCircle, IconPin } from "@tabler/icons-react";
import Link from "@/components/navigation/app-link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { StudioPageHeader } from "@/components/studio/layout/studio-page-header";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Textarea } from "@/components/ui/textarea";
import {
  useLibraryCommentCommand,
  useStudioLibraryComments,
} from "@/hooks/queries/use-library";
import type {
  LibraryComment,
  LibraryCommentsPage,
} from "@/lib/library/contracts";

export function LibraryStudioComments({
  id,
  title,
  canReply,
  initialComments,
  initialPage,
}: {
  id: number;
  title: string;
  canReply: boolean;
  initialComments: LibraryCommentsPage;
  initialPage: number;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const page = Math.min(
    100000,
    Math.max(1, Math.floor(Number(params.get("pagina")) || 1)),
  );
  const query = useStudioLibraryComments(
    id,
    page,
    initialComments,
    initialPage,
  );
  const mutation = useLibraryCommentCommand(id);
  const [replyId, setReplyId] = useState<number | null>(null);
  const [text, setText] = useState("");
  const comments = query.data?.comments ?? [];
  const current = query.data?.page ?? page;
  const totalPages = query.data?.totalPages ?? 1;
  const total = query.data?.total ?? 0;
  const href = (page: number) => `${pathname}?aba=comentarios&pagina=${page}`;
  const pages = [...new Set([1, current - 1, current, current + 1, totalPages])]
    .filter((n) => n > 0 && n <= totalPages)
    .sort((a, b) => a - b);
  const renderComment = (comment: LibraryComment): React.ReactNode => (
    <li key={comment.id} className="flex gap-4 py-5 first:pt-0">
      <Avatar>
        <AvatarFallback>
          {comment.author
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0])
            .join("")
            .toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">{comment.author}</p>
          <span className="text-xs text-muted-foreground">
            {new Date(comment.createdAt).toLocaleDateString("pt-BR")}
          </span>
          {comment.pinned && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
              <IconPin className="size-3" aria-hidden />
              Fixado
            </span>
          )}
          {comment.hidden && <Badge variant="secondary">Oculto</Badge>}
        </div>
        <p className="text-sm leading-6 whitespace-pre-wrap break-words">
          {comment.text}
        </p>
        <Badge variant="secondary" className="self-start">
          {comment.likes.toLocaleString("pt-BR")} curtidas
        </Badge>
        <div className="flex flex-wrap gap-1">
          {canReply && !comment.hidden && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setReplyId(comment.id);
                setText("");
              }}
            >
              Responder
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            disabled={mutation.isPending}
            onClick={() =>
              mutation.mutate({
                action: "hide",
                commentId: comment.id,
                value: !comment.hidden,
              })
            }
          >
            {comment.hidden ? "Restaurar" : "Ocultar"}
          </Button>
          {!comment.parentId && !comment.hidden && (
            <Button
              variant="ghost"
              size="sm"
              disabled={mutation.isPending}
              onClick={() =>
                mutation.mutate({
                  action: "pin",
                  commentId: comment.id,
                  value: !comment.pinned,
                })
              }
            >
              {comment.pinned ? "Desafixar" : "Fixar"}
            </Button>
          )}
        </div>
        {replyId === comment.id && (
          <form
            className="flex flex-col gap-3"
            onSubmit={async (event) => {
              event.preventDefault();
              try {
                await mutation.mutateAsync({
                  action: "comment",
                  parentId: comment.id,
                  text,
                });
                setReplyId(null);
                setText("");
              } catch {
                /* Error below. */
              }
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor={`library-reply-${comment.id}`}>
                  Responder a {comment.author}
                </FieldLabel>
                <Textarea
                  id={`library-reply-${comment.id}`}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  maxLength={2000}
                  required
                  disabled={mutation.isPending}
                />
              </Field>
            </FieldGroup>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setReplyId(null)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={mutation.isPending || !text.trim()}
              >
                Responder
              </Button>
            </div>
          </form>
        )}
        {comments.some((item) => item.parentId === comment.id) && (
          <ul
            className="flex flex-col divide-y"
            aria-label={`Respostas a ${comment.author}`}
          >
            {comments
              .filter((item) => item.parentId === comment.id)
              .map(renderComment)}
          </ul>
        )}
      </div>
    </li>
  );
  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <header className="sticky top-0 flex min-h-24 items-start gap-4 border-b bg-background/95 px-5 pt-5 pb-4 backdrop-blur sm:px-8 sm:pt-8 lg:px-10 lg:pt-10">
        <Button
          variant="ghost"
          size="icon-sm"
          className="lg:hidden"
          nativeButton={false}
          render={<Link href="/studio/biblioteca" />}
          aria-label="Voltar para biblioteca"
        >
          <IconArrowLeft aria-hidden />
        </Button>
        <StudioPageHeader
          title="Comentários"
          description={
            query.data
              ? `${total.toLocaleString("pt-BR")} ${total === 1 ? "comentário" : "comentários"} em ${title}`
              : title
          }
        />
      </header>
      <section className="flex w-full max-w-4xl flex-col gap-5 px-5 py-5 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
        {mutation.error && (
          <p role="alert" className="text-sm text-destructive">
            {mutation.error.message}
          </p>
        )}
        {query.isPending ? (
          <p role="status">Carregando comentários…</p>
        ) : query.error ? (
          <div role="alert">
            <p>Não foi possível carregar os comentários.</p>
            <Button variant="outline" onClick={() => void query.refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : comments.length ? (
          <>
            <ul className="flex flex-col divide-y" aria-label="Comentários">
              {comments
                .filter((item) => item.parentId === null)
                .map(renderComment)}
            </ul>
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm text-muted-foreground">
              <span>
                Página {current} de {totalPages}
              </span>
              <Pagination
                className="mx-0 w-auto"
                aria-label="Paginação de comentários"
              >
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href={href(Math.max(1, current - 1))}
                      aria-disabled={current === 1}
                      tabIndex={current === 1 ? -1 : undefined}
                      onClick={(event) => {
                        if (current === 1) event.preventDefault();
                      }}
                      scroll={false}
                    />
                  </PaginationItem>
                  {pages.flatMap((value, index) => [
                    ...(index > 0 && value - pages[index - 1] > 1
                      ? [
                          <PaginationItem key={`gap-${value}`}>
                            <PaginationEllipsis />
                          </PaginationItem>,
                        ]
                      : []),
                    <PaginationItem key={value}>
                      <PaginationLink
                        href={href(value)}
                        isActive={value === current}
                        scroll={false}
                      >
                        {value}
                      </PaginationLink>
                    </PaginationItem>,
                  ])}
                  <PaginationItem>
                    <PaginationNext
                      href={href(Math.min(totalPages, current + 1))}
                      aria-disabled={current === totalPages}
                      tabIndex={current === totalPages ? -1 : undefined}
                      onClick={(event) => {
                        if (current === totalPages) event.preventDefault();
                      }}
                      scroll={false}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </footer>
          </>
        ) : (
          <Empty className="min-h-80">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconMessageCircle aria-hidden stroke={1.7} />
              </EmptyMedia>
              <EmptyTitle>Nenhum comentário</EmptyTitle>
              <EmptyDescription>
                Os comentários publicados neste arquivo aparecerão aqui.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </section>
    </main>
  );
}
