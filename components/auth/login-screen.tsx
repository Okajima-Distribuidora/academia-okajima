import Image from "next/image";
import { AcademyWordmark } from "@/components/academy-wordmark";
import { LoginForm } from "@/components/auth/login-form";
import { ThemeSelector } from "@/components/theme-selector";
import loginMosaic from "@/public/images/login/mosaic.webp";

export function LoginScreen({ returnTo = "/" }: { returnTo?: string }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-1 flex-col overflow-hidden bg-background text-foreground [--login-edge-opacity:0.5] [--login-panel-opacity:92%] [--login-scrim-opacity:0.65] [--login-vignette-opacity:0.5] [--login-wash:var(--background)] dark:[--login-edge-opacity:0.8] dark:[--login-panel-opacity:78%] dark:[--login-scrim-opacity:0.4] dark:[--login-vignette-opacity:0.8] dark:[--login-wash:color-mix(in_oklab,var(--background)_20%,black)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-1/2 aspect-video w-[max(140vw,210vh)] -translate-x-1/2 -translate-y-1/2 bg-cover bg-center [transform:perspective(1800px)_rotateX(8deg)_rotateY(-6deg)_rotateZ(10deg)]"
          style={{ backgroundImage: `url("${loginMosaic.blurDataURL}")` }}
        >
          <Image
            src={loginMosaic}
            alt=""
            fill
            preload
            unoptimized
            decoding="sync"
            className="object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-(--login-wash) opacity-(--login-scrim-opacity)" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_15%,var(--login-wash)_100%)] opacity-(--login-vignette-opacity)" />
        <div className="absolute inset-0 bg-linear-to-b from-(--login-wash)/60 via-transparent to-(--login-wash)/90 opacity-(--login-edge-opacity)" />
      </div>

      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:p-3 focus:text-primary"
      >
        Pular para o conteúdo
      </a>
      <header className="flex h-20 shrink-0 items-center justify-between gap-4 px-6 sm:px-10">
        <AcademyWordmark />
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
          className="flex w-full max-w-[440px] flex-col gap-8 rounded-2xl border border-foreground/10 bg-background/(--login-panel-opacity) p-7 backdrop-blur-md sm:p-10"
        >
          <h1 id="login-title" className="sr-only">
            Acessar Academia Okajima
          </h1>
          <LoginForm returnTo={returnTo} />
        </section>
      </main>
    </div>
  );
}
