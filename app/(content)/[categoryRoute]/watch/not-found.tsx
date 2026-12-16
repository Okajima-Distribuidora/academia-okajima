import { IconHome, IconVideoOff } from "@tabler/icons-react";
import Link from "@/components/navigation/app-link";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { getCurrentUser } from "@/lib/auth/session";

export default async function VideoNotFound() {
  const user = await getCurrentUser();
  return (
    <main
      id="conteudo"
      className="flex min-w-0 flex-1 bg-background text-foreground"
    >
      <Empty className="min-h-[60vh] rounded-none">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconVideoOff aria-hidden="true" />
          </EmptyMedia>
          <p className="text-sm text-muted-foreground">Erro 404</p>
          <EmptyTitle>
            <h1>Vídeo indisponível</h1>
          </EmptyTitle>
          <EmptyDescription>
            Não encontramos este vídeo ou ele não está disponível para sua
            conta.
          </EmptyDescription>
        </EmptyHeader>
        {user && (
          <EmptyContent>
            <Link href="/" className={buttonVariants()}>
              <IconHome data-icon="inline-start" aria-hidden="true" />
              Voltar para o início
            </Link>
          </EmptyContent>
        )}
      </Empty>
    </main>
  );
}
