import Image from "next/image";
import { LoginForm } from "@/components/auth/login-form";
import { Brand } from "@/components/brand";
import { ThemeSelector } from "@/components/theme-selector";
import loginMosaic from "@/public/images/login/mosaic.webp";

export function LoginScreen({ returnTo = "/" }: { returnTo?: string }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-1 flex-col overflow-hidden bg-background text-foreground [--login-blur:2px] [--login-edge-opacity:0.4] [--login-panel-opacity:95%] [--login-scrim-opacity:0.45] [--login-vignette-opacity:0.2] dark:[--login-edge-opacity:1] dark:[--login-panel-opacity:85%] dark:[--login-scrim-opacity:1] dark:[--login-vignette-opacity:0.85]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute left-1/2 top-1/2 aspect-video w-[max(1800px,calc(100vw+200vh))] -translate-x-1/2 -translate-y-1/2 -rotate-12">
          <Image
            src={loginMosaic}
            alt=""
            fill
            preload
            unoptimized
            placeholder="blur"
            className="object-cover blur-(--login-blur)"
          />
        </div>
        <div className="absolute inset-0 bg-background/40 opacity-(--login-scrim-opacity)" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--background)_8%,transparent_80%)] opacity-(--login-vignette-opacity)" />
        <div className="absolute inset-0 bg-linear-to-b from-background/65 via-transparent to-background/90 opacity-(--login-edge-opacity)" />
      </div>

      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:p-3 focus:text-primary"
      >
        Pular para o conteúdo
      </a>
      <header className="flex h-20 shrink-0 items-center justify-between gap-4 px-6 sm:px-10">
        <Brand />
        <div className="flex items-center gap-3 sm:gap-5">
          <ThemeSelector compact />
        </div>
      </header>

      <main
        id="conteudo"
        className="flex flex-1 items-center justify-center px-5 py-12 sm:py-16"
      >
        <section
          aria-labelledby="login-title"
          className="flex w-full max-w-[440px] flex-col gap-8 rounded-2xl border border-foreground/10 bg-background/(--login-panel-opacity) p-7 shadow-2xl backdrop-blur-sm sm:p-10"
        >
          <div className="flex flex-col gap-3">
            <h1
              id="login-title"
              className="text-3xl font-semibold tracking-tight"
            >
              Acessar Academia
            </h1>
            <p className="text-sm text-muted-foreground">
              Use seu RCA ou e-mail para continuar.
            </p>
          </div>
          <LoginForm returnTo={returnTo} />
        </section>
      </main>

      <footer className="px-6 pb-6 text-center text-xs text-muted-foreground">
        Academia Okajima
      </footer>
    </div>
  );
}
