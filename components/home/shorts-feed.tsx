"use client";

import {
  IconChevronDown,
  IconChevronUp,
  IconDeviceMobile,
  IconMessageCircle,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconRosetteDiscountCheckFilled,
  IconShare3,
  IconVolume,
  IconVolumeOff,
} from "@tabler/icons-react";
import type Player from "@vimeo/player";
import {
  AnimatePresence,
  motion,
  useIsPresent,
  useReducedMotion,
} from "motion/react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import {
  nextShortIndex,
  type ShortDetails,
  type ShortVideo,
} from "@/lib/home/shorts-contracts";
import { ShortActionsSkeleton, ShortCaptionSkeleton } from "./shorts-loading";
import { VideoComments } from "./video-comments";
import { VideoReactions } from "./video-reactions";

function timeLabel(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

export function ShortsFeed({
  videos,
  initialVideoId,
  viewerInitials,
  isStudioAdmin,
}: {
  videos: ShortVideo[];
  initialVideoId?: string;
  viewerInitials: string;
  isStudioAdmin: boolean;
}) {
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      videos.findIndex((video) => String(video.id) === initialVideoId),
    ),
  );
  const [direction, setDirection] = useState(0);
  const changing = useRef(false);
  const [transitioning, setTransitioning] = useState(false);
  const navigate = useCallback(
    (direction: number) => {
      if (
        changing.current ||
        nextShortIndex(index, direction, videos.length) === index
      )
        return;
      changing.current = true;
      setTransitioning(true);
      setDirection(direction);
      setIndex((current) => nextShortIndex(current, direction, videos.length));
    },
    [videos.length, index],
  );
  if (!videos.length)
    return (
      <main
        id="conteudo"
        tabIndex={-1}
        className="home-content flex flex-1 items-center justify-center outline-none"
      >
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconDeviceMobile />
            </EmptyMedia>
            <EmptyTitle>Nenhum Short disponível</EmptyTitle>
            <EmptyDescription>
              Os próximos vídeos aparecerão aqui assim que estiverem
              disponíveis.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </main>
    );
  return (
    <main id="conteudo" className="shorts-stage" data-lenis-prevent>
      <AnimatePresence
        initial={false}
        custom={direction}
        onExitComplete={() => {
          changing.current = false;
          setTransitioning(false);
        }}
      >
        <ShortStage
          key={videos[index].id}
          video={videos[index]}
          index={index}
          count={videos.length}
          direction={direction}
          transitioning={transitioning}
          navigate={navigate}
          viewerInitials={viewerInitials}
          isStudioAdmin={isStudioAdmin}
        />
      </AnimatePresence>
    </main>
  );
}

function ShortStage({
  video,
  index,
  count,
  navigate: changeVideo,
  direction,
  transitioning,
  viewerInitials,
  isStudioAdmin,
}: {
  video: ShortVideo;
  index: number;
  count: number;
  navigate: (direction: number) => void;
  direction: number;
  transitioning: boolean;
  viewerInitials: string;
  isStudioAdmin: boolean;
}) {
  const iframe = useRef<HTMLIFrameElement>(null);
  const player = useRef<Player | null>(null);
  const stage = useRef<HTMLElement>(null);
  const isPresent = useIsPresent();
  const reducedMotion = useReducedMotion();
  const moving = useRef(false);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const lastWheel = useRef(Date.now());
  const [details, setDetails] = useState<ShortDetails | null>(null);
  const [detailsError, setDetailsError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  async function shareVideo() {
    if (sharing) return;
    setSharing(true);
    const url = new URL("/", window.location.origin);
    url.searchParams.set("secao", "shorts");
    url.searchParams.set("short", String(video.id));
    try {
      if (navigator.share) {
        await navigator.share({ title: video.title, url: url.toString() });
      } else {
        await navigator.clipboard.writeText(url.toString());
        toast.add({
          title: "Link copiado",
          description: "Compartilhe este link para abrir o Short na academia.",
        });
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast.add({
          title: "Não foi possível compartilhar",
          description: "Tente novamente.",
          type: "error",
        });
      }
    } finally {
      setSharing(false);
    }
  }
  const [wideScreen, setWideScreen] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1200px)");
    const update = () => setWideScreen(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const commentsOpenRef = useRef(false);

  useEffect(() => {
    stage.current?.focus({ preventScroll: true });
  }, []);

  const navigate = useCallback(
    (step: number) => {
      if (
        transitioning ||
        moving.current ||
        nextShortIndex(index, step, count) === index
      )
        return;
      moving.current = true;
      void player.current?.pause().catch(() => undefined);
      changeVideo(step);
    },
    [changeVideo, count, index, transitioning],
  );

  useEffect(() => {
    const controller = new AbortController();
    setDetailsError(false);
    fetch(`/api/home/shorts/${video.id}?attempt=${retry}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data: ShortDetails = await response.json();
        if (!controller.signal.aborted) setDetails(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setDetailsError(true);
      });
    return () => controller.abort();
  }, [video.id, retry]);

  useEffect(() => {
    let disposed = false;
    let instance: Player | null = null;
    let counted = false;
    const timeout = window.setTimeout(() => {
      if (!disposed)
        setError("O vídeo demorou para carregar. Tente novamente.");
    }, 20000);
    async function setup() {
      const VimeoPlayer = (await import("@vimeo/player")).default;
      if (disposed || !iframe.current) return;
      instance = new VimeoPlayer(iframe.current);
      player.current = instance;
      instance.on("play", () => {
        if (disposed) return;
        setPlaying(true);
        setError(null);
        if (!counted) {
          counted = true;
          void fetch("/api/home/video-view", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ videoId: video.id }),
          })
            .then(async (response) => {
              if (!response.ok) throw new Error();
            })
            .catch(() => {
              counted = false;
            });
        }
      });
      instance.on("pause", () => {
        if (!disposed) setPlaying(false);
      });
      instance.on("timeupdate", ({ seconds, duration: length }) => {
        if (!disposed) {
          setPosition(seconds);
          setDuration(length);
        }
      });
      instance.on("error", () => {
        if (!disposed) setError("Não foi possível reproduzir este Short.");
      });
      await instance.ready();
      if (disposed) return;
      window.clearTimeout(timeout);
      setReady(true);
      setError(null);
      await instance.setMuted(false);
      // Autoplay rejection is normal on some devices. The play button remains available.
      if (
        !disposed &&
        !document.hidden &&
        !commentsOpenRef.current &&
        !moving.current
      )
        await instance.play().catch(() => undefined);
    }
    void setup().catch(() => {
      if (!disposed) setError("Não foi possível carregar o vídeo.");
    });
    const hide = () => {
      if (document.hidden) void instance?.pause().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", hide);
      player.current = null;
      void instance?.destroy().catch(() => undefined);
    };
  }, [video.id]);

  const togglePlay = useCallback(async () => {
    const current = player.current;
    if (!current || !ready) return;
    try {
      if (await current.getPaused()) await current.play();
      else await current.pause();
    } catch {
      setError("Toque em reproduzir para tentar novamente.");
    }
  }, [ready]);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      if (commentsOpen || event.ctrlKey || Math.abs(event.deltaY) < 25) return;
      event.preventDefault();
      if (Date.now() - lastWheel.current < 650) return;
      lastWheel.current = Date.now();
      navigate(event.deltaY > 0 ? 1 : -1);
    };
    const keydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (
        commentsOpen ||
        document.querySelector(
          '[role="dialog"][aria-modal="true"]:not([aria-hidden="true"])[data-open]',
        ) ||
        target.closest('input, textarea, select, [contenteditable="true"]')
      )
        return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        navigate(event.key === "ArrowDown" ? 1 : -1);
      }
    };
    element.addEventListener("wheel", wheel, { passive: false });
    element.addEventListener("keydown", keydown);
    return () => {
      element.removeEventListener("wheel", wheel);
      element.removeEventListener("keydown", keydown);
    };
  }, [navigate, commentsOpen]);

  return (
    <section
      ref={stage}
      aria-hidden={!isPresent}
      inert={!isPresent}
      tabIndex={-1}
      className="shorts-slide"
      data-comments-open={(commentsOpen && wideScreen) || undefined}
      data-lenis-prevent
    >
      {isPresent && details?.thumbnailUrl && (
        <Image
          className="shorts-backdrop"
          src={details.thumbnailUrl}
          alt=""
          fill
          sizes="100vw"
          aria-hidden="true"
        />
      )}
      <header
        className="shorts-heading"
        hidden={!isPresent || (commentsOpen && wideScreen)}
      >
        <span className="shorts-heading-icon" aria-hidden="true" />
        <h1 className="shimmer shimmer-duration-2500 shimmer-spread-8 shimmer-angle-20">
          Shorts
        </h1>
      </header>
      <motion.div
        className="shorts-layout"
        inert={transitioning || !isPresent}
        custom={direction}
        variants={{
          enter: (step: number) => ({
            transform: `translateY(${step * 100}%)`,
          }),
          center: { transform: "translateY(0%)" },
          exit: (step: number) => ({
            transform: `translateY(${-step * 100}%)`,
          }),
        }}
        initial="enter"
        animate="center"
        exit="exit"
        transition={{
          duration: reducedMotion ? 0 : 0.32,
          ease: [0.4, 0, 0.2, 1],
        }}
      >
        <motion.div
          layout
          className="shorts-player"
          aria-busy={!ready && !error}
          transition={{
            layout: {
              duration: reducedMotion ? 0 : 0.28,
              ease: [0.22, 1, 0.36, 1],
            },
          }}
        >
          {!ready && !error && (
            <Skeleton className="pointer-events-none absolute inset-0 size-full rounded-none" />
          )}
          <iframe
            ref={iframe}
            src={`https://player.vimeo.com/video/${video.vimeoId}?controls=0&title=0&byline=0&portrait=0&playsinline=1&loop=1&muted=0&autoplay=0`}
            title={video.title}
            allow="autoplay; fullscreen; picture-in-picture"
            tabIndex={-1}
          />
          <button
            type="button"
            className="shorts-touch-surface"
            aria-label={playing ? "Pausar vídeo" : "Reproduzir vídeo"}
            aria-disabled={!ready}
            onClick={() => void togglePlay()}
            onTouchStart={(event) => {
              const t = event.touches[0];
              gesture.current =
                event.touches.length === 1
                  ? { x: t.clientX, y: t.clientY }
                  : null;
            }}
            onTouchEnd={(event) => {
              const start = gesture.current;
              gesture.current = null;
              if (!start) return;
              const t = event.changedTouches[0];
              const dy = t.clientY - start.y;
              if (
                Math.abs(dy) > 55 &&
                Math.abs(dy) > Math.abs(t.clientX - start.x)
              ) {
                event.preventDefault();
                navigate(dy < 0 ? 1 : -1);
              }
            }}
            onTouchCancel={() => {
              gesture.current = null;
            }}
          >
            {!ready && !error ? (
              <Spinner className="size-8" />
            ) : !playing && !error ? (
              <IconPlayerPlay className="size-12" />
            ) : null}
          </button>
          <div className="shorts-controls">
            <Button
              variant="secondary"
              size="icon-lg"
              className="size-11 rounded-full"
              disabled={!ready}
              onClick={() => void togglePlay()}
              aria-label={playing ? "Pausar" : "Reproduzir"}
            >
              {playing ? <IconPlayerPause /> : <IconPlayerPlay />}
            </Button>
            <Button
              variant="secondary"
              size="icon-lg"
              className="size-11 rounded-full"
              disabled={!ready}
              aria-label={muted ? "Ativar som" : "Silenciar"}
              aria-pressed={!muted}
              onClick={() => {
                void player.current
                  ?.setMuted(!muted)
                  .then((value) => setMuted(value))
                  .catch(() => setError("Não foi possível alterar o som."));
              }}
            >
              {muted ? <IconVolumeOff /> : <IconVolume />}
            </Button>
          </div>
          {error && (
            <div className="shorts-playback-error" role="alert">
              <p>{error}</p>
              <Button
                variant="secondary"
                onClick={() => {
                  window.location.reload();
                }}
              >
                Tentar novamente
              </Button>
            </div>
          )}
          <div className="shorts-caption">
            {!details && !detailsError ? (
              <ShortCaptionSkeleton />
            ) : (
              <>
                <span className="shorts-category">
                  Academia Okajima
                  <IconRosetteDiscountCheckFilled aria-hidden="true" />
                  <span className="sr-only">Verificado</span>
                </span>
                <h2>{video.title}</h2>
                <div className="shorts-timeline">
                  <progress
                    aria-label="Progresso do vídeo"
                    value={position}
                    max={duration || 1}
                  />
                  <span>
                    {timeLabel(position)} / {timeLabel(duration)}
                  </span>
                </div>
              </>
            )}
          </div>
        </motion.div>
        <motion.aside
          layout="position"
          transition={{
            layout: {
              duration: reducedMotion ? 0 : 0.28,
              ease: [0.22, 1, 0.36, 1],
            },
          }}
          className="shorts-actions"
          aria-label="Ações do Short"
        >
          {details ? (
            <VideoReactions
              vertical
              videoId={video.id}
              initialLikesCount={details.likesCount}
              initialReaction={details.viewerReaction}
            />
          ) : detailsError ? (
            <Button variant="secondary" onClick={() => setRetry((x) => x + 1)}>
              Recarregar ações
            </Button>
          ) : (
            <ShortActionsSkeleton />
          )}
          <Sheet
            modal={!wideScreen}
            open={commentsOpen}
            onOpenChange={(open) => {
              commentsOpenRef.current = open;
              setCommentsOpen(open);
              if (open) void player.current?.pause().catch(() => undefined);
            }}
          >
            {!details && !detailsError ? (
              <div
                className="shorts-action"
                role="status"
                aria-label="Carregando comentários"
              >
                <Skeleton className="size-12 rounded-full md:size-14" />
                <Skeleton className="h-3 w-16" />
              </div>
            ) : (
              <div className="shorts-action">
                <SheetTrigger
                  render={
                    <Button
                      variant="secondary"
                      size="icon-lg"
                      className="shorts-action-button"
                      disabled={!details}
                      aria-label="Abrir comentários"
                    />
                  }
                >
                  <IconMessageCircle />
                </SheetTrigger>
                <span className="shorts-action-label">Comentários</span>
              </div>
            )}
            <SheetContent
              className="shorts-comments shorts-comments-youtube"
              side="right"
              showOverlay={!wideScreen}
              showCloseButton={false}
            >
              <SheetHeader className="sr-only">
                <SheetTitle>Comentários</SheetTitle>
                <SheetDescription>{video.title}</SheetDescription>
              </SheetHeader>
              <div className="flex min-h-0 flex-1 flex-col" data-lenis-prevent>
                {details && (
                  <VideoComments
                    variant="panel"
                    onClose={() => {
                      commentsOpenRef.current = false;
                      setCommentsOpen(false);
                    }}
                    videoId={video.id}
                    viewerInitials={viewerInitials}
                    isStudioAdmin={isStudioAdmin}
                    initialComments={details.comments.comments}
                    initialNextCursor={details.comments.nextCursor}
                  />
                )}
              </div>
            </SheetContent>
          </Sheet>
          <div className="shorts-action">
            <Button
              type="button"
              variant="secondary"
              size="icon-lg"
              className="shorts-action-button"
              aria-label="Compartilhar Short"
              disabled={sharing}
              onClick={() => void shareVideo()}
            >
              <IconShare3 />
            </Button>
            <span className="shorts-action-label">Compartilhar</span>
          </div>
        </motion.aside>
      </motion.div>
      <nav
        hidden={!isPresent || commentsOpen}
        className="shorts-navigation"
        aria-label="Navegar pelos Shorts"
      >
        <Button
          variant="secondary"
          size="icon-lg"
          className="size-11 rounded-full"
          disabled={transitioning || index === 0}
          aria-label="Short anterior"
          onClick={() => navigate(-1)}
        >
          <IconChevronUp />
        </Button>
        <Button
          variant="secondary"
          size="icon-lg"
          className="size-11 rounded-full"
          disabled={transitioning || index === count - 1}
          aria-label="Próximo Short"
          onClick={() => navigate(1)}
        >
          <IconChevronDown />
        </Button>
      </nav>
    </section>
  );
}
