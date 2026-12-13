"use client";

import {
  IconArrowLeft,
  IconBooks,
  IconCategory,
  IconX,
} from "@tabler/icons-react";
import Link from "@/components/navigation/app-link";
import { usePathname, useSearchParams } from "next/navigation";
import { Brand } from "@/components/brand";
import { UserMenu } from "@/components/home/user-menu";
import { ThemeSelector } from "@/components/theme-selector";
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
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import type { LibraryFolder } from "@/lib/library/contracts";

const itemClass =
  "home-nav-item group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:p-0!";
export function LibrarySidebar({
  name,
  rca,
  isStudioAdmin,
  folders,
}: {
  name: string;
  rca: string;
  isStudioAdmin: boolean;
  folders: LibraryFolder[];
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const categoryId = params.get("category");
  const subcategoryId = params.get("subcategory");
  const { isMobile, setOpenMobile } = useSidebar();
  const close = () => {
    if (isMobile) setOpenMobile(false);
  };
  const rootActive =
    pathname === "/biblioteca" && !categoryId && !subcategoryId;
  return (
    <Sidebar collapsible="icon" className="home-sidebar-panel">
      <SidebarHeader className="md:hidden">
        <div className="flex h-12 items-center justify-between gap-2 px-2">
          <Brand />
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-11"
            aria-label="Fechar menu lateral"
            onClick={() => setOpenMobile(false)}
          >
            <IconX aria-hidden />
          </Button>
        </div>
      </SidebarHeader>
      <SidebarContent data-lenis-prevent>
        <SidebarGroup className="px-3 pt-5 pb-3">
          <SidebarGroupContent>
            <nav aria-label="Pastas da Biblioteca">
              <SidebarMenu className="gap-1">
                <SidebarMenuItem>
                  <SidebarMenuButton
                    render={<Link href="/" />}
                    tooltip="Voltar para home"
                    aria-label="Voltar para home"
                    onClick={close}
                    className={itemClass}
                  >
                    <IconArrowLeft aria-hidden stroke={1.7} />
                    <span>Voltar para home</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    render={<Link href="/biblioteca" />}
                    tooltip="Biblioteca"
                    aria-label="Biblioteca"
                    isActive={rootActive}
                    aria-current={rootActive ? "page" : undefined}
                    onClick={close}
                    className={itemClass}
                  >
                    <IconBooks aria-hidden stroke={1.7} />
                    <span>Biblioteca</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                {folders.map((category) => {
                  const selected =
                    pathname === "/biblioteca" &&
                    categoryId === String(category.id);
                  return (
                    <SidebarMenuItem key={category.id}>
                      <SidebarMenuButton
                        render={
                          <Link href={`/biblioteca?category=${category.id}`} />
                        }
                        isActive={selected}
                        aria-current={
                          selected && !subcategoryId ? "page" : undefined
                        }
                        tooltip={category.name}
                        onClick={close}
                        className={itemClass}
                      >
                        <IconCategory aria-hidden stroke={1.7} />
                        <span
                          className="min-w-0 flex-1 truncate"
                          title={category.name}
                        >
                          {category.name}
                        </span>
                        <span className="ml-auto shrink-0 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
                          {category.count}
                        </span>
                      </SidebarMenuButton>
                      {category.subcategories.length > 0 && (
                        <SidebarMenuSub
                          aria-label={`Subcategorias de ${category.name}`}
                        >
                          {category.subcategories.map((sub) => {
                            const active =
                              selected && subcategoryId === String(sub.id);
                            return (
                              <SidebarMenuSubItem key={sub.id}>
                                <SidebarMenuSubButton
                                  render={
                                    <Link
                                      href={`/biblioteca?category=${category.id}&subcategory=${sub.id}`}
                                    />
                                  }
                                  isActive={active}
                                  aria-current={active ? "page" : undefined}
                                  onClick={close}
                                >
                                  <span
                                    className="min-w-0 flex-1 truncate"
                                    title={sub.name}
                                  >
                                    {sub.name}
                                  </span>
                                  <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                                    {sub.count}
                                  </span>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            );
                          })}
                        </SidebarMenuSub>
                      )}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup className="mt-auto px-3 py-3 group-data-[collapsible=icon]:hidden">
          <SidebarGroupContent>
            <ThemeSelector />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="px-3 py-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <UserMenu
              name={name}
              rca={rca}
              isStudioAdmin={isStudioAdmin}
              placement="sidebar"
            />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
