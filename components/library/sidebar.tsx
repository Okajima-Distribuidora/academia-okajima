"use client";

import { IconArrowLeft, IconCategory, IconX } from "@tabler/icons-react";
import { usePathname, useSearchParams } from "next/navigation";
import { Brand } from "@/components/brand";
import { UserMenu } from "@/components/home/user-menu";
import Link from "@/components/navigation/app-link";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarSeparator,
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
  const populatedFolders = folders.filter((folder) => folder.count > 0);
  const { isMobile, setOpenMobile } = useSidebar();
  const close = () => {
    if (isMobile) setOpenMobile(false);
  };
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
        <SidebarGroup className="px-3 pt-5 pb-4">
          <SidebarGroupContent>
            <nav aria-label="Navegação da academia">
              <SidebarMenu className="gap-1">
                <SidebarMenuItem>
                  <SidebarMenuButton
                    render={<Link href="/" />}
                    tooltip="Voltar para a página inicial"
                    aria-label="Voltar para a página inicial"
                    variant="outline"
                    size="lg"
                    onClick={close}
                    className="h-auto min-h-11 rounded-lg px-3 py-2 group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!"
                  >
                    <IconArrowLeft aria-hidden stroke={1.7} />
                    <span className="whitespace-normal! font-medium leading-5 group-data-[collapsible=icon]:hidden">
                      Voltar para a página inicial
                    </span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator />
        <SidebarGroup className="px-3 py-3">
          <SidebarGroupLabel>Categorias</SidebarGroupLabel>
          <SidebarGroupContent>
            <nav aria-label="Categorias da Biblioteca">
              <SidebarMenu className="gap-1">
                {populatedFolders.map((category) => {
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
                        <span
                          className="ml-auto w-6 shrink-0 text-right text-xs text-muted-foreground tabular-nums group-data-[collapsible=icon]:hidden"
                          title={`${category.count} ${category.count === 1 ? "arquivo" : "arquivos"}`}
                        >
                          <span aria-hidden="true">
                            {category.count > 9 ? "+9" : category.count}
                          </span>
                          <span className="sr-only">
                            {category.count}{" "}
                            {category.count === 1 ? "arquivo" : "arquivos"}
                          </span>
                        </span>
                      </SidebarMenuButton>
                      {category.subcategories.length > 0 && (
                        <SidebarMenuSub
                          aria-label={`Subcategorias de ${category.name}`}
                          className="mr-0 pr-0"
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
                                  className="pr-3.5"
                                >
                                  <span
                                    className="min-w-0 flex-1 truncate"
                                    title={sub.name}
                                  >
                                    {sub.name}
                                  </span>
                                  <span
                                    className="ml-auto w-6 shrink-0 text-right text-xs text-muted-foreground tabular-nums"
                                    title={`${sub.count} ${sub.count === 1 ? "arquivo" : "arquivos"}`}
                                  >
                                    <span aria-hidden="true">
                                      {sub.count > 9 ? "+9" : sub.count}
                                    </span>
                                    <span className="sr-only">
                                      {sub.count}{" "}
                                      {sub.count === 1 ? "arquivo" : "arquivos"}
                                    </span>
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
