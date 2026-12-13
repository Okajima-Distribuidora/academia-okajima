"use client";
import {
  IconArrowLeft,
  IconChartBar,
  IconFiles,
  IconFileTypePdf,
  IconFolder,
  IconPencil,
  IconSubtask,
  IconX,
} from "@tabler/icons-react";
import Link from "@/components/navigation/app-link";
import { usePathname, useSearchParams } from "next/navigation";
import { UserMenu } from "@/components/home/user-menu";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { libraryAssetUrl, useLibraryEditor } from "@/hooks/queries/use-library";
import {
  libraryEditorSection,
  libraryEditorSections,
} from "@/lib/library/editor-navigation";
import { LibraryLoadingImage } from "./loading-image";

const icons = [IconPencil, IconChartBar, IconFiles, IconSubtask, IconFolder];
export function LibraryEditorSidebar({
  id,
  name,
  rca,
}: {
  id: number;
  name: string;
  rca: string;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const section = libraryEditorSection(params.get("aba"));
  const query = useLibraryEditor(id);
  const file = query.data?.file;
  const { isMobile, setOpenMobile } = useSidebar();
  const closeMobile = () => {
    if (isMobile) setOpenMobile(false);
  };
  return (
    <Sidebar collapsible="icon" className="home-sidebar-panel">
      <SidebarHeader className="px-4 py-4 group-data-[collapsible=icon]:hidden">
        <div className="flex h-10 items-center gap-3">
          <Button
            variant="ghost"
            size="lg"
            className="min-w-0 flex-1 justify-start gap-4 px-2"
            nativeButton={false}
            render={<Link href="/studio/biblioteca" />}
            aria-label="Voltar para biblioteca"
            onClick={closeMobile}
          >
            <IconArrowLeft data-icon="inline-start" aria-hidden />
            <span className="truncate text-xl font-semibold">Biblioteca</span>
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="ml-auto md:hidden"
            aria-label="Fechar menu lateral"
            onClick={() => setOpenMobile(false)}
          >
            <IconX aria-hidden />
          </Button>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup className="px-4 pt-0 pb-3 group-data-[collapsible=icon]:hidden">
          <SidebarGroupContent>
            {query.isPending ? (
              <Skeleton className="aspect-video w-full" />
            ) : (
              <div className="relative grid aspect-video place-items-center overflow-hidden rounded-lg border bg-muted">
                {file?.cover ? (
                  <LibraryLoadingImage
                    key={query.dataUpdatedAt}
                    src={libraryAssetUrl(id, "cover", true)}
                    alt=""
                    sizes="18rem"
                    className="object-cover"
                  />
                ) : (
                  <IconFileTypePdf
                    className="size-9 text-muted-foreground"
                    aria-hidden
                  />
                )}
              </div>
            )}
            <div className="mt-4 min-w-0 px-4">
              <p className="text-sm font-semibold">{file?.title}</p>
              <p
                className="truncate text-sm text-muted-foreground"
                title={file?.description}
              >
                {file?.description ?? "Sem descrição"}
              </p>
            </div>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup className="px-2 py-2">
          <SidebarGroupContent>
            <nav aria-label="Edição do arquivo">
              <SidebarMenu className="gap-1">
                {libraryEditorSections.map((item, index) => {
                  const Icon = icons[index];
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        render={
                          <Link
                            href={`${pathname}?aba=${item.parameter}`}
                            scroll={false}
                          />
                        }
                        tooltip={item.label}
                        isActive={section.id === item.id}
                        aria-current={
                          section.id === item.id ? "page" : undefined
                        }
                        aria-label={item.label}
                        onClick={closeMobile}
                        className="home-nav-item text-sm font-medium"
                      >
                        <Icon aria-hidden stroke={1.7} />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="px-3 py-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <UserMenu name={name} rca={rca} isStudioAdmin placement="sidebar" />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
