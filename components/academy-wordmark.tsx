import Image from "next/image";
import Link from "@/components/navigation/app-link";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import academyBirdImage from "@/public/logo-dark.png";
import { okajimaLetteringMask } from "./okajima-lettering-mask";

export function AcademyWordmark({
  captionAlign = "left",
  navigable = true,
}: {
  captionAlign?: "left" | "center";
  navigable?: boolean;
}) {
  const artwork = (
    <>
      <span className="relative block aspect-11/12 w-7 shrink-0 sm:w-8">
        <Image
          src={academyBirdImage}
          alt=""
          fill
          unoptimized
          loading="eager"
          sizes="(min-width: 640px) 32px, 28px"
          className="object-contain"
        />
      </span>
      <span className="relative flex w-26 shrink-0 flex-col items-start gap-2 sm:w-28">
        <Separator
          orientation="vertical"
          aria-hidden="true"
          render={<span />}
          className="absolute top-1/2 -left-1 h-7 w-px -translate-x-1/2 -translate-y-1/2 bg-brand-wordmark sm:-left-1.5"
        />
        {/* Vector contours preserve the original lettering at every pixel density. */}
        <span
          aria-hidden="true"
          className="block aspect-740/116 w-full shrink-0 bg-brand-wordmark mask-contain mask-center mask-no-repeat [mask-mode:alpha]"
          style={{ maskImage: `url("${okajimaLetteringMask}")` }}
        />
        <span
          aria-hidden="true"
          className={cn(
            "text-[0.5625rem] leading-none font-semibold tracking-[0.3rem] text-brand-caption uppercase",
            captionAlign === "center" && "self-center pl-[0.3rem]",
          )}
        >
          Academia
        </span>
      </span>
    </>
  );
  const className =
    "flex h-11 shrink-0 items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring sm:gap-3";
  return navigable ? (
    <Link href="/" aria-label="Academia Okajima — início" className={className}>
      {artwork}
    </Link>
  ) : (
    <span role="img" aria-label="Academia Okajima" className={className}>
      {artwork}
    </span>
  );
}
