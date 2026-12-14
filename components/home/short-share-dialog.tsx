"use client";

import {
  IconBrandReddit,
  IconBrandTelegram,
  IconBrandWhatsapp,
  IconBrandX,
  IconChevronLeft,
  IconChevronRight,
  IconMail,
  IconShare3,
  IconX,
} from "@tabler/icons-react";
import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const optionClassName =
  "flex min-w-18 shrink-0 cursor-pointer flex-col items-center gap-2.5 text-sm no-underline focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-4";
const discClassName =
  "grid size-16 place-items-center rounded-full bg-secondary text-secondary-foreground [&_svg]:size-7";

export function ShortShareDialog({
  videoId,
  title,
  onOpenChange,
}: {
  videoId: number;
  title: string;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <VideoShareDialog
      href={`/?secao=shorts&short=${encodeURIComponent(String(videoId))}`}
      title={title}
      short
      onOpenChange={onOpenChange}
    />
  );
}

export function VideoShareDialog({
  href,
  title,
  short = false,
  onOpenChange,
}: {
  href: string;
  title: string;
  short?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [url, setUrl] = useState("");
  const [nativeShare, setNativeShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const [copyError, setCopyError] = useState(false);
  const optionsRef = useRef<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState({ previous: false, next: false });
  const observeOptions = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    optionsRef.current = node;
    const update = () =>
      setEdges({
        previous: node.scrollLeft > 1,
        next: node.scrollLeft + node.clientWidth < node.scrollWidth - 1,
      });
    const observer = new ResizeObserver(update);
    observer.observe(node);
    for (const child of node.children) observer.observe(child);
    node.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", update);
      optionsRef.current = null;
    };
  }, []);

  function scrollOptions(direction: number) {
    const node = optionsRef.current;
    if (!node) return;
    node.scrollBy({
      left: direction * node.clientWidth * 0.8,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  async function copyLink() {
    linkInputRef.current?.focus({ preventScroll: true });
    linkInputRef.current?.select();
    setCopyError(false);
    setBusy(true);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      setCopyError(true);
    } finally {
      setBusy(false);
    }
  }

  async function shareNative() {
    setBusy(true);
    try {
      await navigator.share({ title, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast.add({
          title: "Não foi possível compartilhar",
          description: "Você pode copiar o link ou escolher outro aplicativo.",
          type: "error",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) {
          const link = new URL(href, window.location.origin);
          setUrl(link.toString());
          setCopyError(false);
          setNativeShare(typeof navigator.share === "function");
        }
        onOpenChange?.(open);
      }}
    >
      {short ? (
        <div className="shorts-action">
          <DialogTrigger
            render={
              <Button
                type="button"
                variant="secondary"
                size="icon-lg"
                className="shorts-action-button"
                aria-label="Compartilhar Short"
              />
            }
          >
            <IconShare3 />
          </DialogTrigger>
          <span className="shorts-action-label">Compartilhar</span>
        </div>
      ) : (
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="secondary"
              size="icon-lg"
              className="size-11 rounded-full"
              aria-label="Compartilhar vídeo"
              title="Compartilhar vídeo"
            />
          }
        >
          <IconShare3 aria-hidden="true" />
        </DialogTrigger>
      )}
      <DialogContent
        className="gap-8 p-6 sm:max-w-lg sm:p-8 motion-reduce:animate-none! motion-reduce:transition-none! [&_button:not(:disabled)]:cursor-pointer"
        showCloseButton={false}
      >
        <DialogHeader className="pr-10">
          <DialogTitle>Compartilhar</DialogTitle>
          <DialogDescription className="sr-only">
            Compartilhar {title}
          </DialogDescription>
        </DialogHeader>
        <DialogClose
          render={
            <Button
              variant="ghost"
              size="icon-lg"
              className="absolute right-4 top-4"
              aria-label="Fechar compartilhamento"
            />
          }
        >
          <IconX />
        </DialogClose>
        <div className="relative min-w-0">
          <div
            ref={observeOptions}
            role="group"
            className="flex min-w-0 gap-6 overflow-x-auto px-1 pt-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            aria-label="Opções de compartilhamento"
          >
            <a
              className={optionClassName}
              href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className={cn(discClassName, "bg-[#25d366] text-white")}>
                <IconBrandWhatsapp aria-hidden="true" />
              </span>
              <span>WhatsApp</span>
            </a>
            <a
              className={optionClassName}
              href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${title}\n${url}`)}`}
            >
              <span className={discClassName}>
                <IconMail aria-hidden="true" />
              </span>
              <span>E-mail</span>
            </a>
            {[
              {
                label: "X",
                icon: IconBrandX,
                color: "bg-black text-white",
                href: `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
              },
              {
                label: "Reddit",
                icon: IconBrandReddit,
                color: "bg-[#ff4500] text-white",
                href: `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`,
              },
              {
                label: "Telegram",
                icon: IconBrandTelegram,
                color: "bg-[#229ed9] text-white",
                href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
              },
            ].map(({ label, icon: Icon, color, href }) => (
              <a
                key={label}
                className={optionClassName}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className={cn(discClassName, color)}>
                  <Icon aria-hidden="true" />
                </span>
                <span>{label}</span>
              </a>
            ))}
            {nativeShare && (
              <div className={optionClassName}>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-lg"
                  className={discClassName}
                  aria-label="Mais opções de compartilhamento"
                  disabled={busy}
                  onClick={() => void shareNative()}
                >
                  <IconShare3 />
                </Button>
                <span>Mais opções</span>
              </div>
            )}
          </div>
          <Button
            type="button"
            variant="secondary"
            size="icon-lg"
            className="absolute -left-4 top-4 size-10 rounded-full shadow-md"
            aria-label="Opções anteriores"
            disabled={!edges.previous}
            onClick={() => scrollOptions(-1)}
          >
            <IconChevronLeft />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="icon-lg"
            className="absolute -right-4 top-4 size-10 rounded-full shadow-md"
            aria-label="Próximas opções"
            disabled={!edges.next}
            onClick={() => scrollOptions(1)}
          >
            <IconChevronRight />
          </Button>
        </div>
        <InputGroup className="h-14 rounded-2xl bg-background p-2 dark:bg-background">
          <InputGroupInput
            ref={linkInputRef}
            aria-label={short ? "Link do Short" : "Link do vídeo"}
            value={url}
            readOnly
            onFocus={(event) => event.target.select()}
            className="min-w-0 flex-1 pl-3 text-base md:text-base"
          />
          <InputGroupAddon align="inline-end">
            <Button
              className="px-5"
              type="button"
              variant="outline-transparent"
              disabled={busy}
              onClick={() => void copyLink()}
            >
              Copiar
            </Button>
          </InputGroupAddon>
        </InputGroup>
        {copyError && (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível copiar. Copie manualmente o link selecionado.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
