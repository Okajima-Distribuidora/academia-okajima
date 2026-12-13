"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  type ReactNode,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";

type NavigationFeedback = {
  navigate: (action: () => void) => void;
};

const NavigationContext = createContext<NavigationFeedback | null>(null);

function NavigationLocation({ onCommit }: { onCommit: (url: string) => void }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(
    () => onCommit(`${pathname}${search ? `?${search}` : ""}`),
    [pathname, search, onCommit],
  );
  return null;
}

export function NavigationFeedbackProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [routerPending, startNavigation] = useTransition();
  const [historyPending, setHistoryPending] = useState(false);
  const committedLocation = useRef<string | null>(null);
  const onCommit = useCallback((url: string) => {
    committedLocation.current = url;
    setHistoryPending(false);
  }, []);
  useEffect(() => {
    const onPopState = () => {
      const search = new URLSearchParams(window.location.search).toString();
      const url = window.location.pathname + (search ? `?${search}` : "");
      setHistoryPending(
        committedLocation.current !== null && url !== committedLocation.current,
      );
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  const value = useMemo(() => ({ navigate: startNavigation }), []);

  return (
    <NavigationContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        <NavigationLocation onCommit={onCommit} />
      </Suspense>
      <Dialog
        open={routerPending || historyPending}
        disablePointerDismissal
        onOpenChange={(_open, event) => event.cancel()}
      >
        <DialogContent
          showCloseButton={false}
          finalFocus={false}
          overlayClassName="bg-black/35 supports-backdrop-filter:backdrop-blur-sm motion-reduce:animate-none"
          className="flex w-48 flex-col items-center gap-3 p-6 text-center motion-reduce:animate-none"
        >
          <Spinner
            className="size-8 text-primary motion-reduce:animate-none"
            aria-hidden="true"
            role="presentation"
            aria-label={undefined}
          />
          <DialogTitle className="text-sm font-medium">
            Carregando página…
          </DialogTitle>
          <DialogDescription className="sr-only">
            Aguarde enquanto abrimos a página solicitada.
          </DialogDescription>
        </DialogContent>
      </Dialog>
    </NavigationContext.Provider>
  );
}

export function usePageNavigation() {
  return useContext(NavigationContext)?.navigate;
}

/** Refreshes stay local to the data UI; push/replace/back/forward are navigation. */
export function useFeedbackRouter() {
  const router = useRouter();
  const feedback = useContext(NavigationContext);
  const navigate = feedback?.navigate;

  return useMemo(() => {
    if (!navigate) return router;
    return {
      ...router,
      push: (...args: Parameters<typeof router.push>) =>
        navigate(() => router.push(...args)),
      replace: (...args: Parameters<typeof router.replace>) =>
        navigate(() => router.replace(...args)),
    };
  }, [navigate, router]);
}
