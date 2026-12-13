import Image from "next/image";
import Link from "@/components/navigation/app-link";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import {
  academyBirdImage,
  okajimaLetteringMask,
} from "./okajima-lettering-mask";

export function AcademyWordmark({
  captionAlign = "left",
}: {
  captionAlign?: "left" | "center";
}) {
  return (
    <Link
      href="/"
      aria-label="Academia Okajima — início"
      className="flex h-11 shrink-0 items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring sm:gap-3"
    >
      <Image
        src={academyBirdImage}
        alt=""
        width={44}
        height={48}
        unoptimized
        loading="eager"
        className="h-auto w-7 shrink-0 object-contain sm:w-8"
      />
      <span className="relative flex w-26 shrink-0 flex-col items-start gap-2 sm:w-28">
        <Separator
          orientation="vertical"
          aria-hidden="true"
          render={<span />}
          className="absolute top-1/2 -left-1 h-7 w-px -translate-x-1/2 -translate-y-1/2 bg-brand-wordmark sm:-left-1.5"
        />
        {/* The mask uses the original artwork, preserving the lettering. */}
        <span
          aria-hidden="true"
          className="block aspect-740/116 w-full shrink-0 bg-brand-wordmark mask-no-repeat [mask-mode:alpha] [mask-position:50%_70.351759%] [mask-size:123.243243%_auto]"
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
    </Link>
  );
}
