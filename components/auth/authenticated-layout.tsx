import { Suspense } from "react";
import { ForcePasswordChangeDialog } from "@/components/auth/force-password-change-dialog";
import { SessionRefresh } from "@/components/auth/session-refresh";
import { HomeShell } from "@/components/home/home-shell";
import { ProtectedShellLoading } from "@/components/home/protected-shell-loading";
import { SmoothScrollProvider } from "@/components/providers/smooth-scroll-provider";
import { Toaster } from "@/components/ui/toast";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { listHomeCategoryNavigation } from "@/lib/home/catalog";
import { listLibraryNavigation } from "@/lib/library/navigation";
import { listStudioCategories } from "@/lib/studio/categories";

export default async function AuthenticatedLayout({
  children,
  allowGuest = false,
}: {
  children: React.ReactNode;
  allowGuest?: boolean;
}) {
  return (
    <Suspense fallback={<ProtectedShellLoading showSidebar={!allowGuest} />}>
      <ProtectedLayoutContent allowGuest={allowGuest}>
        {children}
      </ProtectedLayoutContent>
    </Suspense>
  );
}

async function ProtectedLayoutContent({
  children,
  allowGuest,
}: {
  children: React.ReactNode;
  allowGuest: boolean;
}) {
  const user = await (allowGuest ? getCurrentUser() : requireUser());
  const [categoryNavigation, libraryNavigation] = user
    ? await Promise.all([listHomeCategoryNavigation(), listLibraryNavigation()])
    : [[], []];
  const studioCategories = user?.isStudioAdmin
    ? await listStudioCategories()
    : [];

  return (
    <Toaster>
      <SmoothScrollProvider>
        <HomeShell
          guest={!user}
          name={user?.name ?? ""}
          rca={user?.codigorca ?? ""}
          categories={categoryNavigation}
          categoryNavigation={categoryNavigation}
          libraryNavigation={libraryNavigation}
          studioCategories={studioCategories}
          isStudioAdmin={user?.isStudioAdmin ?? false}
        >
          {user && <SessionRefresh />}
          {children}
          {user?.mustChangePassword ? <ForcePasswordChangeDialog /> : null}
        </HomeShell>
      </SmoothScrollProvider>
    </Toaster>
  );
}
