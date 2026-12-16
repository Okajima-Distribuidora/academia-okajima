"use client";

import {
  IconFileUpload,
  IconMenu2,
  IconPlus,
  IconSearch,
  IconVideoPlus,
} from "@tabler/icons-react";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import studioIcon from "@/app/icon.png";
import { AcademyWordmark } from "@/components/academy-wordmark";
import { AdminSidebar } from "@/components/admin/layout/admin-sidebar";
import { LibrarySidebar } from "@/components/library/sidebar";
import Link from "@/components/navigation/app-link";
import { useFeedbackRouter as useRouter } from "@/components/navigation/navigation-feedback";
import { StudioSidebar } from "@/components/studio/layout/studio-sidebar";
import { StudioSidebarStateProvider } from "@/components/studio/layout/studio-sidebar-context";
import {
  FileUploadDialogProvider,
  useFileUploadDialog,
} from "@/components/studio/uploads/file-upload-provider";
import {
  useVideoUploadDialog,
  VideoUploadDialogProvider,
} from "@/components/studio/uploads/video-upload-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { loginHref } from "@/lib/auth/return-to";
import type { HomeCategoryNavigation } from "@/lib/home/catalog";
import {
  createPlaybackSidebarState,
  playbackSidebarKey,
  updatePlaybackSidebarState,
} from "@/lib/home/playback-sidebar";
import type { LibraryFolder } from "@/lib/library/contracts";
import type { StudioCategory } from "@/lib/studio/categories/types";
import { cn } from "@/lib/utils";
import { CategoryFilter } from "./category-filter";
import { HomeSearch } from "./home-search";
import { HomeSidebar } from "./home-sidebar";
import { ShortsPageSkeleton } from "./shorts-loading";

function MenuToggle() {
  const { open, openMobile, isMobile, toggleSidebar } = useSidebar();
  const expanded = isMobile ? openMobile : open;
  const label = isMobile
    ? "Abrir menu lateral"
    : expanded
      ? "Recolher menu lateral"
      : "Expandir menu lateral";
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className="home-topbar-icon size-11 rounded-full"
      aria-label={label}
      aria-expanded={expanded}
      onClick={toggleSidebar}
    >
      <IconMenu2 aria-hidden="true" className="size-5 md:size-4" stroke={1.7} />
    </Button>
  );
}

function HomeTopbar({
  categories,
  isStudioAdmin,
  guest,
}: {
  categories: HomeCategoryNavigation[];
  isStudioAdmin: boolean;
  guest: boolean;
}) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const returnTo = `${pathname}${query ? `?${query}` : ""}`;
  const isStudio = pathname.startsWith("/studio");
  const isLibrary =
    pathname === "/studio/biblioteca" ||
    pathname.startsWith("/studio/biblioteca/");
  const isContent =
    pathname === "/studio/conteudo" || pathname.startsWith("/studio/conteudo/");
  const showHomeCategories = pathname === "/" && categories.length > 0;
  const [searchOpen, setSearchOpen] = useState(false);
  const [studioPressed, setStudioPressed] = useState(false);
  const openVideoUploadDialog = useVideoUploadDialog();
  const openFileUploadDialog = useFileUploadDialog();
  const inputRef = useRef<HTMLInputElement>(null);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const wasSearchOpen = useRef(false);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => {
        const searchInput = document.getElementById("home-search");
        if (searchInput instanceof HTMLInputElement) {
          searchInput.focus({ preventScroll: true });
        }
      }, 40);
    } else if (
      wasSearchOpen.current &&
      searchTriggerRef.current?.getClientRects().length
    ) {
      searchTriggerRef.current.focus({ preventScroll: true });
    }
    wasSearchOpen.current = searchOpen;
  }, [searchOpen]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const resetMobileSearch = () => {
      if (desktop.matches) setSearchOpen(false);
    };
    desktop.addEventListener("change", resetMobileSearch);
    return () => desktop.removeEventListener("change", resetMobileSearch);
  }, []);

  return (
    <header className="home-topbar" data-search-open={searchOpen}>
      <div className="home-topbar-brand flex min-w-0 items-center gap-1 sm:gap-3">
        {!guest && <MenuToggle />}
        <AcademyWordmark navigable={!guest} />
      </div>
      {!guest && showHomeCategories ? (
        <CategoryFilter categories={categories} />
      ) : null}
      {guest && (
        <div className="home-topbar-actions flex items-center justify-end">
          <Link
            href={loginHref(returnTo)}
            className={buttonVariants({
              size: "lg",
              className: "rounded-full px-5",
            })}
          >
            Entrar
          </Link>
        </div>
      )}
      {!guest && (
        <div
          id="home-topbar-search"
          className="home-topbar-search"
          role="dialog"
          aria-modal="true"
          aria-label="Pesquisar vídeos"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSearchOpen(false);
          }}
          onKeyDown={(event) => {
            if (
              searchOpen &&
              event.key === "Escape" &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              setSearchOpen(false);
            }
          }}
        >
          <HomeSearch
            inputRef={inputRef}
            onNavigate={() => setSearchOpen(false)}
          />
        </div>
      )}
      {!guest && (
        <div className="home-topbar-actions flex items-center justify-end gap-1 sm:gap-2">
          <Button
            ref={searchTriggerRef}
            type="button"
            variant="ghost"
            size="icon"
            className="home-topbar-icon home-search-trigger size-11 rounded-full md:size-9"
            aria-label={searchOpen ? "Fechar pesquisa" : "Abrir pesquisa"}
            aria-controls="home-topbar-search"
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((open) => !open)}
          >
            <IconSearch
              aria-hidden="true"
              className="size-5 md:size-4"
              stroke={1.7}
            />
          </Button>
          {isStudioAdmin && isStudio ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline-transparent"
                    className="home-studio-link size-11 rounded-full p-0 has-data-[icon=inline-start]:pl-0 has-data-[icon=inline-start]:pr-0 md:h-9 md:w-auto md:gap-2 md:px-3 md:has-data-[icon=inline-start]:pl-2 md:has-data-[icon=inline-start]:pr-3"
                  />
                }
                aria-label="Criar conteúdo"
              >
                <IconPlus
                  data-icon="inline-start"
                  className="size-5"
                  aria-hidden="true"
                  stroke={1.7}
                />
                <span className="hidden md:inline">Criar</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={8}
                className="w-56 rounded-xl p-2"
              >
                <DropdownMenuGroup>
                  {!isLibrary && (
                    <DropdownMenuItem
                      className="h-9 gap-3 rounded-lg px-3 text-sm font-medium"
                      onClick={openVideoUploadDialog}
                    >
                      <IconVideoPlus aria-hidden="true" />
                      Enviar vídeos
                    </DropdownMenuItem>
                  )}
                  {!isContent && (
                    <DropdownMenuItem
                      className="h-9 gap-3 rounded-lg px-3 text-sm font-medium"
                      onClick={openFileUploadDialog}
                    >
                      <IconFileUpload aria-hidden="true" />
                      Enviar arquivos
                    </DropdownMenuItem>
                  )}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : isStudioAdmin ? (
            <Link
              href="/studio"
              aria-label="Academia Studio"
              title="Academia Studio"
              aria-current={pathname === "/studio" ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: "outline-transparent" }),
                "home-studio-link size-11 rounded-full p-0 md:h-9 md:w-auto md:gap-2 md:px-3",
                studioPressed && "is-pressing",
              )}
              onPointerDown={() => setStudioPressed(true)}
              onPointerLeave={() => setStudioPressed(false)}
              onPointerUp={() => setStudioPressed(false)}
              onClick={() => {
                setStudioPressed(true);
                window.setTimeout(() => setStudioPressed(false), 260);
              }}
            >
              <Image
                src={studioIcon}
                alt=""
                width={22}
                height={22}
                loading="eager"
                className="size-5 shrink-0 object-contain md:size-5.5"
              />
              <span className="hidden md:inline">Academia Studio</span>
            </Link>
          ) : null}
        </div>
      )}
    </header>
  );
}

export function HomeShell({
  children,
  name,
  rca,
  categories,
  categoryNavigation,
  libraryNavigation,
  studioCategories,
  isStudioAdmin,
  guest = false,
}: {
  children: ReactNode;
  name: string;
  rca: string;
  categories: HomeCategoryNavigation[];
  categoryNavigation: HomeCategoryNavigation[];
  libraryNavigation: LibraryFolder[];
  studioCategories: StudioCategory[];
  isStudioAdmin: boolean;
  guest?: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const playbackKey = playbackSidebarKey(pathname, searchParams.get("v"));
  const [sidebar, setSidebar] = useState(() =>
    createPlaybackSidebarState(playbackKey),
  );
  // Reset in the same render as the route change, so both SSR and video-to-video
  // navigation start collapsed. Manual expansion belongs only to this video.
  let currentSidebar = sidebar;
  if (sidebar.routeKey !== playbackKey) {
    currentSidebar = updatePlaybackSidebarState(sidebar, {
      type: "route",
      key: playbackKey,
    });
    setSidebar(currentSidebar);
  }
  const router = useRouter();
  const [shortsPending, startShortsTransition] = useTransition();
  const isStudio = pathname.startsWith("/studio");
  const isAdmin = pathname.startsWith("/admin");

  return (
    <VideoUploadDialogProvider categories={studioCategories}>
      <FileUploadDialogProvider
        categories={studioCategories}
        enabled={isStudioAdmin}
      >
        <TooltipProvider delay={200}>
          <StudioSidebarStateProvider>
            <SidebarProvider
              open={currentSidebar.open}
              onOpenChange={(open) =>
                setSidebar((state) =>
                  updatePlaybackSidebarState(state, { type: "desktop", open }),
                )
              }
              openMobile={currentSidebar.openMobile}
              onOpenMobileChange={(open) =>
                setSidebar((state) =>
                  updatePlaybackSidebarState(state, { type: "mobile", open }),
                )
              }
              className="home-shell flex-col"
              style={
                {
                  "--sidebar-width": "15rem",
                  "--sidebar-width-icon": "4.5rem",
                } as CSSProperties
              }
            >
              <a
                href="#conteudo"
                className="sr-only focus:not-sr-only focus:p-3 focus:text-primary"
              >
                Pular para o conteúdo
              </a>
              <HomeTopbar
                guest={guest}
                categories={categories.filter((category) =>
                  categoryNavigation.some(
                    (entry) =>
                      entry.id === category.id &&
                      entry.subcategories.length > 0,
                  ),
                )}
                isStudioAdmin={isStudioAdmin}
              />
              <div className="flex min-w-0 flex-1">
                {!guest &&
                  (isAdmin ? (
                    <AdminSidebar name={name} rca={rca} />
                  ) : isStudio ? (
                    <StudioSidebar name={name} rca={rca} />
                  ) : pathname.startsWith("/biblioteca") ? (
                    <LibrarySidebar
                      folders={libraryNavigation}
                      name={name}
                      rca={rca}
                      isStudioAdmin={isStudioAdmin}
                    />
                  ) : (
                    <HomeSidebar
                      onNavigateShorts={() => {
                        startShortsTransition(() =>
                          router.push("/?secao=shorts"),
                        );
                      }}
                      name={name}
                      rca={rca}
                      categories={categoryNavigation}
                      isStudioAdmin={isStudioAdmin}
                    />
                  ))}
                <div className="flex min-w-0 flex-1 flex-col">
                  {shortsPending ? <ShortsPageSkeleton /> : children}
                </div>
              </div>
            </SidebarProvider>
          </StudioSidebarStateProvider>
        </TooltipProvider>
      </FileUploadDialogProvider>
    </VideoUploadDialogProvider>
  );
}
