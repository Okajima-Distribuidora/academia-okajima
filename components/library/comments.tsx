"use client";
import {
  IconChevronDown,
  IconDotsVertical,
  IconEye,
  IconEyeOff,
  IconPin,
  IconThumbDown,
  IconThumbDownFilled,
  IconThumbUp,
  IconThumbUpFilled,
} from "@tabler/icons-react";
import { useState } from "react";
import { CommentTextArea } from "@/components/home/comment-text-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  useLibraryCommentCommand,
  useLibraryComments,
} from "@/hooks/queries/use-library";
import type { LibraryComment } from "@/lib/library/contracts";
import { cn } from "@/lib/utils";

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toLocaleUpperCase("pt-BR") || "U";

export function LibraryComments({
  id,
  moderator = false,
  viewerName = "Usuário",
}: {
  id: number;
  moderator?: boolean;
  viewerName?: string;
}) {
  const query = useLibraryComments(id);
  const mutation = useLibraryCommentCommand(id);
  const [text, setText] = useState("");
  const [composerActive, setComposerActive] = useState(false);
  const [reply, setReply] = useState<LibraryComment | null>(null);
  const [replyText, setReplyText] = useState("");
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  const comments = query.data?.pages.flatMap((p) => p.comments) ?? [];
  const roots = comments.filter((c) => c.parentId === null);
  async function submit(parentId: number | null) {
    const value = (parentId === null ? text : replyText).trim();
    if (!value || mutation.isPending) return;
    try {
      await mutation.mutateAsync({ action: "comment", text: value, parentId });
      if (parentId === null) {
        setText("");
        setComposerActive(false);
      } else {
        setReply(null);
        setReplyText("");
        setExpanded((current) => new Set([...current, parentId]));
      }
    } catch {
      /* The mutation error is shown below. */
    }
  }
  function renderComment(comment: LibraryComment, depth = 0): React.ReactNode {
    const replies = comments.filter((c) => c.parentId === comment.id);
    return (
      <li
        key={comment.id}
        className={cn("flex gap-3", comment.hidden && "opacity-60")}
      >
        <Avatar className={cn("shrink-0", depth ? "size-7" : "size-9")}>
          <AvatarFallback>{initials(comment.author)}</AvatarFallback>
        </Avatar>
        <div className="relative min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 pr-10 text-xs font-semibold">
            @{comment.author}
            <span className="font-normal text-muted-foreground">
              {new Date(comment.createdAt).toLocaleDateString("pt-BR")}
            </span>
            {comment.pinned && (
              <span className="inline-flex items-center gap-1 text-primary">
                <IconPin className="size-3" />
                Fixado
              </span>
            )}
            {comment.hidden && (
              <span className="text-muted-foreground">Oculto</span>
            )}
          </p>
          {moderator && (
            <div className="absolute top-0 right-0">
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-lg"
                      aria-label="Opções do comentário"
                      disabled={mutation.isPending}
                    />
                  }
                >
                  <IconDotsVertical />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-48">
                  <DropdownMenuGroup>
                    {!comment.parentId && !comment.hidden && (
                      <DropdownMenuItem
                        onClick={() =>
                          mutation.mutate({
                            action: "pin",
                            commentId: comment.id,
                            value: !comment.pinned,
                          })
                        }
                      >
                        <IconPin data-icon="inline-start" />
                        {comment.pinned ? "Desafixar" : "Fixar comentário"}
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      onClick={() =>
                        mutation.mutate({
                          action: "hide",
                          commentId: comment.id,
                          value: !comment.hidden,
                        })
                      }
                    >
                      {comment.hidden ? (
                        <IconEye data-icon="inline-start" />
                      ) : (
                        <IconEyeOff data-icon="inline-start" />
                      )}
                      {comment.hidden
                        ? "Exibir comentário"
                        : "Ocultar comentário"}
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
          <p
            className={cn(
              "mt-0.5 leading-6 whitespace-pre-wrap break-words",
              depth ? "text-sm" : "text-base",
            )}
          >
            {comment.text}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              disabled={mutation.isPending}
              aria-label="Curtir comentário"
              aria-pressed={comment.reaction === "like"}
              onClick={() =>
                mutation.mutate({
                  action: "react",
                  commentId: comment.id,
                  reaction: comment.reaction === "like" ? null : "like",
                })
              }
            >
              {comment.reaction === "like" ? (
                <IconThumbUpFilled />
              ) : (
                <IconThumbUp />
              )}
              {comment.likes ? (
                <span className="font-normal text-muted-foreground">
                  {comment.likes}
                </span>
              ) : null}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={mutation.isPending}
              aria-label="Não gostei do comentário"
              aria-pressed={comment.reaction === "dislike"}
              onClick={() =>
                mutation.mutate({
                  action: "react",
                  commentId: comment.id,
                  reaction: comment.reaction === "dislike" ? null : "dislike",
                })
              }
            >
              {comment.reaction === "dislike" ? (
                <IconThumbDownFilled />
              ) : (
                <IconThumbDown />
              )}
              {comment.dislikes ? (
                <span className="font-normal text-muted-foreground">
                  {comment.dislikes}
                </span>
              ) : null}
            </Button>
            {!comment.hidden && (
              <Button
                type="button"
                variant="ghost"
                disabled={mutation.isPending}
                onClick={() => {
                  setReply(comment);
                  setReplyText("");
                }}
              >
                Responder
              </Button>
            )}
          </div>
          {replies.length > 0 && (
            <div className="mt-2 border-l pl-4">
              <Button
                type="button"
                variant="ghost"
                className="-ml-2"
                aria-expanded={expanded.has(comment.id)}
                onClick={() =>
                  setExpanded((current) => {
                    const next = new Set(current);
                    if (next.has(comment.id)) next.delete(comment.id);
                    else next.add(comment.id);
                    return next;
                  })
                }
              >
                {replies.length}{" "}
                {replies.length === 1 ? "resposta" : "respostas"}
                <IconChevronDown
                  className={cn(expanded.has(comment.id) && "rotate-180")}
                />
              </Button>
            </div>
          )}
          {expanded.has(comment.id) && replies.length > 0 && (
            <ul
              className={cn(
                "flex flex-col gap-4",
                depth < 2 && "border-l pl-4",
              )}
              aria-label={`Respostas a ${comment.author}`}
            >
              {replies.map((c) => renderComment(c, depth + 1))}
            </ul>
          )}
          {reply?.id === comment.id && (
            <form
              className="mt-3 flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void submit(comment.id);
              }}
            >
              <CommentTextArea
                value={replyText}
                maxLength={2000}
                disabled={mutation.isPending}
                onChange={(event) => setReplyText(event.target.value)}
                placeholder={`Responder a ${comment.author}`}
                aria-label={`Responder a ${comment.author}`}
              />
              <div className="flex shrink-0 flex-col gap-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={mutation.isPending || !replyText.trim()}
                >
                  {mutation.isPending && <Spinner data-icon="inline-start" />}
                  Responder
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={mutation.isPending}
                  onClick={() => {
                    setReply(null);
                    setReplyText("");
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          )}
        </div>
      </li>
    );
  }
  return (
    <section
      className="watch-comments flex min-w-0 flex-col gap-5"
      aria-labelledby={`comments-title-${id}`}
    >
      <h2
        id={`comments-title-${id}`}
        className="text-xl font-semibold tracking-tight"
      >
        {query.isPending
          ? "Comentários"
          : `${roots.length}${query.hasNextPage ? "+" : ""} ${roots.length === 1 && !query.hasNextPage ? "comentário" : "comentários"}`}
      </h2>
      <div className="flex gap-3">
        <Avatar className="size-9 shrink-0">
          <AvatarFallback className="bg-primary text-primary-foreground">
            {initials(viewerName)}
          </AvatarFallback>
        </Avatar>
        <form
          className="min-w-0 flex-1"
          onSubmit={(event) => {
            event.preventDefault();
            void submit(null);
          }}
        >
          <FieldGroup className="gap-2">
            <Field data-disabled={mutation.isPending}>
              <FieldLabel className="sr-only" htmlFor={`library-comment-${id}`}>
                Adicionar comentário
              </FieldLabel>
              <CommentTextArea
                id={`library-comment-${id}`}
                rows={1}
                value={text}
                maxLength={2000}
                disabled={mutation.isPending}
                className="min-h-0 resize-none rounded-none border-x-0 border-t-0 border-b px-0 py-1.5 shadow-none focus-visible:border-primary focus-visible:ring-0"
                onChange={(event) => setText(event.target.value)}
                onFocus={() => setComposerActive(true)}
              />
            </Field>
            {(composerActive || text.trim()) && (
              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={mutation.isPending}
                  onClick={() => {
                    setText("");
                    setComposerActive(false);
                  }}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={mutation.isPending || !text.trim()}
                >
                  {mutation.isPending && <Spinner data-icon="inline-start" />}
                  Comentar
                </Button>
              </div>
            )}
          </FieldGroup>
        </form>
      </div>
      {mutation.error && (
        <p role="alert" className="text-sm text-destructive">
          {mutation.error.message}
        </p>
      )}
      {query.isPending && (
        <div
          role="status"
          aria-label="Carregando comentários"
          className="flex flex-col gap-5"
        >
          {[0, 1, 2].map((key) => (
            <div key={key} className="flex gap-3" aria-hidden>
              <Skeleton className="size-9 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-4 w-full" />
              </div>
            </div>
          ))}
        </div>
      )}
      {query.error && (
        <div role="alert">
          Não foi possível carregar os comentários.
          <Button
            type="button"
            variant="ghost"
            onClick={() => void query.refetch()}
          >
            Tentar novamente
          </Button>
        </div>
      )}
      {roots.length > 0 && (
        <ul className="flex flex-col gap-7" aria-label="Comentários">
          {roots.map((c) => renderComment(c))}
        </ul>
      )}
      {query.hasNextPage && (
        <Button
          type="button"
          variant="ghost"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage && <Spinner data-icon="inline-start" />}
          Carregar mais comentários
        </Button>
      )}
    </section>
  );
}
