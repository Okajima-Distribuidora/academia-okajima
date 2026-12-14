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
import { Progress } from "@/components/ui/progress";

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
      {(routerPending || historyPending) && (
        <Progress
          value={null}
          aria-label="Carregando página"
          aria-valuetext="Abrindo a próxima página"
          className="page-navigation-progress pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] gap-0 [&_[data-slot=progress-track]]:h-full [&_[data-slot=progress-track]]:rounded-none [&_[data-slot=progress-track]]:bg-transparent [&_[data-slot=progress-indicator]]:w-full [&_[data-slot=progress-indicator]]:origin-left [&_[data-slot=progress-indicator]]:transition-none"
        />
      )}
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
