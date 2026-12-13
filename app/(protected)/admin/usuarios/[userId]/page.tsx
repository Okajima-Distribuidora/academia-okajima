import { IconArrowLeft, IconChartBar, IconFolder } from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "@/components/navigation/app-link";
import { notFound } from "next/navigation";
import { UserCategoryProgressCharts } from "@/components/admin/users/user-category-progress-charts";
import { UserDetailsForm } from "@/components/admin/users/user-details-form";
import { UserLearningMetrics } from "@/components/admin/users/user-learning-metrics";
import { StudioPageFrame } from "@/components/studio/layout/studio-page-frame";
import { StudioPageHeader } from "@/components/studio/layout/studio-page-header";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getAdminUserDetails,
  getAdminUserLearningMetrics,
  listAdminUserCategoryProgress,
} from "@/lib/admin/users";

export const metadata: Metadata = { title: "Usuário | Painel administrativo" };

const folderTabClassName =
  "h-11 flex-none rounded-t-lg rounded-b-none px-4 py-3 transition-none after:hidden data-active:border-border data-active:border-b-card data-active:bg-card group-data-[variant=default]/tabs-list:data-active:shadow-none";

export default async function AdminUserDetailsPage({
  params,
}: PageProps<"/admin/usuarios/[userId]">) {
  const { userId } = await params;
  const user = await getAdminUserDetails(userId);
  if (!user) notFound();
  const [learningMetrics, categoryProgress] = await Promise.all([
    getAdminUserLearningMetrics(user.id),
    listAdminUserCategoryProgress(user.id),
  ]);

  return (
    <StudioPageFrame>
      <StudioPageHeader
        title={
          <span className="flex min-w-0 items-center gap-3">
            <Avatar size="lg">
              <AvatarFallback className="bg-primary text-primary-foreground">
                {getUserInitials(user.firstName, user.lastName, user.username)}
              </AvatarFallback>
            </Avatar>
            <span className="truncate uppercase">{user.name}</span>
          </span>
        }
        description="Dados cadastrais, permissões e métricas de aprendizado do usuário."
        actions={
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/admin/usuarios" />}
          >
            <IconArrowLeft data-icon="inline-start" aria-hidden="true" />
            Voltar para usuários
          </Button>
        }
      />
      <Tabs
        className="min-w-0 gap-0 overflow-hidden rounded-xl border bg-muted/40"
        defaultValue="personal"
      >
        <TabsList
          aria-label="Informações do usuário"
          className="w-full justify-start gap-1 overflow-x-auto rounded-none border-b bg-transparent px-2 pt-2 pb-0 group-data-horizontal/tabs:h-auto"
        >
          <TabsTrigger className={folderTabClassName} value="personal">
            <IconFolder aria-hidden="true" />
            Dados pessoais
          </TabsTrigger>
          <TabsTrigger className={folderTabClassName} value="metrics">
            <IconChartBar aria-hidden="true" />
            Métricas
          </TabsTrigger>
        </TabsList>
        <TabsContent
          className="bg-card p-5 sm:p-8"
          value="personal"
          keepMounted
        >
          <UserDetailsForm user={user} />
        </TabsContent>
        <TabsContent className="bg-card p-4 sm:p-6" value="metrics">
          <div className="flex min-w-0 flex-col gap-6">
            <UserLearningMetrics metrics={learningMetrics} />
            <UserCategoryProgressCharts categories={categoryProgress} />
          </div>
        </TabsContent>
      </Tabs>
    </StudioPageFrame>
  );
}

function getUserInitials(
  firstName: string,
  lastName: string,
  username: string,
): string {
  if (firstName && lastName) {
    return `${firstName[0]}${lastName[0]}`.toLocaleUpperCase("pt-BR");
  }

  return username.slice(0, 2).toLocaleUpperCase("pt-BR") || "U";
}
